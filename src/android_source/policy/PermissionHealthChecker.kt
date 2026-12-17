/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 1 Permission & Enforcement Setup Health Checker
 * Verifies every OS enforcement mechanism and provides intent launchers for missing capabilities.
 */

package com.bramble.kidsafe.policy

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.AlarmManager
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.VpnService
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import com.bramble.kidsafe.data.model.OsHealthReport
import org.json.JSONObject
import java.time.Instant

class PermissionHealthChecker(private val context: Context) {

    fun collectHealthReport(): OsHealthReport {
        return OsHealthReport(
            usageStatsGranted = isUsageStatsGranted(),
            exactAlarmGranted = canScheduleExactAlarms(),
            accessibilityEnabled = isAccessibilityServiceEnabled(),
            vpnActive = isVpnActive(),
            deviceAdminOrOwnerActive = isDeviceAdminOrOwnerActive(),
            batteryExemptionGranted = isIgnoringBatteryOptimizations(),
            lastHeartbeatIso = Instant.now().toString()
        )
    }

    fun collectHealthJson(): JSONObject {
        val report = collectHealthReport()
        return JSONObject().apply {
            put("usageStatsGranted", report.usageStatsGranted)
            put("exactAlarmGranted", report.exactAlarmGranted)
            put("accessibilityEnabled", report.accessibilityEnabled)
            put("vpnActive", report.vpnActive)
            put("deviceAdminOrOwnerActive", report.deviceAdminOrOwnerActive)
            put("batteryExemptionGranted", report.batteryExemptionGranted)
            put("lastHeartbeatAt", report.lastHeartbeatIso)
        }
    }

    fun isUsageStatsGranted(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun canScheduleExactAlarms(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return am.canScheduleExactAlarms()
    }

    fun isAccessibilityServiceEnabled(): Boolean {
        val am = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
        val expectedComponent = ComponentName(context, BrambleAccessibilityGuardService::class.java)
        val enabled = am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
        return enabled.any {
            val svc = it.resolveInfo?.serviceInfo ?: return@any false
            svc.packageName == expectedComponent.packageName && svc.name == expectedComponent.className
        }
    }

    fun isVpnActive(): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val active = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(active) ?: return false
        return caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
    }

    fun isDeviceAdminOrOwnerActive(): Boolean {
        val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val admin = ComponentName(context, BrambleDeviceAdminReceiver::class.java)
        return dpm.isDeviceOwnerApp(context.packageName) || dpm.isAdminActive(admin)
    }

    fun isIgnoringBatteryOptimizations(): Boolean {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    fun buildUsageAccessIntent(): Intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    fun buildExactAlarmIntent(): Intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
        }

    fun buildAccessibilitySettingsIntent(): Intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    fun buildBatteryExemptionIntent(): Intent =
        Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

    fun buildDeviceAdminIntent(): Intent {
        val admin = ComponentName(context, BrambleDeviceAdminReceiver::class.java)
        return Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
            putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, admin)
            putExtra(
                DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                "Allows Bramble Child to lock the screen at scheduled bedtime cutoffs and prevent unauthorized tampering."
            )
        }
    }

    fun prepareVpnIntent(): Intent? = VpnService.prepare(context)
}
