package com.bramble.kidsafe.policy

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import com.bramble.kidsafe.data.local.PolicyLocalCache
import com.bramble.kidsafe.network.BrambleVpnFilterService

/**
 * Ensures background screen-time tracking, exact AlarmManager bedtime/game cutoffs,
 * WorkManager heartbeats, and DNS filtering resume automatically after device reboot.
 */
class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            val monitorIntent = Intent(context, UsageMonitorService::class.java)
            val vpnIntent = Intent(context, BrambleVpnFilterService::class.java)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(monitorIntent)
                context.startForegroundService(vpnIntent)
            } else {
                context.startService(monitorIntent)
                context.startService(vpnIntent)
            }

            // Reschedule all AlarmManager exact cutoffs from cached signed PolicyBundle
            PolicyLocalCache(context).loadPolicyBundle()?.let { cachedPolicy ->
                ExactCutoffScheduler(context).rescheduleAllFromPolicy(cachedPolicy)
            }

            BackgroundTelemetrySyncWorker.schedulePeriodicSync(context)
        }
    }
}
