package com.blackcat.wiki

import android.app.Activity
import android.app.AlertDialog
import android.app.ProgressDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import java.io.ByteArrayInputStream

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var site: SiteRepository
    private lateinit var updateManager: UpdateManager

    private var lastCheckAt = 0L
    private var lastBridgeCheckAt = 0L
    private var checking = false
    private var prompting = false
    private var downloading = false
    private var lastPromptedVersion = ""
    private var progressDialog: ProgressDialog? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        site = SiteRepository(applicationContext)
        updateManager = UpdateManager(applicationContext, site)

        webView = WebView(this).apply {
            setBackgroundColor(Color.WHITE)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                // Keep the WebView isolated from the filesystem / content
                // providers. Never enable file-URL cross-origin access or
                // WebView debugging here.
                allowFileAccess = false
                allowContentAccess = false
                useWideViewPort = true
                loadWithOverviewMode = true
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                textZoom = 100
                cacheMode = WebSettings.LOAD_DEFAULT
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            }
            webChromeClient = object : WebChromeClient() {
                override fun onJsConfirm(
                    view: WebView?,
                    url: String?,
                    message: String?,
                    result: JsResult?
                ): Boolean {
                    if (result == null) return false
                    AlertDialog.Builder(this@MainActivity)
                        .setMessage(message ?: "")
                        .setPositiveButton("确定") { _, _ -> result.confirm() }
                        .setNegativeButton("取消") { _, _ -> result.cancel() }
                        .setOnCancelListener { result.cancel() }
                        .show()
                    return true
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return try {
                        val uri = request.url ?: return blockedResponse()
                        val scheme = uri.scheme?.lowercase()
                        val host = uri.host?.lowercase()
                        if (host == APP_HOST) {
                            // Only https://appassets.androidplatform.net/wiki/
                            // is served, and only from local assets/overlay.
                            // Every other appassets path returns a local 404;
                            // it never falls through to the network.
                            if (scheme != "https") return blockedResponse()
                            val path = uri.path ?: return blockedResponse()
                            if (!path.startsWith(WIKI_PATH_PREFIX)) return blockedResponse()
                            val range = request.requestHeaders["Range"]
                                ?: request.requestHeaders["range"]
                            site.response(path.removePrefix(WIKI_PATH_PREFIX), range)
                        } else if (scheme == "http" || scheme == "https") {
                            // The App shell is fully local. Block external
                            // subresources to prevent exfiltration / injected
                            // third-party scripts. User-initiated links are
                            // opened in the system browser instead.
                            blockedResponse()
                        } else {
                            null
                        }
                    } catch (_: Exception) {
                        blockedResponse()
                    }
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    return try {
                        val uri = request.url ?: return true
                        val scheme = uri.scheme?.lowercase()
                        val host = uri.host?.lowercase()
                        if (host == APP_HOST) {
                            // Local /wiki/ pages stay in the WebView; any other
                            // appassets URL is blocked so it cannot load remotely.
                            return !(scheme == "https" &&
                                (uri.path ?: "").startsWith(WIKI_PATH_PREFIX))
                        }
                        if (scheme == "http" || scheme == "https") {
                            if (request.isForMainFrame) openExternal(uri)
                            // Sub-frames never navigate the user away.
                            true
                        } else {
                            // Block file:, content:, intent:, javascript:, mailto:,
                            // tel: and all other custom schemes. Only http(s)
                            // links are handed to external apps.
                            true
                        }
                    } catch (_: Exception) {
                        true
                    }
                }
            }
            addJavascriptInterface(object {
                @JavascriptInterface
                fun checkForUpdates() {
                    runOnUiThread {
                        // The bridge is only available to the local wiki page.
                        // The shell blocks external frames/resources, and this
                        // check keeps a navigated-away page from using it.
                        val current = try {
                            this@MainActivity.webView.url
                        } catch (_: Exception) {
                            null
                        }
                        if (!isLocalWikiUrl(current)) return@runOnUiThread
                        val now = SystemClock.elapsedRealtime()
                        if (lastBridgeCheckAt != 0L && now - lastBridgeCheckAt < BRIDGE_MIN_INTERVAL_MS) {
                            return@runOnUiThread
                        }
                        lastBridgeCheckAt = now
                        this@MainActivity.checkForUpdates(force = true)
                    }
                }
            }, "WikiApp")
            // Long-press anywhere to force a manual update check (rate-limited).
            setOnLongClickListener {
                checkForUpdates(force = true)
                true
            }
        }
        setContentView(webView)
        webView.loadUrl(START_URL)
        checkForUpdates(force = true)
    }

    private fun isLocalWikiUrl(url: String?): Boolean {
        if (url.isNullOrEmpty()) return false
        return try {
            val uri = Uri.parse(url)
            uri.scheme?.lowercase() == "https" &&
                uri.host?.lowercase() == APP_HOST &&
                (uri.path ?: "").startsWith(WIKI_PATH_PREFIX)
        } catch (_: Exception) {
            false
        }
    }

    private fun blockedResponse(): WebResourceResponse =
        WebResourceResponse(
            "text/html",
            "UTF-8",
            404,
            "Not Found",
            hashMapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream("404".toByteArray())
        )

    private fun checkForUpdates(force: Boolean) {
        if (checking || prompting || downloading) return
        val now = SystemClock.elapsedRealtime()
        if (!force && lastCheckAt != 0L && now - lastCheckAt < AUTO_CHECK_MIN_INTERVAL_MS) return
        if (force && lastCheckAt != 0L && now - lastCheckAt < MANUAL_CHECK_MIN_INTERVAL_MS) return
        val started = updateManager.checkAsync { check ->
            runOnUiThread {
                checking = false
                if (isFinishing || isDestroyed) return@runOnUiThread
                handleCheckResult(check, force)
            }
        }
        if (!started) return
        checking = true
        lastCheckAt = now
        if (force) {
            Toast.makeText(this, "正在检查 Wiki 更新…", Toast.LENGTH_SHORT).show()
        }
    }

    private fun handleCheckResult(check: UpdateManager.Check, force: Boolean) {
        val plan = check.plan
        val apkUpdate = check.apkUpdate
        if (plan == null) {
            if (apkUpdate != null) {
                val key = "apk:${apkUpdate.version}:${apkUpdate.minAppVersion}"
                if (!force && key == lastPromptedVersion) return
                lastPromptedVersion = key
                showApkUpdatePrompt(apkUpdate)
                return
            }
            val quiet = check.message.startsWith("已是最新") || check.message.startsWith("已拒绝回退")
            if (force || !quiet) {
                Toast.makeText(this, check.message, Toast.LENGTH_LONG).show()
            }
            return
        }
        if (!force && plan.version == lastPromptedVersion) return
        lastPromptedVersion = plan.version
        showUpdatePrompt(plan)
    }

    private fun showUpdatePrompt(plan: UpdateManager.Plan) {
        if (isFinishing || isDestroyed) return
        prompting = true
        val notes = if (plan.changelog.isBlank()) "" else "\n\n更新日志：\n" + plan.changelog
        AlertDialog.Builder(this)
            .setTitle("发现 Wiki 更新 ${plan.version}")
            .setMessage(
                "${plan.summary()}$notes\n\n" +
                    "确认后才开始下载；下载期间可随时取消，完成后自动切换并清理旧版本。"
            )
            .setPositiveButton("下载并更新") { _, _ ->
                prompting = false
                startDownload(plan)
            }
            .setNegativeButton("稍后") { _, _ ->
                prompting = false
                Toast.makeText(this, "已暂缓更新；可点击页面「检查更新」或长按页面再次检查", Toast.LENGTH_SHORT).show()
            }
            .setOnCancelListener {
                prompting = false
                Toast.makeText(this, "已暂缓更新；可点击页面「检查更新」或长按页面再次检查", Toast.LENGTH_SHORT).show()
            }
            .show()
    }

    private fun showApkUpdatePrompt(apk: UpdateManager.ApkUpdate) {
        if (isFinishing || isDestroyed) return
        prompting = true
        val details = StringBuilder()
        details.append("当前 App 版本 ${BuildConfig.APP_VERSION} 低于此 Wiki 内容要求的最低版本 ${apk.minAppVersion}。\n")
        details.append("请先安装新版 APK，安装完成后再检查 Wiki 内容更新。")
        details.append("\n\n最新 App 版本：${apk.version}")
        if (apk.apkBytes > 0L) {
            details.append("\n安装包大小：${UpdateManager.formatBytes(apk.apkBytes)}")
        }
        if (apk.apkSha256.isNotBlank()) {
            details.append("\nAPK SHA-256：\n${apk.apkSha256}")
        }
        if (apk.changelog.isNotBlank()) {
            details.append("\n\n更新日志：\n${apk.changelog}")
        }
        details.append("\n\n将使用系统浏览器打开 APK 下载链接；如无浏览器，请手动复制下载地址。")
        AlertDialog.Builder(this)
            .setTitle("需要更新 App")
            .setMessage(details.toString())
            .setPositiveButton("下载新版 APK") { _, _ ->
                prompting = false
                openExternal(Uri.parse(apk.apkUrl))
            }
            .setNegativeButton("稍后") { _, _ ->
                prompting = false
                Toast.makeText(this, "可点击页面「检查更新」或长按页面再次检查", Toast.LENGTH_SHORT).show()
            }
            .setOnCancelListener { prompting = false }
            .show()
    }

    private fun openExternal(uri: Uri) {
        val scheme = uri.scheme?.lowercase()
        if (scheme != "http" && scheme != "https") {
            Toast.makeText(this, "仅支持打开 http/https 链接", Toast.LENGTH_SHORT).show()
            return
        }
        try {
            val intent = Intent(Intent.ACTION_VIEW, uri)
            intent.addCategory(Intent.CATEGORY_BROWSABLE)
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "未找到可打开链接的浏览器", Toast.LENGTH_LONG).show()
        } catch (_: Exception) {
            Toast.makeText(this, "无法打开链接，请手动访问发布页", Toast.LENGTH_LONG).show()
        }
    }

    private fun startDownload(plan: UpdateManager.Plan) {
        if (isFinishing || isDestroyed || downloading) return
        downloading = true
        val progress = ProgressDialog(this)
        progress.setTitle("正在更新 Wiki")
        progress.setMessage("准备中…")
        progress.isIndeterminate = true
        progress.setProgressStyle(ProgressDialog.STYLE_HORIZONTAL)
        progress.max = 100
        progress.setCancelable(true)
        progress.setCanceledOnTouchOutside(false)
        progress.setButton(ProgressDialog.BUTTON_NEGATIVE, "取消") { _, _ ->
            if (!updateManager.isDownloading()) {
                progress.dismiss()
            } else {
                progress.setMessage("正在取消…")
                progress.getButton(ProgressDialog.BUTTON_NEGATIVE)?.isEnabled = false
                updateManager.cancelDownload()
            }
        }
        progress.setOnCancelListener {
            if (updateManager.isDownloading()) updateManager.cancelDownload()
        }
        progress.show()
        progressDialog = progress

        val started = updateManager.downloadAsync(
            plan,
            { percent, message ->
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    if (progressDialog !== progress || !progress.isShowing) return@runOnUiThread
                    if (percent < 0) {
                        progress.isIndeterminate = true
                        progress.setMessage(message)
                    } else {
                        progress.isIndeterminate = false
                        progress.progress = percent.coerceIn(0, 100)
                        progress.setMessage(message)
                    }
                }
            },
            { result ->
                runOnUiThread {
                    downloading = false
                    if (progressDialog === progress) progressDialog = null
                    try {
                        progress.dismiss()
                    } catch (_: Exception) {
                    }
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    Toast.makeText(this, result.message, Toast.LENGTH_LONG).show()
                    if (result.updated) {
                        webView.clearCache(true)
                        webView.clearHistory()
                        webView.loadUrl(START_URL)
                    }
                }
            }
        )
        if (!started) {
            downloading = false
            progressDialog = null
            try {
                progress.dismiss()
            } catch (_: Exception) {
            }
            Toast.makeText(this, "已有更新任务正在进行，请稍候", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        // Check metadata again when the user returns to the app. This never
        // downloads automatically; a prompt is shown if an update exists.
        checkForUpdates(force = false)
    }

    override fun onDestroy() {
        // Never leave an update thread holding a destroyed Activity/dialog.
        if (updateManager.isDownloading()) updateManager.cancelDownload()
        try {
            progressDialog?.dismiss()
        } catch (_: Exception) {
        }
        progressDialog = null
        try {
            webView.destroy()
        } catch (_: Exception) {
        }
        super.onDestroy()
    }

    companion object {
        const val START_URL = "https://appassets.androidplatform.net/wiki/index.html"
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val WIKI_PATH_PREFIX = "/wiki/"
        private const val AUTO_CHECK_MIN_INTERVAL_MS = 30_000L
        private const val MANUAL_CHECK_MIN_INTERVAL_MS = 5_000L
        private const val BRIDGE_MIN_INTERVAL_MS = 10_000L
    }
}
