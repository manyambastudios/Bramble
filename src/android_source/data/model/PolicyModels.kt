/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Child Native Execution Specification — Phase 1 Domain & Policy Schema
 * Package: com.bramble.kidsafe.data.model
 */

package com.bramble.kidsafe.data.model

enum class ProvisioningTier(val wireValue: String) {
    STANDARD("standard"),
    DEVICE_OWNER("device_owner");

    companion object {
        fun fromWire(value: String?): ProvisioningTier =
            if (value == "device_owner") DEVICE_OWNER else STANDARD
    }
}

enum class AgeBracket(val wireValue: String) {
    UNDER_10("under_10"),
    TEN_TO_TWELVE("10_to_12"),
    THIRTEEN_TO_FIFTEEN("13_to_15"),
    SIXTEEN_TO_SEVENTEEN("16_to_17");

    companion object {
        fun fromWire(value: String?): AgeBracket = entries.find { it.wireValue == value } ?: TEN_TO_TWELVE
    }
}

data class ParentAccount(
    val uid: String,
    val displayName: String
)

data class ChildProfile(
    val deviceId: String,
    val nickname: String,
    val ageBracket: AgeBracket,
    val provisioningTier: ProvisioningTier,
    val habitTemplate: String
)

data class PairedDevice(
    val deviceId: String,
    val pairingToken: String,
    val pairCode: String,
    val tier: ProvisioningTier,
    val enrolledAtEpochMs: Long
)

data class PerGameBudget(
    val packageName: String,
    val label: String,
    val categoryTag: String, // "game", "high_distraction", "app"
    val dailyLimitMinutes: Int,
    val blocked: Boolean
) {
    val dailyAllowanceMillis: Long
        get() = dailyLimitMinutes.coerceAtLeast(0) * 60_000L
}

data class HabitCheckpoint(
    val id: String,
    val title: String,
    val bonusMinutes: Int,
    val completedToday: Boolean,
    val approvedToday: Boolean
)

data class PolicyBundle(
    val deviceId: String,
    val nickname: String,
    val ageBracket: AgeBracket,
    val provisioningTier: ProvisioningTier,
    val policyVersion: Long,
    val signature: String,
    val appLocked: Boolean,
    val dailyLimitMinutes: Int,
    val effectiveDailyLimitMinutes: Int,
    val stepDownMinutesPerDay: Int,
    val earnedBonusMinutesToday: Int,
    val bedtimeStart: String,
    val quietHoursEnd: String,
    val filterYouTube: Boolean,
    val allowedChannels: List<String>,
    val blockedKeywords: List<String>,
    val blockedDomains: List<String>,
    val perGameBudgets: List<PerGameBudget>,
    val habitCheckpoints: List<HabitCheckpoint>,
    val syncedAtEpochMs: Long
)

data class OsHealthReport(
    val usageStatsGranted: Boolean,
    val exactAlarmGranted: Boolean,
    val accessibilityEnabled: Boolean,
    val vpnActive: Boolean,
    val deviceAdminOrOwnerActive: Boolean,
    val batteryExemptionGranted: Boolean,
    val lastHeartbeatIso: String
)

data class AppUsageEntry(
    val packageName: String,
    val label: String,
    val categoryTag: String,
    val minutesUsed: Int,
    val blockedAttempts: Int
)

data class UsageEventSummary(
    val dateKey: String,
    val totalActiveMinutes: Int,
    val blockedAttemptsCount: Int,
    val habitBonusEarnedMinutes: Int,
    val appUsages: List<AppUsageEntry>
)
