/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Kid-Safe Android Application (Android 16 / API 36, minSdk = 26)
 * Package: com.bramble.kidsafe.data.model
 * Spec: Technical Specification & Build Plan - Section 5
 */

package com.bramble.kidsafe.data.model

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import java.util.UUID

enum class DeviceMode {
    STANDARD,
    DEVICE_OWNER
}

enum class SyncStatus {
    PENDING,
    SYNCING,
    SYNCED,
    FAILED
}

enum class ActivityEventType {
    APP_USAGE,
    APP_BLOCKED,
    SEARCH_ATTEMPT,
    UNAUTHORIZED_INSTALL_TRIGGERED,
    REMOTE_LOCK_ENGAGED,
    KEYWORD_FILTER_TRIGGERED
}

@Entity(tableName = "families")
data class FamilyEntity(
    @PrimaryKey
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    @ColumnInfo(name = "created_at")
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "devices",
    foreignKeys = [
        ForeignKey(
            entity = FamilyEntity::class,
            parentColumns = ["id"],
            childColumns = ["family_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["family_id"]), Index(value = ["enrollment_token"], unique = true)]
)
data class DevicePolicyEntity(
    @PrimaryKey
    val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "family_id")
    val familyId: String,
    @ColumnInfo(name = "device_name")
    val deviceName: String,
    @ColumnInfo(name = "device_mode")
    val deviceMode: DeviceMode = DeviceMode.STANDARD,
    @ColumnInfo(name = "enrollment_token")
    val enrollmentToken: String,
    @ColumnInfo(name = "is_locked")
    val isLocked: Boolean = false,
    @ColumnInfo(name = "daily_limit_minutes")
    val dailyLimitMinutes: Int = 90,
    @ColumnInfo(name = "master_pin")
    val masterPin: String = "1234",
    @ColumnInfo(name = "pin_salt")
    val pinSalt: String,
    @ColumnInfo(name = "last_heartbeat")
    val lastHeartbeat: Long = System.currentTimeMillis(),
    @ColumnInfo(name = "created_at")
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "app_rules",
    foreignKeys = [
        ForeignKey(
            entity = DevicePolicyEntity::class,
            parentColumns = ["id"],
            childColumns = ["device_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["device_id"]),
        Index(value = ["device_id", "package_name"], unique = true)
    ]
)
data class AppRuleEntity(
    @PrimaryKey
    val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "device_id")
    val deviceId: String,
    @ColumnInfo(name = "package_name")
    val packageName: String,
    @ColumnInfo(name = "app_label")
    val appLabel: String,
    @ColumnInfo(name = "is_blocked")
    val isBlocked: Boolean = false,
    @ColumnInfo(name = "daily_limit_minutes")
    val dailyLimitMinutes: Int = 0,
    @ColumnInfo(name = "created_at")
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "approved_channels",
    foreignKeys = [
        ForeignKey(
            entity = FamilyEntity::class,
            parentColumns = ["id"],
            childColumns = ["family_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["family_id"]),
        Index(value = ["family_id", "youtube_channel_id"], unique = true)
    ]
)
data class ApprovedChannelEntity(
    @PrimaryKey
    val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "family_id")
    val familyId: String,
    @ColumnInfo(name = "youtube_channel_id")
    val youtubeChannelId: String,
    val title: String,
    @ColumnInfo(name = "thumbnail_url")
    val thumbnailUrl: String?,
    @ColumnInfo(name = "uploads_playlist_id")
    val uploadsPlaylistId: String,
    @ColumnInfo(name = "sync_status")
    val syncStatus: SyncStatus = SyncStatus.PENDING,
    @ColumnInfo(name = "created_at")
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "cached_videos",
    foreignKeys = [
        ForeignKey(
            entity = ApprovedChannelEntity::class,
            parentColumns = ["id"],
            childColumns = ["approved_channel_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["approved_channel_id"]),
        Index(value = ["approved_channel_id", "youtube_video_id"], unique = true),
        Index(value = ["title", "description"]) // SQLite FTS / indexed search
    ]
)
data class CachedVideoEntity(
    @PrimaryKey
    val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "approved_channel_id")
    val approvedChannelId: String,
    @ColumnInfo(name = "youtube_video_id")
    val youtubeVideoId: String,
    val title: String,
    val description: String?,
    @ColumnInfo(name = "thumbnail_url")
    val thumbnailUrl: String?,
    @ColumnInfo(name = "published_at")
    val publishedAt: Long,
    @ColumnInfo(name = "created_at")
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "blocked_keywords",
    foreignKeys = [
        ForeignKey(
            entity = FamilyEntity::class,
            parentColumns = ["id"],
            childColumns = ["family_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["family_id"]),
        Index(value = ["family_id", "keyword"], unique = true)
    ]
)
data class BlockedKeywordEntity(
    @PrimaryKey
    val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "family_id")
    val familyId: String,
    val keyword: String,
    @ColumnInfo(name = "created_at")
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "activity_logs",
    foreignKeys = [
        ForeignKey(
            entity = DevicePolicyEntity::class,
            parentColumns = ["id"],
            childColumns = ["device_id"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [
        Index(value = ["device_id"]),
        Index(value = ["device_id", "logged_at"])
    ]
)
data class ActivityLogEntity(
    @PrimaryKey
    val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "device_id")
    val deviceId: String,
    @ColumnInfo(name = "event_type")
    val eventType: ActivityEventType,
    val details: String = "{}", // JSON payload
    @ColumnInfo(name = "logged_at")
    val loggedAt: Long = System.currentTimeMillis()
)
