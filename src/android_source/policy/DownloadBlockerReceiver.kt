package com.bramble.kidsafe.policy

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.webkit.DownloadListener

/**
 * Multi-Layer Download & Installer Blocker
 * Layer 1 (Managed Device Owner): UserManager.DISALLOW_INSTALL_APPS + UNKNOWN_SOURCES blocks all installers.
 * Layer 2 (Browser WebView): Intercepts .apk / .xapk / .exe binary downloads before DownloadManager starts.
 * Layer 3 (PackageInstaller Session Callback & Broadcast): Observes newly added packages in Standard mode.
 */
object DownloadBlockerPolicy {

    private val BLOCKED_EXTENSIONS = listOf(".apk", ".xapk", ".apkm", ".apks", ".exe", ".msi")
    private val BLOCKED_MIME_TYPES = setOf(
        "application/vnd.android.package-archive",
        "application/x-msdownload",
        "application/octet-stream"
    )

    fun createWebViewDownloadBlocker(
        onBlockedDownload: (url: String, reason: String) -> Unit
    ): DownloadListener {
        return DownloadListener { url, _, contentDisposition, mimeType, _ ->
            val lowerUrl = url.lowercase()
            val lowerDisp = (contentDisposition ?: "").lowercase()
            val isInstaller = BLOCKED_EXTENSIONS.any {
                lowerUrl.contains(it) || lowerDisp.contains(it)
            } || BLOCKED_MIME_TYPES.contains(mimeType?.lowercase())

            if (isInstaller) {
                onBlockedDownload(url, "App installer downloads are paused by family settings.")
            }
        }
    }
}

class PackageInstallObserverReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_PACKAGE_ADDED) {
            val packageName = intent.data?.schemeSpecificPart ?: return
            // Log APP_OBSERVED event locally in Room and alert guardian / apply Always-Ask guard
        }
    }
}
