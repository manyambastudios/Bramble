/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 2 & 4: AccessibilityService Window/Package Guard & Immediate Home Kick-Out
 *
 * Implements PDF Section 3.4 & Section 4:
 * - Reacts immediately to foreground window/package changes (no polling lag).
 * - Blocks expired games, parent-locked apps, or unauthorized stock YouTube when curated routing applies.
 * - Executes performGlobalAction(GLOBAL_ACTION_HOME) and opens Bramble's Habit Shield screen.
 */

package com.bramble.kidsafe.policy

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import com.bramble.kidsafe.data.local.PolicyLocalCache
import com.bramble.kidsafe.ui.screens.HabitShieldActivity
import java.lang.ref.WeakReference

class BrambleAccessibilityGuardService : AccessibilityService() {

    private lateinit var cache: PolicyLocalCache

    companion object {
        private var activeInstance: WeakReference<BrambleAccessibilityGuardService>? = null

        private val YOUTUBE_PACKAGES = setOf(
            "com.google.android.youtube",
            "com.google.android.apps.youtube.kids"
        )

        fun requestHomeKickOut(): Boolean {
            val svc = activeInstance?.get() ?: return false
            return svc.performGlobalAction(GLOBAL_ACTION_HOME)
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        cache = PolicyLocalCache(applicationContext)
        activeInstance = WeakReference(this)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName || pkg == "com.android.systemui") return

        val policy = cache.loadPolicyBundle() ?: return

        // 1. Remote Parent Lock Check
        if (policy.appLocked) {
            performGlobalAction(GLOBAL_ACTION_HOME)
            HabitShieldActivity.launchShield(applicationContext, "parent_locked", pkg)
            return
        }

        // 2. Bypass Prevention for Stock YouTube when Curated YouTube Mode is active (Section 3.1)
        if (policy.filterYouTube && pkg in YOUTUBE_PACKAGES) {
            performGlobalAction(GLOBAL_ACTION_HOME)
            HabitShieldActivity.launchShield(applicationContext, "youtube_routed_to_bramble", pkg)
            return
        }

        // 3. Per-Game Budget / Blocked App Check (Section 3.4)
        val matchedBudget = policy.perGameBudgets.find { it.packageName == pkg }
        val expiredToday = cache.getExpiredPackagesToday().contains(pkg)
        if (matchedBudget != null && (matchedBudget.blocked || matchedBudget.dailyLimitMinutes <= 0 || expiredToday)) {
            performGlobalAction(GLOBAL_ACTION_HOME)
            DeviceOwnerController(applicationContext).suspendBlockedPackages(listOf(pkg), suspend = true)
            HabitShieldActivity.launchShield(applicationContext, "game_timer_expired", pkg)
        }
    }

    override fun onInterrupt() {
        // No transient state to tear down
    }

    override fun onDestroy() {
        activeInstance = null
        super.onDestroy()
    }
}
