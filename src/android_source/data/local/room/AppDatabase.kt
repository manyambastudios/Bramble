/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Room SQLite Database Class
 * Package: com.bramble.kidsafe.data.local.room
 */

package com.bramble.kidsafe.data.local.room

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.bramble.kidsafe.data.model.ActivityLogEntity
import com.bramble.kidsafe.data.model.AppRuleEntity
import com.bramble.kidsafe.data.model.ApprovedChannelEntity
import com.bramble.kidsafe.data.model.BlockedKeywordEntity
import com.bramble.kidsafe.data.model.CachedVideoEntity
import com.bramble.kidsafe.data.model.DevicePolicyEntity
import com.bramble.kidsafe.data.model.FamilyEntity

@Database(
    entities = [
        FamilyEntity::class,
        DevicePolicyEntity::class,
        AppRuleEntity::class,
        ApprovedChannelEntity::class,
        CachedVideoEntity::class,
        BlockedKeywordEntity::class,
        ActivityLogEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class BrambleDatabase : RoomDatabase() {
    abstract fun devicePolicyDao(): DevicePolicyDao
    abstract fun appRuleDao(): AppRuleDao
    abstract fun approvedChannelDao(): ApprovedChannelDao
    abstract fun cachedVideoDao(): CachedVideoDao
    abstract fun blockedKeywordDao(): BlockedKeywordDao
    abstract fun activityLogDao(): ActivityLogDao

    companion object {
        @Volatile
        private var INSTANCE: BrambleDatabase? = null

        fun getDatabase(context: Context): BrambleDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    BrambleDatabase::class.java,
                    "bramble_safe_cache.db"
                )
                .fallbackToDestructiveMigration()
                .build()
                INSTANCE = instance
                instance
            }
        }
    }
}
