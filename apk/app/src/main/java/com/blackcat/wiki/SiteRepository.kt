package com.blackcat.wiki

import android.content.Context
import android.webkit.WebResourceResponse
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest

/**
 * Serves either the bundled read-only asset site or one active downloaded
 * version directory. Only one downloaded version is kept at a time.
 *
 * current.json:
 *   { "version": "1.9.0", "manifestSha256": "..." }
 *
 * Hardening notes:
 *  - `version` and `manifestSha256` are allowlisted before they are used as a
 *    path or trusted as a hash.
 *  - The overlay manifest hash is recomputed (cached by size+mtime per process)
 *    instead of blindly trusting current.json. A mismatch drops current.json
 *    and falls back to the bundled assets.
 *  - Range responses are streamed; the whole file is never buffered in memory.
 *  - Startup cleanup runs on a background thread and is serialized against
 *    update downloads so it cannot delete an in-progress staging directory.
 */
class SiteRepository(context: Context) {
    private val appContext = context.applicationContext ?: context
    private val wikiRoot = File(appContext.filesDir, "wiki")
    private val versionsRoot = File(wikiRoot, "versions")
    private val stagingRoot = File(wikiRoot, "staging")
    private val zipFile = File(wikiRoot, "update.zip")
    private val currentFile = File(wikiRoot, "current.json")

    // Serializes startup cleanup with the setup/activation steps of an update.
    private val updateLock = Any()
    @Volatile private var updateInProgress = false

    private data class OverlayCache(
        val version: String,
        val manifestSha256: String,
        val stamp: String,
        val active: Active,
        val manifestBytes: ByteArray
    )

    private data class BaselineCache(val active: Active, val manifestBytes: ByteArray?)

    @Volatile private var overlayCache: OverlayCache? = null
    @Volatile private var baselineCache: BaselineCache? = null

    data class Active(
        val version: String,
        val manifestSha256: String,
        val directory: File?
    )

    init {
        wikiRoot.mkdirs()
        versionsRoot.mkdirs()
        // Never walk/delete an old overlay on the main thread at startup.
        startBackgroundCleanup()
    }

    private fun startBackgroundCleanup() {
        val thread = Thread({
            try {
                cleanupTransientFiles()
            } catch (_: Exception) {
                // Maintenance is best effort and must never crash the app.
            }
        }, "wiki-storage-cleanup")
        thread.isDaemon = true
        thread.start()
    }

    /**
     * Remove transient update files and every version directory that is not
     * the currently active, integrity-checked overlay. Safe to call from any
     * thread; skipped while a download is in progress.
     */
    fun cleanupTransientFiles() {
        cleanupTransientFiles(force = false)
    }

    private fun cleanupTransientFiles(force: Boolean) {
        synchronized(updateLock) {
            if (updateInProgress && !force) return
            try {
                stagingRoot.deleteRecursively()
                zipFile.delete()
                // active() re-validates the overlay manifest hash. A corrupt
                // current.json is removed and its directory becomes collectable.
                val active = active()
                if (active.directory == null) currentFile.delete()
                val keep = active.directory?.name
                versionsRoot.listFiles()?.forEach { dir ->
                    if (dir.name != keep) dir.deleteRecursively()
                }
            } catch (_: Exception) {
                // Best effort only; a later launch retries.
            }
        }
    }

    /**
     * Call before staging/download work so startup cleanup cannot delete the
     * staging directory or zip file while the update thread is using them.
     */
    fun beginUpdate(): Boolean = synchronized(updateLock) {
        if (updateInProgress) return false
        updateInProgress = true
        true
    }

    fun endUpdate() {
        synchronized(updateLock) { updateInProgress = false }
    }

