package com.bramble.kidsafe.policy

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.bramble.kidsafe.data.local.PolicyLocalCache
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.concurrent.TimeUnit

/**
 * Phase 1 & 4 Background Telemetry, Health Check & Policy Sync Worker
 * Runs at Android's 15-minute minimum periodic cadence to pull signed PolicyBundle updates
 * and push OS Mechanism Health + UsageEventSummary + discovered games back to Parent.
 */
class BackgroundTelemetrySyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        return try {
            val enrollment = PairingEnrollmentManager(applicationContext)
            val policy = enrollment.fetchLatestPolicySnapshot() ?: PolicyLocalCache(applicationContext).loadPolicyBundle()
            val healthJson = PermissionHealthChecker(applicationContext).collectHealthJson()
            val discoveredGames = InstalledGamesScanner(applicationContext).scanAsJsonArray(limit = 40)

            val appUsageArr = JSONArray()
            var totalActiveMinutes = 0
            if (policy != null) {
                val now = System.currentTimeMillis()
                val usm = applicationContext.getSystemService(Context.USAGE_STATS_SERVICE)
                    as? android.app.usage.UsageStatsManager
                if (usm != null) {
                    val startOfDay = now - 86_400_000L
                    val stats = usm.queryUsageStats(
                        android.app.usage.UsageStatsManager.INTERVAL_DAILY,
                        startOfDay,
                        now
                    ) ?: emptyList()
                    val byPkg = stats.associateBy { it.packageName }
                    for (budget in policy.perGameBudgets) {
                        val fgMs = byPkg[budget.packageName]?.totalTimeInForeground ?: 0L
                        val mins = (fgMs / 60_000L).toInt()
                        appUsageArr.put(
                            JSONObject().apply {
                                put("packageName", budget.packageName)
                                put("label", budget.label)
                                put("categoryTag", budget.categoryTag)
                                put("minutesUsed", mins)
                                put("blockedAttempts", 0)
                            }
                        )
                    }
                    totalActiveMinutes = stats
                        .filter { it.packageName != applicationContext.packageName }
                        .sumOf { (it.totalTimeInForeground / 60_000L).toInt() }
                        .coerceAtMost(1440)
                }
            }

            val payload = JSONObject().apply {
                put("osHealth", healthJson)
                put("discoveredApps", discoveredGames)
                put(
                    "usageSummary",
                    JSONObject().apply {
                        put("dateKey", LocalDate.now().toString())
                        put("totalActiveMinutes", totalActiveMinutes)
                        put("blockedAttemptsCount", PolicyLocalCache(applicationContext).getExpiredPackagesToday().size)
                        put("appUsages", appUsageArr)
                    }
                )
            }

            enrollment.pushHeartbeat(payload)
            Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }

    companion object {
        private const val WORK_NAME = "bramble_background_telemetry_sync"

        fun schedulePeriodicSync(context: Context) {
            val request = PeriodicWorkRequestBuilder<BackgroundTelemetrySyncWorker>(
                15, TimeUnit.MINUTES
            ).build()

            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
        }
    }
}
