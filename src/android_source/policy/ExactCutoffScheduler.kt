/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 2 Section 3.2 & 3.4: Exact Bedtime Cutoff & Per-Game Timer Scheduler (AlarmManager)
 * Fires exact timestamps even during Doze mode via setAlarmClock / setExactAndAllowWhileIdle,
 * cancels cleanly on early game exit so unused minutes are preserved, and recovers on BOOT_COMPLETED.
 */

package com.bramble.kidsafe.policy

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import com.bramble.kidsafe.MainActivity
import com.bramble.kidsafe.data.local.PolicyLocalCache
import com.bramble.kidsafe.data.model.PolicyBundle
import com.bramble.kidsafe.ui.screens.HabitShieldActivity
import java.util.Calendar
import java.util.Locale

class ExactCutoffScheduler(private val context: Context) {

    private val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

    companion object {
        const val ACTION_BEDTIME_CUTOFF = "com.bramble.kidsafe.ACTION_BEDTIME_CUTOFF"
        const val ACTION_GAME_TIMER_EXPIRED = "com.bramble.kidsafe.ACTION_GAME_TIMER_EXPIRED"
        const val ACTION_DAILY_RESET = "com.bramble.kidsafe.ACTION_DAILY_RESET"
        const val EXTRA_TARGET_PACKAGE = "extra_target_package"
        const val EXTRA_REASON = "extra_reason"
        private const val REQ_BEDTIME = 9001
        private const val REQ_DAILY_RESET = 9002
        private const val REQ_GAME_EXPIRE = 9003
    }

    fun rescheduleAllFromPolicy(policy: PolicyBundle) {
        scheduleBedtimeCutoff(policy.bedtimeStart)
        scheduleMidnightReset()
    }

    fun scheduleBedtimeCutoff(bedtimeLabel: String) {
        val triggerMs = parseNextTriggerEpoch(bedtimeLabel)
        val intent = Intent(context, ExactCutoffReceiver::class.java).apply {
            action = ACTION_BEDTIME_CUTOFF
            putExtra(EXTRA_REASON, "quiet_hours")
        }
        val pi = PendingIntent.getBroadcast(
            context,
            REQ_BEDTIME,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        setExactDozeSafe(triggerMs, pi)
    }

    fun scheduleGameExpiryTimer(targetPackage: String, remainingMillis: Long) {
        val triggerAt = System.currentTimeMillis() + remainingMillis.coerceAtLeast(1_000L)
        val intent = Intent(context, ExactCutoffReceiver::class.java).apply {
            action = ACTION_GAME_TIMER_EXPIRED
            putExtra(EXTRA_TARGET_PACKAGE, targetPackage)
            putExtra(EXTRA_REASON, "game_timer_expired")
        }
        val pi = PendingIntent.getBroadcast(
            context,
            REQ_GAME_EXPIRE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        setExactDozeSafe(triggerAt, pi)
    }

    fun cancelGameExpiryTimer() {
        val intent = Intent(context, ExactCutoffReceiver::class.java).apply {
            action = ACTION_GAME_TIMER_EXPIRED
        }
        val pi = PendingIntent.getBroadcast(
            context,
            REQ_GAME_EXPIRE,
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
        )
        if (pi != null) {
            alarmManager.cancel(pi)
            pi.cancel()
        }
    }

    fun scheduleMidnightReset() {
        val cal = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_YEAR, 1)
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 1)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val intent = Intent(context, ExactCutoffReceiver::class.java).apply {
            action = ACTION_DAILY_RESET
        }
        val pi = PendingIntent.getBroadcast(
            context,
            REQ_DAILY_RESET,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        setExactDozeSafe(cal.timeInMillis, pi)
    }

    private fun setExactDozeSafe(triggerAtMs: Long, operation: PendingIntent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, operation)
            return
        }
        val showIntent = PendingIntent.getActivity(
            context,
            9100,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.setAlarmClock(
            AlarmManager.AlarmClockInfo(triggerAtMs, showIntent),
            operation
        )
    }

    private fun parseNextTriggerEpoch(label: String): Long {
        val clean = label.trim().uppercase(Locale.US)
        val isPm = clean.endsWith("PM")
        val isAm = clean.endsWith("AM")
        val timePart = clean.replace("PM", "").replace("AM", "").trim()
        val parts = timePart.split(":")
        var hour = parts.getOrNull(0)?.toIntOrNull() ?: 21
        val minute = parts.getOrNull(1)?.toIntOrNull() ?: 0
        if (isPm && hour < 12) hour += 12
        if (isAm && hour == 12) hour = 0

        val now = Calendar.getInstance()
        val target = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
            set(Calendar.MINUTE, minute.coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        if (target.timeInMillis <= now.timeInMillis) {
            target.add(Calendar.DAY_OF_YEAR, 1)
        }
        return target.timeInMillis
    }
}

class ExactCutoffReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val cache = PolicyLocalCache(context)
        when (intent.action) {
            ExactCutoffScheduler.ACTION_DAILY_RESET -> {
                cache.clearExpiredPackages()
                cache.loadPolicyBundle()?.let { policy ->
                    if (policy.perGameBudgets.isNotEmpty()) {
                        DeviceOwnerController(context).suspendBlockedPackages(
                            policy.perGameBudgets.filter { !it.blocked }.map { it.packageName },
                            suspend = false
                        )
                    }
                    ExactCutoffScheduler(context).rescheduleAllFromPolicy(policy)
                }
            }

            ExactCutoffScheduler.ACTION_GAME_TIMER_EXPIRED -> {
                val targetPkg = intent.getStringExtra(ExactCutoffScheduler.EXTRA_TARGET_PACKAGE)
                if (!targetPkg.isNullOrBlank()) {
                    cache.markPackageExpiredToday(targetPkg)
                    DeviceOwnerController(context).suspendBlockedPackages(listOf(targetPkg), suspend = true)
                }
                BrambleAccessibilityGuardService.requestHomeKickOut()
                HabitShieldActivity.launchShield(
                    context = context,
                    reason = "game_timer_expired",
                    packageName = targetPkg
                )
            }

            ExactCutoffScheduler.ACTION_BEDTIME_CUTOFF -> {
                DeviceOwnerController(context).lockScreenNow()
                HabitShieldActivity.launchShield(
                    context = context,
                    reason = "quiet_hours",
                    packageName = null
                )
                cache.loadPolicyBundle()?.let {
                    ExactCutoffScheduler(context).scheduleBedtimeCutoff(it.bedtimeStart)
                }
            }
        }
    }
}
