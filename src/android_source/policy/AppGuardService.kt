package com.bramble.kidsafe.policy

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.provider.Settings

/**
 * Play-Policy Compliant Foreground App Guard (Standard Mode Fallback)
 * Uses UsageStatsManager + SYSTEM_ALERT_WINDOW instead of AccessibilityService,
 * keeping full Google Play Families Policy compliance.
 */
class AppGuardService(private val context: Context) {

    fun getForegroundPackageName(): String? {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val events = usm.queryEvents(now - 10_000L, now)
        val event = UsageEvents.Event()
        var latestPackage: String? = null

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED) {
                latestPackage = event.packageName
            }
        }
        return latestPackage
    }

    fun canShowGuardOverlay(): Boolean = Settings.canDrawOverlays(context)
}
