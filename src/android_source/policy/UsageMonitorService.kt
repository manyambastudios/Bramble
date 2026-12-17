/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 2 Section 3.2 & 3.4: Foreground App/Game Event Tracker (UsageStatsManager.queryEvents)
 *
 * Implements exact PDF requirements:
 * - Queries UsageStatsManager.queryEvents() (ACTIVITY_RESUMED / ACTIVITY_PAUSED / KEYGUARD_SHOWN)
 *   so locked screen idle time is never miscounted as active screen time.
 * - Computes remainingMillis = dailyAllowanceMillis - usedTodayMillis per game.
 * - Schedules ExactCutoffScheduler timer when entering a game and cancels it immediately upon exit
 *   so unused game minutes are preserved.
 */

package com.bramble.kidsafe.policy

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.bramble.kidsafe.data.local.PolicyLocalCache
import com.bramble.kidsafe.data.model.AppUsageEntry
import com.bramble.kidsafe.data.model.PolicyBundle
import com.bramble.kidsafe.ui.screens.HabitShieldActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.util.Calendar

class UsageMonitorService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var cache: PolicyLocalCache
    private lateinit var scheduler: ExactCutoffScheduler
    private lateinit var deviceOwner: DeviceOwnerController

    private var activeTrackedGamePkg: String? = null

    companion object {
        const val CHANNEL_ID = "bramble_usage_monitor"
    }

    override fun onCreate() {
        super.onCreate()
        cache = PolicyLocalCache(applicationContext)
        scheduler = ExactCutoffScheduler(applicationContext)
        deviceOwner = DeviceOwnerController(applicationContext)
        startQuietForegroundService()
        scope.launch { monitorLoop() }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        cache.loadPolicyBundle()?.let { scheduler.rescheduleAllFromPolicy(it) }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startQuietForegroundService() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_ID,
                    "Bramble Screen-Time Sync",
                    NotificationManager.IMPORTANCE_MIN
                )
            )
        }
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Bramble Child")
            .setContentText("Screen-time limits & habit guard active")
            .setSmallIcon(android.R.drawable.ic_menu_recent_history)
            .setOngoing(true)
            .setSilent(true)
            .build()
        startForeground(102, notification)
    }

    private suspend fun monitorLoop() {
        while (scope.isActive) {
            val policy = cache.loadPolicyBundle()
            val foregroundPkg = queryLatestForegroundPackage()

            if (policy != null) {
                reconcileGameSession(policy, foregroundPkg)
                checkGlobalDailyBudget(policy, foregroundPkg)
            }

            delay(4_000L)
        }
    }

    private fun reconcileGameSession(policy: PolicyBundle, foregroundPkg: String?) {
        val currentGameBudget = policy.perGameBudgets.find { it.packageName == foregroundPkg }

        if (currentGameBudget == null) {
            // Child exited the tracked game early -> cancel pending alarm so unused minutes remain!
            if (activeTrackedGamePkg != null) {
                scheduler.cancelGameExpiryTimer()
                activeTrackedGamePkg = null
            }
            return
        }

        val usedTodayMs = computeTodayActiveMillisForPackage(currentGameBudget.packageName)
        val remainingMillis = (currentGameBudget.dailyAllowanceMillis - usedTodayMs).coerceAtLeast(0L)

        if (currentGameBudget.blocked || remainingMillis <= 0L) {
            scheduler.cancelGameExpiryTimer()
            activeTrackedGamePkg = null
            cache.markPackageExpiredToday(currentGameBudget.packageName)
            deviceOwner.suspendBlockedPackages(listOf(currentGameBudget.packageName), suspend = true)
            BrambleAccessibilityGuardService.requestHomeKickOut()
            HabitShieldActivity.launchShield(
                context = applicationContext,
                reason = "game_timer_expired",
                packageName = currentGameBudget.packageName
            )
            return
        }

        if (activeTrackedGamePkg != currentGameBudget.packageName) {
            activeTrackedGamePkg = currentGameBudget.packageName
            scheduler.scheduleGameExpiryTimer(currentGameBudget.packageName, remainingMillis)
        }
    }

    private fun checkGlobalDailyBudget(policy: PolicyBundle, foregroundPkg: String?) {
        if (foregroundPkg == null || foregroundPkg == packageName) return
        if (policy.appLocked) {
            HabitShieldActivity.launchShield(applicationContext, "parent_locked", null)
            return
        }
        val totalUsedMinutes = computeTotalActiveMinutesToday()
        if (totalUsedMinutes >= policy.effectiveDailyLimitMinutes) {
            deviceOwner.lockScreenNow()
            HabitShieldActivity.launchShield(applicationContext, "daily_budget_exhausted", null)
        }
    }

    private fun startOfLocalDayMillis(): Long {
        return Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis
    }

    fun queryLatestForegroundPackage(): String? {
        val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return null
        val now = System.currentTimeMillis()
        val events = usm.queryEvents(now - 30_000L, now)
        val event = UsageEvents.Event()
        var latestPkg: String? = null
        var pausedOnLock = false

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            when (event.eventType) {
                UsageEvents.Event.KEYGUARD_SHOWN -> pausedOnLock = true
                UsageEvents.Event.KEYGUARD_HIDDEN -> pausedOnLock = false
                UsageEvents.Event.ACTIVITY_RESUMED -> {
                    latestPkg = event.packageName
                    pausedOnLock = false
                }
            }
        }
        return if (pausedOnLock) null else latestPkg
    }

    /**
     * Queries exact ACTIVITY_RESUMED -> ACTIVITY_PAUSED / KEYGUARD_SHOWN durations so idle screen-off
     * or lock-screen time is never counted against the child's game or daily budget.
     */
    fun computeTodayActiveMillisForPackage(targetPkg: String): Long {
        val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return 0L
        val now = System.currentTimeMillis()
        val events = usm.queryEvents(startOfLocalDayMillis(), now)
        val event = UsageEvents.Event()

        var activeStart = -1L
        var totalMs = 0L

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == UsageEvents.Event.KEYGUARD_SHOWN && activeStart > 0L) {
                totalMs += (event.timeStamp - activeStart).coerceAtLeast(0L)
                activeStart = -1L
                continue
            }
            if (event.packageName != targetPkg) continue
            if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED) {
                if (activeStart < 0L) activeStart = event.timeStamp
            } else if (
                (event.eventType == UsageEvents.Event.ACTIVITY_PAUSED ||
                    event.eventType == UsageEvents.Event.ACTIVITY_STOPPED) && activeStart > 0L
            ) {
                totalMs += (event.timeStamp - activeStart).coerceAtLeast(0L)
                activeStart = -1L
            }
        }

        if (activeStart > 0L) {
            totalMs += (now - activeStart).coerceAtLeast(0L)
        }
        return totalMs
    }

    fun computeTotalActiveMinutesToday(): Int {
        val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return 0
        val now = System.currentTimeMillis()
        val events = usm.queryEvents(startOfLocalDayMillis(), now)
        val event = UsageEvents.Event()

        val activeStarts = HashMap<String, Long>()
        var totalMs = 0L

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            when (event.eventType) {
                UsageEvents.Event.KEYGUARD_SHOWN -> {
                    activeStarts.forEach { (_, start) ->
                        totalMs += (event.timeStamp - start).coerceAtLeast(0L)
                    }
                    activeStarts.clear()
                }
                UsageEvents.Event.ACTIVITY_RESUMED -> {
                    if (event.packageName != packageName) {
                        activeStarts[event.packageName] = event.timeStamp
                    }
                }
                UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED -> {
                    val start = activeStarts.remove(event.packageName)
                    if (start != null) {
                        totalMs += (event.timeStamp - start).coerceAtLeast(0L)
                    }
                }
            }
        }
        return (totalMs / 60_000L).toInt()
    }

    fun collectAppUsageBreakdown(policy: PolicyBundle): Pair<Int, List<AppUsageEntry>> {
        val entries = policy.perGameBudgets.map { budget ->
            val usedMins = (computeTodayActiveMillisForPackage(budget.packageName) / 60_000L).toInt()
            AppUsageEntry(
                packageName = budget.packageName,
                label = budget.label,
                categoryTag = budget.categoryTag,
                minutesUsed = usedMins,
                blockedAttempts = if (cache.getExpiredPackagesToday().contains(budget.packageName)) 1 else 0
            )
        }
        val total = maxOf(computeTotalActiveMinutesToday(), entries.sumOf { it.minutesUsed })
        return Pair(total, entries)
    }

    fun todayDateKey(): String = LocalDate.now().toString()
}