    /**
     * Returns the active overlay only after its manifest hash matches
     * current.json; otherwise falls back to the bundled assets. The overlay
     * hash is cached per process keyed by version + manifest size/mtime, so
     * normal asset requests do not re-hash the manifest.
     */
    @Synchronized
    fun active(): Active {
        val current = readCurrent()
        if (current == null) {
            if (currentFile.exists()) currentFile.delete()
            return baseline()
        }
        val dir = versionDir(current.version)
        val manifest = dir?.let { File(it, MANIFEST) }
        if (dir != null && dir.isDirectory && manifest != null && manifest.isFile) {
            val stamp = manifestStamp(manifest)
            val cached = overlayCache
            if (cached != null &&
                cached.version == current.version &&
                cached.manifestSha256 == current.manifestSha256 &&
                cached.stamp == stamp
            ) {
                return cached.active
            }
            val actual = try {
                sha256(manifest)
            } catch (_: Exception) {
                ""
            }
            if (actual.isNotEmpty() && actual.equals(current.manifestSha256, true)) {
                val bytes = try {
                    manifest.readBytes()
                } catch (_: Exception) {
                    null
                }
                if (bytes != null) {
                    val overlay = Active(current.version, actual, dir)
                    overlayCache = OverlayCache(current.version, actual, stamp, overlay, bytes)
                    return overlay
                }
            }
            // Integrity check failed: never trust current.json or this overlay.
            // Drop the record; cleanup/activate removes the stale directory.
            currentFile.delete()
            overlayCache = null
            return baseline()
        }
        // Stale or unsafe current.json (missing dir/manifest, bad version).
        currentFile.delete()
        overlayCache = null
        return baseline()
    }

    @Synchronized
    private fun baseline(): Active {
        baselineCache?.let { return it.active }
        val bytes = try {
            appContext.assets.open(MANIFEST).use { it.readBytes() }
        } catch (_: Exception) {
            null
        }
        if (bytes == null) {
            val fallback = Active(BASELINE_FALLBACK_VERSION, "", null)
            baselineCache = BaselineCache(fallback, null)
            return fallback
        }
        val sha = sha256(bytes)
        val version = try {
            JSONObject(String(bytes, Charsets.UTF_8)).optString("version")
                .ifBlank { BASELINE_FALLBACK_VERSION }
        } catch (_: Exception) {
            BASELINE_FALLBACK_VERSION
        }
        val active = Active(version, sha, null)
        baselineCache = BaselineCache(active, bytes)
        return active
    }

    fun assetManifestBytes(): ByteArray {
        baselineCache?.manifestBytes?.let { return it }
        return appContext.assets.open(MANIFEST).use { it.readBytes() }
    }

    fun assetManifest(): JSONObject = JSONObject(String(assetManifestBytes(), Charsets.UTF_8))

    fun activeManifest(): JSONObject {
        val a = active()
        val bytes = if (a.directory != null) {
            File(a.directory, MANIFEST).readBytes()
        } else {
            assetManifestBytes()
        }
        return JSONObject(String(bytes, Charsets.UTF_8))
    }

    fun response(relPath: String, rangeHeader: String? = null): WebResourceResponse {
        return try {
            responseInternal(relPath, rangeHeader)
        } catch (_: Exception) {
            notFound()
        }
    }

