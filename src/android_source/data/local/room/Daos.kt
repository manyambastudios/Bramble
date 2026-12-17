/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Room SQLite Data Access Objects (DAOs)
 * Package: com.bramble.kidsafe.data.local.room
 */

package com.bramble.kidsafe.data.local.room

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import com.bramble.kidsafe.data.model.ActivityLogEntity
import com.bramble.kidsafe.data.model.AppRuleEntity
import com.bramble.kidsafe.data.model.ApprovedChannelEntity
import com.bramble.kidsafe.data.model.BlockedKeywordEntity
import com.bramble.kidsafe.data.model.CachedVideoEntity
import com.bramble.kidsafe.data.model.DevicePolicyEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface DevicePolicyDao {
    @Query("SELECT * FROM devices LIMIT 1")
    fun getDevicePolicy(): Flow<DevicePolicyEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOrUpdate(policy: DevicePolicyEntity)

    @Query("UPDATE devices SET is_locked = :isLocked WHERE id = :deviceId")
    suspend fun setLockState(deviceId: String, isLocked: Boolean)

    @Query("UPDATE devices SET last_heartbeat = :timestamp WHERE id = :deviceId")
    suspend fun updateHeartbeat(deviceId: String, timestamp: Long)
}

@Dao
interface AppRuleDao {
    @Query("SELECT * FROM app_rules WHERE device_id = :deviceId")
    fun getAppRules(deviceId: String): Flow<List<AppRuleEntity>>

    @Query("SELECT * FROM app_rules WHERE package_name = :packageName LIMIT 1")
    suspend fun getRuleForPackage(packageName: String): AppRuleEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertRule(rule: AppRuleEntity)

    @Query("UPDATE app_rules SET is_blocked = :isBlocked WHERE id = :ruleId")
    suspend fun setBlockedStatus(ruleId: String, isBlocked: Boolean)
}

@Dao
interface ApprovedChannelDao {
    @Query("SELECT * FROM approved_channels ORDER BY title ASC")
    fun getAllApprovedChannels(): Flow<List<ApprovedChannelEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertChannel(channel: ApprovedChannelEntity)

    @Query("DELETE FROM approved_channels WHERE id = :channelId")
    suspend fun deleteChannel(channelId: String)
}

@Dao
interface CachedVideoDao {
    @Query("SELECT * FROM cached_videos ORDER BY published_at DESC")
    fun getAllCachedVideos(): Flow<List<CachedVideoEntity>>

    @Query("SELECT * FROM cached_videos WHERE approved_channel_id = :channelId ORDER BY published_at DESC")
    fun getVideosForChannel(channelId: String): Flow<List<CachedVideoEntity>>

    /**
     * Zero-Quota Full-Text Search within Room SQLite (Cost: 0 API units)
     * Matches title or description against query terms
     */
    @Query("""
        SELECT * FROM cached_videos 
        WHERE (title LIKE '%' || :query || '%' OR description LIKE '%' || :query || '%')
        ORDER BY published_at DESC
    """)
    fun searchVideosLocally(query: String): Flow<List<CachedVideoEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertVideos(videos: List<CachedVideoEntity>)
}

@Dao
interface BlockedKeywordDao {
    @Query("SELECT * FROM blocked_keywords")
    fun getAllBlockedKeywords(): Flow<List<BlockedKeywordEntity>>

    @Query("SELECT keyword FROM blocked_keywords")
    suspend fun getKeywordStrings(): List<String>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertKeyword(keyword: BlockedKeywordEntity)

    @Query("DELETE FROM blocked_keywords WHERE id = :id")
    suspend fun deleteKeyword(id: String)
}

@Dao
interface ActivityLogDao {
    @Query("SELECT * FROM activity_logs WHERE device_id = :deviceId ORDER BY logged_at DESC LIMIT 100")
    fun getRecentLogs(deviceId: String): Flow<List<ActivityLogEntity>>

    @Insert
    suspend fun insertLog(log: ActivityLogEntity)
}
