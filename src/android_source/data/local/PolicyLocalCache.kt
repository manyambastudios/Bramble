/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 1 Offline Resilience: Local Signed PolicyBundle Cache & Pairing Storage
 */

package com.bramble.kidsafe.data.local

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.bramble.kidsafe.data.model.AgeBracket
import com.bramble.kidsafe.data.model.HabitCheckpoint
import com.bramble.kidsafe.data.model.PairedDevice
import com.bramble.kidsafe.data.model.PerGameBudget
import com.bramble.kidsafe.data.model.PolicyBundle
import com.bramble.kidsafe.data.model.ProvisioningTier
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class PolicyLocalCache(private val context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    companion object {
        private const val PREFS_NAME = "bramble_signed_policy_cache"
        private const val KEYSTORE_ALIAS = "BramblePolicyCacheAesKey"
        private const val KEY_POLICY_CIPHER = "policy_json_enc"
        private const val KEY_POLICY_IV = "policy_json_iv"
        private const val KEY_PAIRING_TOKEN = "pairing_token"
        private const val KEY_PAIR_CODE = "pair_code"
        private const val KEY_DEVICE_ID = "device_id"
        private const val KEY_TIER = "provisioning_tier"
        private const val KEY_ENROLLED_AT = "enrolled_at_ms"
        private const val KEY_SUSPENDED_BLOCKLIST = "expired_game_packages"
    }

    private fun getOrCreateAesKey(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = ks.getKey(KEYSTORE_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )
        generator.init(
            KeyGenParameterSpec.Builder(
                KEYSTORE_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return generator.generateKey()
    }

    fun savePairing(paired: PairedDevice) {
        prefs.edit()
            .putString(KEY_DEVICE_ID, paired.deviceId)
            .putString(KEY_PAIRING_TOKEN, paired.pairingToken)
            .putString(KEY_PAIR_CODE, paired.pairCode)
            .putString(KEY_TIER, paired.tier.wireValue)
            .putLong(KEY_ENROLLED_AT, paired.enrolledAtEpochMs)
            .apply()
    }

    fun loadPairing(): PairedDevice? {
        val token = prefs.getString(KEY_PAIRING_TOKEN, null) ?: return null
        val devId = prefs.getString(KEY_DEVICE_ID, null) ?: return null
        return PairedDevice(
            deviceId = devId,
            pairingToken = token,
            pairCode = prefs.getString(KEY_PAIR_CODE, "") ?: "",
            tier = ProvisioningTier.fromWire(prefs.getString(KEY_TIER, null)),
            enrolledAtEpochMs = prefs.getLong(KEY_ENROLLED_AT, 0L)
        )
    }

    fun savePolicyJson(rawJson: String) {
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateAesKey())
            val encrypted = cipher.doFinal(rawJson.toByteArray(Charsets.UTF_8))
            prefs.edit()
                .putString(KEY_POLICY_CIPHER, Base64.encodeToString(encrypted, Base64.NO_WRAP))
                .putString(KEY_POLICY_IV, Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                .apply()
        } catch (_: Exception) {
            // Fallback safe write if KeyStore unavailable on emulator snapshot
            prefs.edit().putString("policy_json_fallback", rawJson).apply()
        }
    }

    fun loadPolicyBundle(): PolicyBundle? {
        val raw = decryptPolicyJson() ?: return null
        return parsePolicyBundle(raw)
    }

    private fun decryptPolicyJson(): String? {
        val cipherB64 = prefs.getString(KEY_POLICY_CIPHER, null)
        val ivB64 = prefs.getString(KEY_POLICY_IV, null)
        if (!cipherB64.isNullOrBlank() && !ivB64.isNullOrBlank()) {
            return try {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                val spec = GCMParameterSpec(128, Base64.decode(ivB64, Base64.NO_WRAP))
                cipher.init(Cipher.DECRYPT_MODE, getOrCreateAesKey(), spec)
                val plain = cipher.doFinal(Base64.decode(cipherB64, Base64.NO_WRAP))
                String(plain, Charsets.UTF_8)
            } catch (_: Exception) {
                prefs.getString("policy_json_fallback", null)
            }
        }
        return prefs.getString("policy_json_fallback", null)
    }

    fun parsePolicyBundle(rawJson: String): PolicyBundle? {
        return try {
            val obj = JSONObject(rawJson)
            val policy = obj.optJSONObject("policy") ?: obj

            val gamesArr = policy.optJSONArray("perGameBudgets") ?: JSONArray()
            val games = buildList {
                for (i in 0 until gamesArr.length()) {
                    val g = gamesArr.getJSONObject(i)
                    add(
                        PerGameBudget(
                            packageName = g.optString("packageName"),
                            label = g.optString("label"),
                            categoryTag = g.optString("categoryTag", "game"),
                            dailyLimitMinutes = g.optInt("dailyLimitMinutes", 45),
                            blocked = g.optBoolean("blocked", false)
                        )
                    )
                }
            }

            val habitsArr = policy.optJSONArray("habitCheckpoints") ?: JSONArray()
            val habits = buildList {
                for (i in 0 until habitsArr.length()) {
                    val h = habitsArr.getJSONObject(i)
                    add(
                        HabitCheckpoint(
                            id = h.optString("id"),
                            title = h.optString("title"),
                            bonusMinutes = h.optInt("bonusMinutes", 15),
                            completedToday = h.optBoolean("completedToday", false),
                            approvedToday = h.optBoolean("approvedToday", false)
                        )
                    )
                }
            }

            PolicyBundle(
                deviceId = policy.optString("deviceId"),
                nickname = policy.optString("nickname", "Child Phone"),
                ageBracket = AgeBracket.fromWire(policy.optString("ageBracket")),
                provisioningTier = ProvisioningTier.fromWire(policy.optString("provisioningTier")),
                policyVersion = policy.optLong("policyVersion", 1L),
                signature = policy.optString("signature", ""),
                appLocked = policy.optBoolean("appLocked", false),
                dailyLimitMinutes = policy.optInt("dailyLimitMinutes", 120),
                effectiveDailyLimitMinutes = policy.optInt("effectiveDailyLimitMinutes", 120),
                stepDownMinutesPerDay = policy.optInt("stepDownMinutesPerDay", 0),
                earnedBonusMinutesToday = policy.optInt("earnedBonusMinutesToday", 0),
                bedtimeStart = policy.optString("bedtimeStart", "9:00 PM"),
                quietHoursEnd = policy.optString("quietHoursEnd", "7:00 AM"),
                filterYouTube = policy.optBoolean("filterYouTube", true),
                allowedChannels = jsonStringList(policy.optJSONArray("allowedChannels")),
                blockedKeywords = jsonStringList(policy.optJSONArray("blockedKeywords")),
                blockedDomains = jsonStringList(policy.optJSONArray("blockedDomains")),
                perGameBudgets = games,
                habitCheckpoints = habits,
                syncedAtEpochMs = System.currentTimeMillis()
            )
        } catch (_: Exception) {
            null
        }
    }

    fun markPackageExpiredToday(packageName: String) {
        val current = getExpiredPackagesToday().toMutableSet()
        current.add(packageName)
        prefs.edit().putStringSet(KEY_SUSPENDED_BLOCKLIST, current).apply()
    }

    fun clearExpiredPackages() {
        prefs.edit().remove(KEY_SUSPENDED_BLOCKLIST).apply()
    }

    fun getExpiredPackagesToday(): Set<String> {
        return prefs.getStringSet(KEY_SUSPENDED_BLOCKLIST, emptySet()) ?: emptySet()
    }

    private fun jsonStringList(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        return buildList {
            for (i in 0 until arr.length()) {
                val s = arr.optString(i)
                if (s.isNotBlank()) add(s)
            }
        }
    }
}