    private fun responseInternal(relPath: String, rangeHeader: String?): WebResourceResponse {
        val rel = sanitize(relPath) ?: return notFound()
        val active = active()

        var file: File? = null
        if (active.directory != null) {
            val root = active.directory.canonicalFile
            val f = File(root, rel).canonicalFile
            if (f.path.startsWith(root.path + File.separator) && f.isFile) {
                file = f
            }
        }

        val mime = mimeOf(rel)
        if (isWholeMedia(rel)) {
            return wholeMedia(file, rel, mime)
        }

        if (rangeHeader != null) {
            val total = if (file != null) file.length() else assetLength(rel)
            if (total >= 0) {
                val range = parseRange(rangeHeader, total)
                if (range == null) return rangeNotSatisfiable()
                val length = range.last - range.first + 1
                val stream = openStreamAt(file, rel, range.first, length)
                if (stream != null) {
                    val headers = hashMapOf(
                        "Accept-Ranges" to "bytes",
                        "Content-Length" to length.toString(),
                        "Content-Range" to "bytes ${range.first}-${range.last}/$total"
                    )
                    return WebResourceResponse(
                        mime, null, 206, "Partial Content", headers, stream
                    )
                }
            }
            // Compressed APK asset with unknown length: serve the full stream
            // (200) instead of buffering the whole file in memory for Range.
        }

        val headers = hashMapOf("Accept-Ranges" to "bytes")
        if (file != null) {
            headers["Content-Length"] = file.length().toString()
        }
        return try {
            val stream = file?.inputStream() ?: appContext.assets.open(rel)
            WebResourceResponse(mime, null, 200, "OK", headers, stream)
        } catch (_: Exception) {
            notFound()
        }
    }

    /** MP4/WebM are played from the local package. A 206 answer makes WebView keep waiting. */
    private fun isWholeMedia(path: String): Boolean {
        val ext = path.substringAfterLast('.', "").lowercase()
        return ext == "mp4" || ext == "webm"
    }

    private fun wholeMedia(file: File?, rel: String, mime: String): WebResourceResponse {
        val headers = hashMapOf(
            "Accept-Ranges" to "none",
            "Cache-Control" to "no-store"
        )
        return try {
            val stream = if (file != null) {
                headers["Content-Length"] = file.length().toString()
                file.inputStream()
            } else {
                val length = assetLength(rel)
                if (length >= 0) headers["Content-Length"] = length.toString()
                appContext.assets.open(rel)
            }
            WebResourceResponse(mime, null, 200, "OK", headers, stream)
        } catch (_: Exception) {
            notFound()
        }
    }

    private fun assetLength(rel: String): Long {
        return try {
            appContext.assets.openFd(rel).use { it.length }
        } catch (_: Exception) {
            -1L
        }
    }

