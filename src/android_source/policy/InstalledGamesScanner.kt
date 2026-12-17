/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 2 Section 3.4: Installed Game Discovery & Classification Scanner
 * Declares QUERY_ALL_PACKAGES with parental control Play Console justification and surfaces games
 * via ApplicationInfo.CATEGORY_GAME and FLAG_IS_GAME so parents can assign per-game budgets.
 */

package com.bramble.kidsafe.policy

import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

data class DiscoveredInstalledApp(
    val packageName: String,
    val label: String,
    val isSystemGame: Boolean
)

class InstalledGamesScanner(private val context: Context) {

    fun scanCandidateGames(): List<DiscoveredInstalledApp> {
        val pm = context.packageManager
        val packages = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getInstalledApplications(PackageManager.ApplicationInfoFlags.of(0L))
        } else {
            @Suppress("DEPRECATION")
            pm.getInstalledApplications(0)
        }

        val discovered = mutableListOf<DiscoveredInstalledApp>()
        for (appInfo in packages) {
            if (appInfo.packageName == context.packageName) continue
            // Skip core Android OS framework packages unless explicitly marked as games
            val isSystem = (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
            val isGameCategory =
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                    appInfo.category == ApplicationInfo.CATEGORY_GAME

            @Suppress("DEPRECATION")
            val isLegacyGameFlag = (appInfo.flags and ApplicationInfo.FLAG_IS_GAME) != 0
            val isGame = isGameCategory || isLegacyGameFlag

            if (isGame || !isSystem) {
                val label = pm.getApplicationLabel(appInfo).toString().ifBlank { appInfo.packageName }
                discovered.add(
                    DiscoveredInstalledApp(
                        packageName = appInfo.packageName,
                        label = label,
                        isSystemGame = isGame
                    )
                )
            }
        }
        return discovered.sortedWith(
            compareByDescending<DiscoveredInstalledApp> { it.isSystemGame }.thenBy { it.label.lowercase() }
        )
    }

    fun scanAsJsonArray(limit: Int = 40): JSONArray {
        val arr = JSONArray()
        for (item in scanCandidateGames().take(limit)) {
            arr.put(
                JSONObject().apply {
                    put("packageName", item.packageName)
                    put("label", item.label)
                    put("isSystemGame", item.isSystemGame)
                }
            )
        }
        return arr
    }
}
