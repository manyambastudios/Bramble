/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 1 Pairing Flow: QR Payload Parser & 6-Char Pairing Enrollment Client
 */

package com.bramble.kidsafe.policy

import android.content.Context
import android.net.Uri
import com.bramble.kidsafe.data.local.PolicyLocalCache
import com.bramble.kidsafe.data.model.PairedDevice
import com.bramble.kidsafe.data.model.PolicyBundle
import com.bramble.kidsafe.data.model.ProvisioningTier
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

class PairingEnrollmentManager(
    private val context: Context,
    private val baseUrl: String = DEFAULT_BASE_URL
) {
    private val cache = PolicyLocalCache(context)

    companion object {
        const val DEFAULT_BASE_URL =
            "https://ais-pre-jnxy3ehp6ckfzu2yqoyznb-715256137836.europe-west3.run.app"
    }

    /**
     * Parses bramble://pair?code=BR7X9K&token=pair_xxx&tier=standard deep-link URIs from QR codes
     * or falls back cleanly to a raw 6-character pair code.
     */
    fun extractCodeOrToken(rawInput: String): Pair<String?, String?> {
        val trimmed = rawInput.trim()
        if (trimmed.startsWith("bramble://", ignoreCase = true)) {
            val uri = Uri.parse(trimmed)
            val token = uri.getQueryParameter("token")
            val code = uri.getQueryParameter("code")
            return Pair(code, token)
        }
        return if (trimmed.startsWith("pair_")) Pair(null, trimmed) else Pair(trimmed.uppercase(), null)
    }

    suspend fun enrollFromInput(rawInput: String): Result<PolicyBundle> = withContext(Dispatchers.IO) {
        val (code, token) = extractCodeOrToken(rawInput)
        val endpoint = when {
            !token.isNullOrBlank() ->
                "$baseUrl/api/device/policy?token=${Uri.encode(token)}"
            !code.isNullOrBlank() ->
                "$baseUrl/api/device/pair?code=${Uri.encode(code)}"
            else -> return@withContext Result.failure(IllegalArgumentException("Empty pairing input"))
        }

        return@withContext try {
            val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8_000
                readTimeout = 8_000
            }
            val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            if (conn.responseCode !in 200..299) {
                return@withContext Result.failure(IllegalStateException("Pair failed (${conn.responseCode})"))
            }

            val json = JSONObject(body)
            val resolvedToken = token ?: json.optString("pairingToken")
            val bundle = cache.parsePolicyBundle(body)
                ?: return@withContext Result.failure(IllegalStateException("Invalid PolicyBundle payload"))

            cache.savePairing(
                PairedDevice(
                    deviceId = bundle.deviceId,
                    pairingToken = resolvedToken,
                    pairCode = code ?: "",
                    tier = bundle.provisioningTier,
                    enrolledAtEpochMs = System.currentTimeMillis()
                )
            )
            cache.savePolicyJson(body)

            // Immediately schedule exact cutoffs & periodic heartbeats
            ExactCutoffScheduler(context).rescheduleAllFromPolicy(bundle)
            BackgroundTelemetrySyncWorker.schedulePeriodicSync(context)

            Result.success(bundle)
        } catch (ex: Exception) {
            Result.failure(ex)
        }
    }

    suspend fun fetchLatestPolicySnapshot(): PolicyBundle? = withContext(Dispatchers.IO) {
        val paired = cache.loadPairing() ?: return@withContext cache.loadPolicyBundle()
        return@withContext try {
            val url = URL("$baseUrl/api/device/policy?token=${Uri.encode(paired.pairingToken)}")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8_000
                readTimeout = 8_000
            }
            if (conn.responseCode !in 200..299) {
                return@withContext cache.loadPolicyBundle()
            }
            val raw = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            cache.savePolicyJson(raw)
            cache.parsePolicyBundle(raw)?.also { bundle ->
                ExactCutoffScheduler(context).rescheduleAllFromPolicy(bundle)
            }
        } catch (_: Exception) {
            // Phase 1 offline resilience: continue running cached signed PolicyBundle
            cache.loadPolicyBundle()
        }
    }

    suspend fun pushHeartbeat(payload: JSONObject): Boolean = withContext(Dispatchers.IO) {
        val paired = cache.loadPairing() ?: return@withContext false
        return@withContext try {
            payload.put("pairingToken", paired.pairingToken)
            val conn = (URL("$baseUrl/api/device/heartbeat").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                connectTimeout = 8_000
                readTimeout = 8_000
                setRequestProperty("Content-Type", "application/json")
            }
            OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
            conn.responseCode in 200..299
        } catch (_: Exception) {
            false
        }
    }

    fun getProvisioningTier(): ProvisioningTier {
        return cache.loadPairing()?.tier ?: ProvisioningTier.STANDARD
    }
}