    /**
     * Open a stream positioned at [start] that yields at most [length] bytes.
     * Used for Range responses so the file is never loaded into memory.
     */
    private fun openStreamAt(file: File?, rel: String, start: Long, length: Long): InputStream? {
        return try {
            val stream: InputStream = if (file != null) FileInputStream(file) else appContext.assets.open(rel)
            try {
                skipFully(stream, start)
                BoundedInputStream(stream, length)
            } catch (e: Exception) {
                try {
                    stream.close()
                } catch (_: Exception) {
                }
                throw e
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun skipFully(input: InputStream, count: Long) {
        var remaining = count
        while (remaining > 0) {
            val skipped = input.skip(remaining)
            if (skipped > 0) {
                remaining -= skipped
            } else {
                if (input.read() < 0) throw IllegalStateException("unexpected end of stream")
                remaining -= 1
            }
        }
    }

    private class BoundedInputStream(
        private val input: InputStream,
        private var remaining: Long
    ) : InputStream() {
        override fun read(): Int {
            if (remaining <= 0) return -1
            val b = input.read()
            if (b >= 0) remaining -= 1
            return b
        }

        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (len == 0) return 0
            if (remaining <= 0) return -1
            val n = input.read(b, off, minOf(len.toLong(), remaining).toInt())
            if (n > 0) remaining -= n
            return n
        }

        override fun available(): Int =
            minOf(input.available().toLong(), remaining).toInt().coerceAtLeast(0)

        override fun close() = input.close()
    }

    private fun parseRange(header: String, total: Long): LongRange? {
        if (total <= 0) return null
        val raw = header.substringAfter("bytes=", "").substringBefore(',').trim()
        if (raw.isBlank()) return null
        val dash = raw.indexOf('-')
        if (dash < 0) return null
        val first = raw.substring(0, dash).trim()
        val last = raw.substring(dash + 1).trim()
        return try {
            if (first.isEmpty()) {
                val suffix = last.toLong()
                if (suffix <= 0) return null
                val start = (total - suffix).coerceAtLeast(0L)
                start..(total - 1)
            } else {
                val start = first.toLong()
                if (start < 0 || start >= total) return null
                val end = if (last.isEmpty()) total - 1 else last.toLong().coerceAtMost(total - 1)
                if (end < start) null else start..end
            }
        } catch (_: Exception) {
            null
        }
    }

    /** Copy all files currently in the active overlay (if any) into staging. */
    fun copyActiveTo(target: File) {
        val dir = active().directory ?: return
        copyDirectory(dir, target)
    }

    fun activeDirectory(): File? = active().directory

    private fun copyDirectory(src: File, dst: File) {
        dst.mkdirs()
        src.listFiles()?.forEach { f ->
            val out = File(dst, f.name)
            if (f.isDirectory) copyDirectory(f, out)
            else f.inputStream().use { input -> out.outputStream().use { output -> input.copyTo(output) } }
        }
    }

    /**
     * Activate a fully verified staging directory. Rejects unsafe versions,
     * hashes or staging paths before deleting/replacing anything.
     */
    fun activate(staging: File, version: String, manifestSha256: String): File {
        if (!isValidVersion(version)) throw IllegalArgumentException("非法版本号")
        if (!isSha256(manifestSha256)) throw IllegalArgumentException("非法manifest哈希")
        val target = versionDir(version) ?: throw IllegalArgumentException("非法版本号")
        val stagingCanonical = try {
            staging.canonicalFile
        } catch (_: Exception) {
            throw IllegalArgumentException("非法staging路径")
        }
        val rootCanonical = wikiRoot.canonicalFile
        if (!stagingCanonical.path.startsWith(rootCanonical.path + File.separator)) {
            throw IllegalArgumentException("非法staging路径")
        }
        synchronized(updateLock) {
            if (target.exists()) target.deleteRecursively()
            if (!staging.renameTo(target)) {
                staging.copyRecursively(target, overwrite = true)
                staging.deleteRecursively()
            }
            writeCurrentAtomic(version, manifestSha256.lowercase())
            // Remove previous downloaded versions immediately. The bundled asset
            // copy is immutable and is the only baseline kept.
            versionsRoot.listFiles()?.forEach { dir ->
                if (dir.name != version) dir.deleteRecursively()
            }
            // Drop the cache so the next active() re-validates the new overlay.
            overlayCache = null
        }
        // Force cleanup even though this thread is inside an update session.
        cleanupTransientFiles(force = true)
        return target
    }

    private fun writeCurrentAtomic(version: String, manifestSha256: String) {
        val payload = JSONObject()
            .put("version", version)
            .put("manifestSha256", manifestSha256)
            .toString()
        val tmp = File(wikiRoot, "current.tmp")
        try {
            FileOutputStream(tmp).use { out ->
                out.write(payload.toByteArray(Charsets.UTF_8))
                out.flush()
                out.fd.sync()
            }
            try {
                Files.move(
                    tmp.toPath(),
                    currentFile.toPath(),
                    StandardCopyOption.ATOMIC_MOVE,
                    StandardCopyOption.REPLACE_EXISTING
                )
                return
            } catch (_: Exception) {
                // Fall through to the legacy rename path.
            }
            if (currentFile.exists()) currentFile.delete()
            if (!tmp.renameTo(currentFile)) {
                currentFile.writeText(payload, Charsets.UTF_8)
                tmp.delete()
            }
        } catch (e: Exception) {
            try {
                tmp.delete()
            } catch (_: Exception) {
            }
            throw e
        }
    }

    fun stagingDir(): File {
        synchronized(updateLock) {
            stagingRoot.deleteRecursively()
            stagingRoot.mkdirs()
            return stagingRoot
        }
    }

    fun zipFile(): File {
        synchronized(updateLock) {
            zipFile.delete()
            return zipFile
        }
    }

    private data class Current(val version: String, val manifestSha256: String)

    private fun readCurrent(): Current? {
        if (!currentFile.isFile) return null
        return try {
            val o = JSONObject(currentFile.readText(Charsets.UTF_8))
            val version = o.optString("version")
            val sha = o.optString("manifestSha256")
            if (!isValidVersion(version) || !isSha256(sha)) {
                null
            } else {
                Current(version, sha.lowercase())
            }
        } catch (_: Exception) {
            null
        }
    }

    /** Resolve versions/<version> only when it stays inside versionsRoot. */
    private fun versionDir(version: String): File? {
        if (!isValidVersion(version)) return null
        return try {
            val root = versionsRoot.canonicalFile
            val dir = File(versionsRoot, version).canonicalFile
            if (dir.path.startsWith(root.path + File.separator)) dir else null
        } catch (_: Exception) {
            null
        }
    }

    private fun manifestStamp(manifest: File): String =
        "${manifest.length()}:${manifest.lastModified()}"

    private fun sanitize(path: String): String? {
        // Callers pass an already percent-decoded path (Uri.path). Do not decode
        // a second time: single-pass validation is easier to reason about.
        if (path.length > 2048) return null
        if (path.any { it.code < 0x20 || it.code == 0x7f }) return null
        var rel = path.replace('\\', '/')
        while (rel.startsWith("/")) rel = rel.removePrefix("/")
        if (rel.isBlank()) rel = "index.html"
        if (rel.endsWith("/")) rel += "index.html"
        val parts = rel.split('/')
        if (parts.any { it.isEmpty() || it == "." || it == ".." || it.contains(':') }) return null
        return rel
    }

    private fun mimeOf(path: String): String = when (path.substringAfterLast('.', "").lowercase()) {
        "html", "htm" -> "text/html"
        "js", "mjs" -> "text/javascript"
        "css" -> "text/css"
        "json" -> "application/json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        "ico" -> "image/x-icon"
        "woff" -> "font/woff"
        "woff2" -> "font/woff2"
        "ttf" -> "font/ttf"
        "mp3" -> "audio/mpeg"
        "ogg" -> "audio/ogg"
        "wav" -> "audio/wav"
        "mp4" -> "video/mp4"
        "webm" -> "video/webm"
        "wasm" -> "application/wasm"
        "txt", "md" -> "text/plain"
        else -> "application/octet-stream"
    }

    private fun notFound(): WebResourceResponse =
        WebResourceResponse(
            "text/html",
            "UTF-8",
            404,
            "Not Found",
            hashMapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream("404".toByteArray())
        )

    private fun rangeNotSatisfiable(): WebResourceResponse =
        WebResourceResponse(
            "text/html",
            "UTF-8",
            416,
            "Range Not Satisfiable",
            hashMapOf("Accept-Ranges" to "bytes", "Cache-Control" to "no-store"),
            ByteArrayInputStream(ByteArray(0))
        )

    companion object {
        const val MANIFEST = "site_manifest.json"
        const val BASELINE_FALLBACK_VERSION = "0.0.0"

        private val VERSION_RE = Regex("^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
        private val SHA256_RE = Regex("^[0-9a-fA-F]{64}$")

        /**
         * Version strings are used as directory names. Allow only a compact
         * filename-safe charset, with no path separators and no "..".
         */
        fun isValidVersion(version: String): Boolean =
            version.isNotEmpty() && !version.contains("..") && VERSION_RE.matches(version)

        fun isSha256(value: String): Boolean = SHA256_RE.matches(value)

        fun sha256(bytes: ByteArray): String {
            val d = MessageDigest.getInstance("SHA-256")
            return d.digest(bytes).joinToString("") { "%02x".format(it) }
        }

        fun sha256(file: File): String {
            val d = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buf = ByteArray(1024 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    d.update(buf, 0, n)
                }
            }
            return d.digest().joinToString("") { "%02x".format(it) }
        }
    }
}
