package com.blackcat.wiki

import android.content.Context
import android.util.Log
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import java.util.zip.ZipFile

/**
 * Two-phase update manager:
 *  - checkNow() only inspects metadata and returns a Plan; it never downloads.
 *  - downloadAsync(plan) runs only after the user confirms.
 *
 * Prefer incremental updates: download only files whose SHA-256 differs from
 * the active manifest, using filesBaseUrl (raw.githubusercontent.com). Fall
 * back to the full zip if the release does not provide manifestUrl/filesBaseUrl.
 *
 * Hardening:
 *  - Every remote manifest key is validated (normalized relative path, no
 *    traversal/absolute/backslash/colon, no manifest self-reference, SHA-256
 *    format) before it is used as a local path.
 *  - File count, per-file bytes, total bytes, zip entries, zip bytes and zip
 *    compression ratio are capped; downloads are streamed and capped.
 *  - Downloads are single-flight and cancelable; Range reads are streamed in
 *    SiteRepository.
 *  - Remote content version rollback is rejected (anti-rollback). Same version
 *    with a different manifest hash is allowed as a hotfix.
 *  - The installed-APK hash check is cached so a 400MB+ APK is not re-hashed on
 *    every check.
 */
class UpdateManager(
    context: Context,
    private val site: SiteRepository
) {
    private val appContext: Context = context.applicationContext ?: context

    data class ApkUpdate(
        val version: String,
        val minAppVersion: String,
        val apkUrl: String,
        val apkSha256: String,
        val apkBytes: Long,
        val changelog: String
    )

    data class Plan(
        val version: String,
        val manifestSha256: String,
        val incremental: Boolean,
        val changedFiles: Int,
        val changedBytes: Long,
        val packageUrl: String,
        val packageSha256: String,
        val packageBytes: Long,
        val manifestUrl: String,
        val filesBaseUrl: String,
        val manifestBytes: ByteArray?,
        val manifest: JSONObject?,
        val changelog: String
    ) {
        fun summary(): String = if (incremental) {
            val fallback = if (packageBytes > 0) "；失败时回退完整包 ${formatBytes(packageBytes)}" else ""
            "增量更新：${changedFiles} 个文件，约 ${formatBytes(changedBytes)}$fallback"
        } else {
            "完整更新：${formatBytes(packageBytes)}"
        }
    }

    data class Check(val plan: Plan?, val message: String, val apkUpdate: ApkUpdate? = null)
    data class Result(val updated: Boolean, val message: String)

    private val checking = AtomicBoolean(false)
    private val downloading = AtomicBoolean(false)
    private val cancelRequested = AtomicBoolean(false)
    @Volatile private var activeConnection: HttpURLConnection? = null
    @Volatile private var currentThread: Thread? = null

    fun isDownloading(): Boolean = downloading.get()
    fun isChecking(): Boolean = checking.get()

    /** Request cancellation of the in-flight download; safe to call from the UI thread. */
    fun cancelDownload() {
        cancelRequested.set(true)
        try {
            activeConnection?.disconnect()
        } catch (_: Exception) {
        }
        try {
            currentThread?.interrupt()
        } catch (_: Exception) {
        }
    }

    /**
     * Start a metadata check. Returns false if a check or download is already
     * running. [callback] is invoked on a background thread.
     */
    fun checkAsync(callback: (Check) -> Unit): Boolean {
        if (downloading.get()) return false
        if (!checking.compareAndSet(false, true)) return false
        val thread = Thread({
            var result: Check
            try {
                result = checkNow()
            } catch (e: Exception) {
                logFailure("update check failed", e)
                result = Check(null, "离线使用：${friendlyError(e, "更新检查失败")}")
            } finally {
                checking.set(false)
            }
            callback(result)
        }, "wiki-update-check")
        thread.isDaemon = true
        thread.start()
        return true
    }

    /**
     * Start downloading and activating [plan]. Returns false (without invoking
     * [callback]) if another download is already running.
     */
    fun downloadAsync(
        plan: Plan,
        progress: (percent: Int, message: String) -> Unit,
        callback: (Result) -> Unit
    ): Boolean {
        if (!downloading.compareAndSet(false, true)) return false
        cancelRequested.set(false)
        val thread = Thread({
            var result: Result? = null
            try {
                if (!site.beginUpdate()) {
                    result = Result(false, "更新任务正在进行，请稍候")
                } else {
                    result = try {
                        try {
                            if (plan.incremental) downloadIncremental(plan, progress)
                            else downloadFull(plan, progress)
                        } catch (e: CancelledException) {
                            throw e
                        } catch (e: Exception) {
                            if (cancelRequested.get()) throw CancelledException()
                            if (!plan.incremental || !plan.packageUrl.startsWith("https://")) throw e
                            logFailure("incremental update failed, falling back", e)
                            progress(0, "差异下载失败，改为下载完整包…")
                            downloadFull(plan, progress)
                        }
                        Result(true, "已更新到 ${plan.version}，旧版本已清理")
                    } catch (e: CancelledException) {
                        Result(false, "已取消更新")
                    } catch (e: Exception) {
                        logFailure("update download failed", e)
                        Result(false, "更新失败：${friendlyError(e, "下载或校验失败")}")
                    } finally {
                        site.endUpdate()
                    }
                }
            } catch (e: Exception) {
                logFailure("update task failed", e)
                result = Result(false, "更新失败：${friendlyError(e, "更新任务异常")}")
            } finally {
                try {
                    site.cleanupTransientFiles()
                } catch (_: Exception) {
                }
                currentThread = null
                activeConnection = null
                cancelRequested.set(false)
                downloading.set(false)
            }
            callback(result ?: Result(false, "更新失败"))
        }, "wiki-update-download")
        currentThread = thread
        thread.isDaemon = true
        thread.start()
        return true
    }

    private fun checkNow(): Check {
        val url = BuildConfig.UPDATE_MANIFEST_URL
        if (!url.startsWith("https://")) {
            return Check(null, "未配置更新地址，使用内置离线内容")
        }

        val latest = JSONObject(fetchText(url, MAX_LATEST_BYTES))
        val remoteVersion = str(latest, "version")
        val remoteManifestSha = str(latest, "manifestSha256")
        if (!SiteRepository.isValidVersion(remoteVersion) || !SiteRepository.isSha256(remoteManifestSha)) {
            return Check(null, "latest.json 缺少或包含非法的 version/manifestSha256")
        }
        val changelog = str(latest, "changelog").take(MAX_CHANGELOG_CHARS)
        val rawMinApp = str(latest, "minAppVersion", "0").ifBlank { "0" }.take(32)
        val minApp = if (VERSION_LIKE_RE.matches(rawMinApp)) rawMinApp else "0"

        if (compareVersion(BuildConfig.APP_VERSION, minApp) < 0) {
            val apkUrl = str(latest, "apkUrl")
            val apkSha = str(latest, "apkSha256")
            var apkBytes = latest.optLong("apkBytes", 0L)
            if (apkBytes <= 0L) apkBytes = latest.optLong("apkSize", 0L)
            val apkUpdate = if (apkUrl.startsWith("https://")) {
                ApkUpdate(
                    version = remoteVersion,
                    minAppVersion = minApp,
                    apkUrl = apkUrl,
                    apkSha256 = if (SiteRepository.isSha256(apkSha)) apkSha.lowercase() else "",
                    apkBytes = if (apkBytes > 0L) apkBytes else 0L,
                    changelog = changelog
                )
            } else {
                null
            }
            val message = if (apkUpdate != null) {
                "需要先安装新版 APK：$minApp"
            } else {
                "需要先安装新版 APK：$minApp（latest.json 未提供 apkUrl）"
            }
            return Check(null, message, apkUpdate)
        }

        var apkNotice = ""
        val apkSha = str(latest, "apkSha256")
        if (SiteRepository.isSha256(apkSha)) {
            val installed = apkSha256Cached(apkSha)
            if (installed.isNotEmpty() && !installed.equals(apkSha, true)) {
                apkNotice = "；当前 APK 不是发布版，Wiki 内容仍可更新"
            }
        }

        val active = site.active()
        val versionCmp = compareVersion(remoteVersion, active.version)
        if (versionCmp < 0) {
            // Anti-rollback: never downgrade content to an older version.
            return Check(null, "已拒绝回退：远端内容版本 $remoteVersion 低于当前版本 ${active.version}$apkNotice")
        }
        if (versionCmp == 0 && active.manifestSha256.equals(remoteManifestSha, true)) {
            return Check(null, "已是最新内容：${active.version}$apkNotice")
        }
        val updateLabel = if (versionCmp == 0) "发现 Wiki 内容修复 $remoteVersion" else "发现 Wiki 更新 $remoteVersion"

        val manifestUrl = str(latest, "manifestUrl")
        val filesBaseUrl = str(latest, "filesBaseUrl")
        if (manifestUrl.startsWith("https://") && filesBaseUrl.startsWith("https://")) {
            val manifestBytes = fetchBytes(manifestUrl, MAX_MANIFEST_BYTES)
            val manifestSha = sha256(manifestBytes)
            if (!manifestSha.equals(remoteManifestSha, true)) {
                throw IllegalStateException("远端 site_manifest.json 哈希不匹配")
            }
            val manifest = JSONObject(String(manifestBytes, Charsets.UTF_8))
            if (str(manifest, "version") != remoteVersion) {
                throw IllegalStateException("manifest 版本与 latest.json 不一致")
            }
            val remoteFiles = manifest.optJSONObject("files")
                ?: throw IllegalStateException("manifest 缺少 files")
            val sizes = manifest.optJSONObject("sizes")
            validateManifestFiles(remoteFiles, sizes)
            val localFiles = site.activeManifest().optJSONObject("files") ?: JSONObject()

            val changed = ArrayList<String>()
            var changedBytes = 0L
            val keys = remoteFiles.keys()
            while (keys.hasNext()) {
                val rel = keys.next()
                val remoteHash = remoteFiles.optString(rel)
                val localHash = localFiles.optString(rel)
                if (!remoteHash.equals(localHash, true)) {
                    if (changed.size >= MAX_UPDATE_FILES) {
                        throw IllegalStateException("更新文件数超过上限")
                    }
                    changed += rel
                    val declaredSize = if (sizes != null && sizes.has(rel)) sizes.optLong(rel, 0L) else 0L
                    changedBytes += declaredSize
                    if (changedBytes > MAX_UPDATE_TOTAL_BYTES) {
                        throw IllegalStateException("更新文件总大小超过上限")
                    }
                }
            }
            val packageBytes = latest.optLong("packageBytes", 0L).coerceAtLeast(0L)
            if (packageBytes > MAX_PACKAGE_BYTES) {
                return Check(null, "完整包大小超过上限，已拒绝更新")
            }
            return Check(
                Plan(
                    remoteVersion, remoteManifestSha, true,
                    changed.size, changedBytes,
                    str(latest, "packageUrl"), str(latest, "packageSha256"),
                    packageBytes,
                    manifestUrl, filesBaseUrl, manifestBytes, manifest,
                    changelog
                ),
                updateLabel + apkNotice
            )
        }

        val packageUrl = str(latest, "packageUrl")
        val packageSha = str(latest, "packageSha256")
        if (!packageUrl.startsWith("https://") || !SiteRepository.isSha256(packageSha)) {
            return Check(null, "latest.json 缺少合法的 packageUrl/packageSha256")
        }
        val packageBytes = latest.optLong("packageBytes", 0L).coerceAtLeast(0L)
        if (packageBytes > MAX_PACKAGE_BYTES) {
            return Check(null, "完整包大小超过上限，已拒绝更新")
        }
        return Check(
            Plan(
                remoteVersion, remoteManifestSha, false,
                0, 0, packageUrl, packageSha,
                packageBytes,
                "", "", null, null,
                changelog
            ),
            updateLabel + apkNotice
        )
    }

    private fun downloadIncremental(
        plan: Plan,
        progress: (Int, String) -> Unit
    ) {
        val manifest = plan.manifest ?: throw IllegalStateException("缺少增量 manifest")
        val manifestBytes = plan.manifestBytes ?: throw IllegalStateException("缺少 manifest 内容")
        if (manifestBytes.size > MAX_MANIFEST_BYTES) throw IllegalStateException("manifest 过大")
        if (!sha256(manifestBytes).equals(plan.manifestSha256, true)) {
            throw IllegalStateException("manifest 哈希不匹配")
        }
        val remoteFiles = manifest.optJSONObject("files")
            ?: throw IllegalStateException("manifest 缺少 files")
        val sizes = manifest.optJSONObject("sizes")
        validateManifestFiles(remoteFiles, sizes)
        val localFiles = site.activeManifest().optJSONObject("files") ?: JSONObject()

        val changed = ArrayList<String>()
        var declaredBytes = 0L
        val keys = remoteFiles.keys()
        while (keys.hasNext()) {
            val rel = keys.next()
            if (!remoteFiles.optString(rel).equals(localFiles.optString(rel), true)) {
                if (changed.size >= MAX_UPDATE_FILES) {
                    throw IllegalStateException("更新文件数超过上限")
                }
                changed += rel
                if (sizes != null && sizes.has(rel)) declaredBytes += sizes.optLong(rel, 0L)
                if (declaredBytes > MAX_UPDATE_TOTAL_BYTES) {
                    throw IllegalStateException("更新文件总大小超过上限")
                }
            }
        }

        val staging = site.stagingDir()
        ensureNotCancelled()
        progress(-1, "准备本地文件…")
        site.copyActiveTo(staging)

        var done = 0
        var downloaded = 0L
        for (rel in changed) {
            ensureNotCancelled()
            val safe = safeFile(staging, rel)
            if (safe.exists() && !safe.isFile) throw IllegalStateException("manifest 路径与目录冲突")
            safe.parentFile?.mkdirs()
            progress((done * 100 / maxOf(1, changed.size)), "下载 $rel")
            val expectedSize = if (sizes != null && sizes.has(rel)) sizes.optLong(rel, 0L) else -1L
            val remainingBudget = MAX_UPDATE_TOTAL_BYTES - downloaded
            if (remainingBudget <= 0) throw IllegalStateException("下载总量超过上限")
            val maxForFile = minOf(MAX_SINGLE_FILE_BYTES, remainingBudget)
            if (expectedSize > maxForFile) throw IllegalStateException("文件大小超过上限：$rel")
            downloadTo(joinUrl(plan.filesBaseUrl, rel), safe, maxForFile)
            downloaded += safe.length()
            if (downloaded > MAX_UPDATE_TOTAL_BYTES) throw IllegalStateException("下载总量超过上限")
            if (expectedSize >= 0L && safe.length() != expectedSize) {
                throw IllegalStateException("文件大小与 manifest 不一致：$rel")
            }
            if (!sha256(safe).equals(remoteFiles.optString(rel), true)) {
                throw IllegalStateException("文件哈希不匹配：$rel")
            }
            done += 1
        }

        ensureNotCancelled()
        // Write the exact manifest bytes verified against latest.json, not a
        // re-serialized object.
        File(staging, SiteRepository.MANIFEST).writeBytes(manifestBytes)

        // Remove stale overlay files that are no longer in the remote file set.
        val remoteKeys = HashSet<String>()
        val allKeys = remoteFiles.keys()
        while (allKeys.hasNext()) remoteKeys += allKeys.next()
        staging.walkTopDown().filter { it.isFile }.forEach { f ->
            val rel = f.relativeTo(staging).invariantSeparatorsPath
            if (rel != SiteRepository.MANIFEST && rel !in remoteKeys) f.delete()
        }

        // Verify all remote entries: downloaded/overlay files by hash, and
        // unchanged entries against the trusted baseline manifest.
        var checkBytes = 0L
        val checkKeys = remoteFiles.keys()
        while (checkKeys.hasNext()) {
            val rel = checkKeys.next()
            val f = safeFile(staging, rel)
            if (f.exists() && !f.isFile) throw IllegalStateException("manifest 路径与目录冲突")
            val want = remoteFiles.optString(rel)
            if (f.isFile) {
                checkBytes += f.length()
                if (checkBytes > MAX_UPDATE_TOTAL_BYTES) throw IllegalStateException("更新内容总大小超过上限")
                if (!sha256(f).equals(want, true)) throw IllegalStateException("哈希不匹配：$rel")
            } else {
                if (!localFiles.optString(rel).equals(want, true)) {
                    throw IllegalStateException("缺少基线文件：$rel")
                }
            }
        }

        ensureNotCancelled()
        progress(100, "校验完成")
        site.activate(staging, plan.version, plan.manifestSha256)
    }

    private fun downloadFull(plan: Plan, progress: (Int, String) -> Unit) {
        if (!plan.packageUrl.startsWith("https://") || !SiteRepository.isSha256(plan.packageSha256)) {
            throw IllegalStateException("缺少完整包地址或哈希")
        }
        if (plan.packageBytes > MAX_PACKAGE_BYTES) throw IllegalStateException("完整包大小超过上限")
        ensureNotCancelled()
        val download = site.zipFile()
        progress(0, "下载更新包…")
        val maxBytes = if (plan.packageBytes > 0L) plan.packageBytes else MAX_PACKAGE_BYTES
        downloadWithProgress(plan.packageUrl, download, maxBytes) { pct -> progress(pct, "下载更新包…") }
        ensureNotCancelled()
        progress(100, "校验更新包…")
        val actualPackageSha = sha256(download)
        if (!actualPackageSha.equals(plan.packageSha256, true)) {
            download.delete()
            throw IllegalStateException("更新包 SHA-256 不匹配")
        }

        val staging = site.stagingDir()
        ensureNotCancelled()
        unzip(download, staging)
        download.delete()
        ensureNotCancelled()
        val manifestFile = File(staging, SiteRepository.MANIFEST)
        if (!manifestFile.isFile) throw IllegalStateException("更新包缺少 site_manifest.json")
        if (manifestFile.length() > MAX_MANIFEST_BYTES) throw IllegalStateException("site_manifest.json 过大")
        val manifestSha = sha256(manifestFile)
        if (!manifestSha.equals(plan.manifestSha256, true)) {
            throw IllegalStateException("site_manifest.json 哈希不匹配")
        }
        val manifest = JSONObject(manifestFile.readText(Charsets.UTF_8))
        if (str(manifest, "version") != plan.version) {
            throw IllegalStateException("manifest 版本与 latest.json 不一致")
        }
        verifyFiles(staging, manifest)
        ensureNotCancelled()
        site.activate(staging, plan.version, manifestSha)
    }

    private fun verifyFiles(root: File, manifest: JSONObject) {
        val files = manifest.optJSONObject("files")
            ?: throw IllegalStateException("manifest 缺少 files")
        validateManifestFiles(files, manifest.optJSONObject("sizes"))
        val expected = HashSet<String>()
        val keys = files.keys()
        while (keys.hasNext()) {
            val rel = keys.next()
            expected += rel
            val f = safeFile(root, rel)
            if (!f.isFile) throw IllegalStateException("缺少文件：$rel")
            if (!sha256(f).equals(files.optString(rel), true)) {
                throw IllegalStateException("哈希不匹配：$rel")
            }
        }
        val actual = root.walkTopDown()
            .filter { it.isFile }
            .map { it.relativeTo(root).invariantSeparatorsPath }
            .toSet() - SiteRepository.MANIFEST
        if (actual != expected) throw IllegalStateException("更新包文件清单不一致")
    }

    private fun unzip(zip: File, out: File) {
        out.mkdirs()
        val rootPath = out.canonicalFile.path
        val seen = HashSet<String>()
        var entryCount = 0
        var totalBytes = 0L
        ZipFile(zip).use { zf ->
            for (entry in zf.entries()) {
                if (++entryCount > MAX_ZIP_ENTRIES) {
                    throw IllegalStateException("ZIP 条目数超过上限")
                }
                val name = entry.name.replace('\\', '/')
                if (name.isBlank()) continue
                val isDir = entry.isDirectory || name.endsWith("/")
                val path = if (isDir) name.trimEnd('/') else name
                if (path.isEmpty() || path.startsWith("/") || path.contains("..") ||
                    path.contains(':') || path.any { it.code < 0x20 || it.code == 0x7f }
                ) {
                    throw IllegalStateException("非法 ZIP 路径")
                }
                val parts = path.split('/')
                if (parts.any { it.isEmpty() || it == "." || it == ".." }) {
                    throw IllegalStateException("非法 ZIP 路径")
                }
                if (isDir) {
                    val dir = File(out, path).canonicalFile
                    if (!dir.path.startsWith(rootPath + File.separator)) {
                        throw IllegalStateException("ZIP 路径越界")
                    }
                    dir.mkdirs()
                    continue
                }
                if (!seen.add(path)) throw IllegalStateException("ZIP 内重复文件")
                val declaredSize = entry.size
                if (declaredSize < 0L || declaredSize > MAX_SINGLE_FILE_BYTES) {
                    throw IllegalStateException("ZIP 条目大小超过上限")
                }
                val compressedSize = entry.compressedSize
                if (declaredSize > 0L && compressedSize > 0L &&
                    declaredSize > compressedSize * MAX_COMPRESSION_RATIO
                ) {
                    throw IllegalStateException("ZIP 压缩比异常")
                }
                val dst = File(out, path).canonicalFile
                if (!dst.path.startsWith(rootPath + File.separator)) {
                    throw IllegalStateException("ZIP 路径越界")
                }
                dst.parentFile?.mkdirs()
                var written = 0L
                zf.getInputStream(entry).use { input ->
                    FileOutputStream(dst).use { output ->
                        val buf = ByteArray(256 * 1024)
                        while (true) {
                            ensureNotCancelled()
                            val n = input.read(buf)
                            if (n < 0) break
                            if (n == 0) continue
                            written += n
                            totalBytes += n
                            if (written > MAX_SINGLE_FILE_BYTES) {
                                throw IllegalStateException("ZIP 条目解压后过大")
                            }
                            if (totalBytes > MAX_ZIP_TOTAL_BYTES) {
                                throw IllegalStateException("ZIP 解压总量超过上限")
                            }
                            output.write(buf, 0, n)
                        }
                        output.flush()
                    }
                }
                if (written != declaredSize) throw IllegalStateException("ZIP 条目大小不一致")
            }
        }
    }

    private fun downloadWithProgress(
        url: String,
        dst: File,
        maxBytes: Long,
        onProgress: (Int) -> Unit
    ) {
        if (maxBytes <= 0L) throw IllegalStateException("无效的下载上限")
        val conn = openHttps(url, CONNECT_TIMEOUT_MS, READ_TIMEOUT_MS)
        activeConnection = conn
        try {
            ensureNotCancelled()
            val code = conn.responseCode
            if (code !in 200..299) throw IllegalStateException("HTTP $code")
            val declared = conn.contentLengthLong
            if (declared > maxBytes) throw IllegalStateException("下载内容超过大小上限")
            var read = 0L
            dst.parentFile?.mkdirs()
            conn.inputStream.use { input ->
                dst.outputStream().use { output ->
                    val buf = ByteArray(256 * 1024)
                    while (true) {
                        ensureNotCancelled()
                        val n = input.read(buf)
                        if (n < 0) break
                        if (n == 0) continue
                        read += n
                        if (read > maxBytes) throw IllegalStateException("下载内容超过大小上限")
                        output.write(buf, 0, n)
                        if (declared > 0L) {
                            onProgress(((read * 100) / declared).toInt().coerceIn(0, 99))
                        }
                    }
                    output.flush()
                }
            }
        } catch (e: Exception) {
            try {
                dst.delete()
            } catch (_: Exception) {
            }
            throw e
        } finally {
            activeConnection = null
            try {
                conn.disconnect()
            } catch (_: Exception) {
            }
        }
    }

    private fun downloadTo(url: String, dst: File, maxBytes: Long) {
        if (maxBytes <= 0L) throw IllegalStateException("文件大小超过上限")
        val conn = openHttps(url, CONNECT_TIMEOUT_MS, READ_TIMEOUT_MS)
        activeConnection = conn
        try {
            ensureNotCancelled()
            val code = conn.responseCode
            if (code !in 200..299) throw IllegalStateException("HTTP $code")
            val declared = conn.contentLengthLong
            if (declared > maxBytes) throw IllegalStateException("文件超过大小上限")
            var read = 0L
            conn.inputStream.use { input ->
                dst.outputStream().use { output ->
                    val buf = ByteArray(256 * 1024)
                    while (true) {
                        ensureNotCancelled()
                        val n = input.read(buf)
                        if (n < 0) break
                        if (n == 0) continue
                        read += n
                        if (read > maxBytes) throw IllegalStateException("文件超过大小上限")
                        output.write(buf, 0, n)
                    }
                    output.flush()
                }
            }
        } catch (e: Exception) {
            try {
                dst.delete()
            } catch (_: Exception) {
            }
            throw e
        } finally {
            activeConnection = null
            try {
                conn.disconnect()
            } catch (_: Exception) {
            }
        }
    }

    /**
     * Open an HTTP(S) connection, following up to [MAX_REDIRECTS] redirects
     * manually so a redirect can never downgrade https:// to http://.
     */
    private fun openHttps(url: String, connectTimeoutMs: Int, readTimeoutMs: Int): HttpURLConnection {
        var current = url
        for (hop in 0..MAX_REDIRECTS) {
            if (!current.startsWith("https://")) throw IllegalStateException("仅允许 HTTPS 更新地址")
            val conn = (URL(current).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                setRequestProperty("User-Agent", "BlackCatWiki/${BuildConfig.APP_VERSION}")
                setRequestProperty("Accept-Encoding", "identity")
            }
            val code = try {
                conn.responseCode
            } catch (e: Exception) {
                try {
                    conn.disconnect()
                } catch (_: Exception) {
                }
                throw e
            }
            if (code in 300..399) {
                val location = conn.getHeaderField("Location")
                try {
                    conn.disconnect()
                } catch (_: Exception) {
                }
                if (location.isNullOrBlank() || hop >= MAX_REDIRECTS) {
                    throw IllegalStateException("更新地址重定向异常")
                }
                val next = URL(URL(current), location).toString()
                if (!next.startsWith("https://")) throw IllegalStateException("拒绝非 HTTPS 重定向")
                current = next
                continue
            }
            return conn
        }
        throw IllegalStateException("更新地址重定向次数过多")
    }

    private fun joinUrl(base: String, rel: String): String {
        val encoded = rel.split('/').joinToString("/") {
            URLEncoder.encode(it, "UTF-8").replace("+", "%20")
        }
        return base.trimEnd('/') + "/" + encoded
    }

    private fun fetchText(url: String, max: Int): String =
        String(fetchBytes(url, max), Charsets.UTF_8)

    private fun fetchBytes(url: String, max: Int): ByteArray {
        val conn = openHttps(url, META_CONNECT_TIMEOUT_MS, META_READ_TIMEOUT_MS)
        try {
            if (conn.responseCode !in 200..299) throw IllegalStateException("HTTP ${conn.responseCode}")
            if (conn.contentLengthLong > max) throw IllegalStateException("响应过大")
            BufferedInputStream(conn.inputStream).use { input ->
                val out = ByteArrayOutputStream()
                val buf = ByteArray(8192)
                var total = 0
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    total += n
                    if (total > max) throw IllegalStateException("响应过大")
                    out.write(buf, 0, n)
                }
                return out.toByteArray()
            }
        } finally {
            try {
                conn.disconnect()
            } catch (_: Exception) {
            }
        }
    }

    /**
     * Validate every key/value pair in manifest.files before any of them is
     * used as a local path. Also enforce file-count, size and SHA-256 format
     * limits when metadata is present.
     */
    private fun validateManifestFiles(files: JSONObject, sizes: JSONObject?) {
        val count = files.length()
        if (count <= 0) throw IllegalStateException("manifest 文件列表为空")
        if (count > MAX_UPDATE_FILES) throw IllegalStateException("manifest 文件数超过上限")
        var declaredTotal = 0L
        val keys = files.keys()
        while (keys.hasNext()) {
            val rel = keys.next()
            if (!isSafeRelPath(rel)) throw IllegalStateException("非法 manifest 路径")
            val hash = files.optString(rel)
            if (!SiteRepository.isSha256(hash)) throw IllegalStateException("manifest 文件哈希格式非法")
            if (sizes != null && sizes.has(rel)) {
                val size = sizes.optLong(rel, -1L)
                if (size < 0L) throw IllegalStateException("manifest 文件大小非法")
                if (size > MAX_SINGLE_FILE_BYTES) throw IllegalStateException("manifest 文件超过单文件大小上限")
                declaredTotal += size
                if (declaredTotal > MAX_UPDATE_TOTAL_BYTES) {
                    throw IllegalStateException("manifest 文件总大小超过上限")
                }
            }
        }
    }

    /**
     * A manifest key must be a normalized relative file path: no absolute
     * prefix, no ".."/"." segments, no empty segments, no backslash/colon/
     * control characters, no leading/trailing whitespace and no manifest
     * self-reference. Canonical containment is checked again in [safeFile].
     */
    private fun isSafeRelPath(rel: String): Boolean {
        if (rel.isEmpty() || rel.length > 1024) return false
        if (rel != rel.trim()) return false
        if (rel.startsWith("/") || rel.endsWith("/")) return false
        if (rel.contains('\\') || rel.contains(':') || rel.contains("..")) return false
        if (rel.any { it.code < 0x20 || it.code == 0x7f }) return false
        if (rel.equals(SiteRepository.MANIFEST, ignoreCase = true)) return false
        val parts = rel.split('/')
        return parts.none { it.isEmpty() || it == "." || it == ".." }
    }

    /** Resolve [rel] under [root] and verify the canonical path stays inside. */
    private fun safeFile(root: File, rel: String): File {
        if (!isSafeRelPath(rel)) throw IllegalStateException("非法 manifest 路径")
        val rootCanonical = root.canonicalFile
        val file = File(rootCanonical, rel).canonicalFile
        if (!file.path.startsWith(rootCanonical.path + File.separator)) {
            throw IllegalStateException("manifest 路径越界")
        }
        return file
    }

    /**
     * Hash the installed APK only when it changed or the expected release hash
     * changed. Results persist in SharedPreferences so onResume checks do not
     * re-read a 400MB+ APK.
     */
    private fun apkSha256Cached(expectedSha: String): String {
        val apk = File(appContext.applicationInfo.sourceDir)
        if (!apk.isFile) return ""
        val length = apk.length()
        val mtime = apk.lastModified()
        val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val cachedPath = prefs.getString(KEY_APK_PATH, "") ?: ""
        val cachedActual = prefs.getString(KEY_APK_ACTUAL_SHA, "") ?: ""
        if (cachedPath == apk.path &&
            prefs.getLong(KEY_APK_LEN, -1L) == length &&
            prefs.getLong(KEY_APK_MTIME, -1L) == mtime &&
            (prefs.getString(KEY_APK_REMOTE_SHA, "") ?: "").equals(expectedSha, true) &&
            SiteRepository.isSha256(cachedActual)
        ) {
            return cachedActual
        }
        val actual = try {
            sha256(apk)
        } catch (_: Exception) {
            ""
        }
        prefs.edit()
            .putString(KEY_APK_PATH, apk.path)
            .putLong(KEY_APK_LEN, length)
            .putLong(KEY_APK_MTIME, mtime)
            .putString(KEY_APK_REMOTE_SHA, expectedSha.lowercase())
            .putString(KEY_APK_ACTUAL_SHA, actual)
            .apply()
        return actual
    }

    private fun ensureNotCancelled() {
        if (cancelRequested.get() || Thread.currentThread().isInterrupted) {
            throw CancelledException()
        }
    }

    private fun logFailure(what: String, e: Exception) {
        // Never log URLs, file paths or stack traces. Debug builds only get the
        // exception type; release builds stay silent.
        if (BuildConfig.DEBUG) {
            Log.w(TAG, "$what: ${e.javaClass.simpleName}")
        }
    }

    private fun friendlyError(e: Exception, fallback: String): String =
        (e.message ?: fallback).take(200)

    private fun str(obj: JSONObject, key: String, fallback: String = ""): String {
        if (!obj.has(key) || obj.isNull(key)) return fallback
        return obj.optString(key, fallback)
    }

    private fun compareVersion(a: String, b: String): Int {
        fun parts(s: String): List<Long> =
            s.trim().trimStart('v', 'V').split('.', '-', '_', '+').map { raw ->
                val digits = raw.takeWhile { it.isDigit() }
                if (digits.isEmpty()) 0L else (digits.toLongOrNull() ?: Long.MAX_VALUE)
            }
        val pa = parts(a)
        val pb = parts(b)
        for (i in 0 until maxOf(pa.size, pb.size)) {
            val x = pa.getOrElse(i) { 0L }
            val y = pb.getOrElse(i) { 0L }
            if (x != y) return x.compareTo(y)
        }
        return 0
    }

    private class CancelledException : Exception("cancelled")

    companion object {
        private const val TAG = "BlackCatWiki"
        private const val MAX_LATEST_BYTES = 2 * 1024 * 1024
        private const val MAX_MANIFEST_BYTES = 12 * 1024 * 1024
        private const val MAX_CHANGELOG_CHARS = 4000
        private const val MAX_UPDATE_FILES = 5000
        private const val MAX_SINGLE_FILE_BYTES = 256L * 1024 * 1024
        private const val MAX_UPDATE_TOTAL_BYTES = 1024L * 1024 * 1024
        private const val MAX_PACKAGE_BYTES = 1536L * 1024 * 1024
        private const val MAX_ZIP_ENTRIES = 10000
        private const val MAX_ZIP_TOTAL_BYTES = MAX_UPDATE_TOTAL_BYTES
        private const val MAX_COMPRESSION_RATIO = 100L
        private const val MAX_REDIRECTS = 5
        private const val CONNECT_TIMEOUT_MS = 20_000
        private const val READ_TIMEOUT_MS = 180_000
        private const val META_CONNECT_TIMEOUT_MS = 15_000
        private const val META_READ_TIMEOUT_MS = 20_000
        private const val PREFS_NAME = "wiki_update_cache"
        private const val KEY_APK_PATH = "apk_path"
        private const val KEY_APK_LEN = "apk_len"
        private const val KEY_APK_MTIME = "apk_mtime"
        private const val KEY_APK_REMOTE_SHA = "apk_remote_sha"
        private const val KEY_APK_ACTUAL_SHA = "apk_actual_sha"
        private val VERSION_LIKE_RE = Regex("^[vV]?[0-9]+(\\.[0-9]+){0,3}$")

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

        fun formatBytes(bytes: Long): String = when {
            bytes >= 1024L * 1024 * 1024 -> String.format("%.2f GB", bytes / 1024.0 / 1024.0 / 1024.0)
            bytes >= 1024 * 1024 -> String.format("%.1f MB", bytes / 1024.0 / 1024.0)
            bytes >= 1024 -> String.format("%.1f KB", bytes / 1024.0)
            else -> "$bytes B"
        }
    }
}
