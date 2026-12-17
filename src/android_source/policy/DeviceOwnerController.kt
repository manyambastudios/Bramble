package com.bramble.kidsafe.policy

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.UserManager

/**
 * Bramble Device Owner & Admin Controller (Android Enterprise / DPC)
 * Supports both Standard Mode (DevicePolicyManager.lockNow() when Admin is enabled)
 * and Device Owner Mode (silent package suspension, sideload locks, Always-On VPN lockdown).
 */
class DeviceOwnerController(
    private val context: Context,
    private val adminComponent: ComponentName = ComponentName(context, BrambleDeviceAdminReceiver::class.java)
) {
    private val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

    fun isDeviceOwnerActive(): Boolean = dpm.isDeviceOwnerApp(context.packageName)

    fun isDeviceAdminActive(): Boolean = dpm.isAdminActive(adminComponent)

    fun lockScreenNow(): Boolean {
        if (!isDeviceOwnerActive() && !isDeviceAdminActive()) return false
        return try {
            dpm.lockNow()
            true
        } catch (_: SecurityException) {
            false
        }
    }

    fun enforceCoreInstallAndNetworkLocks(
        blockPlayStoreAndInstalls: Boolean = true,
        blockUnknownApkSideload: Boolean = true,
        lockAlwaysOnVpn: Boolean = true
    ): Boolean {
        if (!isDeviceOwnerActive()) return false

        if (blockPlayStoreAndInstalls) {
            dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_INSTALL_APPS)
        } else {
            dpm.clearUserRestriction(adminComponent, UserManager.DISALLOW_INSTALL_APPS)
        }

        if (blockUnknownApkSideload) {
            dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                dpm.addUserRestriction(
                    adminComponent,
                    UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES_GLOBALLY
                )
            }
        }

        dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_CONFIG_VPN)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_CONFIG_PRIVATE_DNS)
        }

        if (lockAlwaysOnVpn && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            dpm.setAlwaysOnVpnPackage(adminComponent, context.packageName, true)
        }

        return true
    }

    fun suspendBlockedPackages(
        blockedPackages: List<String>,
        suspend: Boolean = true
    ): Array<String> {
        val pkgArray = blockedPackages.toTypedArray()
        if (!isDeviceOwnerActive() || Build.VERSION.SDK_INT < Build.VERSION_CODES.N) {
            return pkgArray
        }
        return dpm.setPackagesSuspended(adminComponent, pkgArray, suspend)
    }
}
