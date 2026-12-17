/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 2 Section 3.2: Lock-Screen Capable Habit & Time's Up Shield Activity
 * Uses setShowWhenLocked(true) + setTurnScreenOn(true) so it renders calmly immediately over
 * lock/cutoff events after DevicePolicyManager.lockNow().
 */

package com.bramble.kidsafe.ui.screens

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bramble.kidsafe.data.local.PolicyLocalCache
import com.bramble.kidsafe.policy.PairingEnrollmentManager
import kotlinx.coroutines.launch

class HabitShieldActivity : ComponentActivity() {

    companion object {
        private const val EXTRA_REASON = "extra_reason"
        private const val EXTRA_PACKAGE = "extra_package"

        fun launchShield(context: Context, reason: String, packageName: String?) {
            val intent = Intent(context, HabitShieldActivity::class.java).apply {
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP
                )
                putExtra(EXTRA_REASON, reason)
                if (!packageName.isNullOrBlank()) putExtra(EXTRA_PACKAGE, packageName)
            }
            context.startActivity(intent)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            )
        }

        val reason = intent.getStringExtra(EXTRA_REASON) ?: "quiet_hours"
        val targetPackage = intent.getStringExtra(EXTRA_PACKAGE)
        val cache = PolicyLocalCache(applicationContext)

        setContent {
            val policy by remember { mutableStateOf(cache.loadPolicyBundle()) }
            val scope = rememberCoroutineScope()

            val headline = when (reason) {
                "game_timer_expired" -> "Game Time Finished"
                "daily_budget_exhausted" -> "Daily Screen Budget Complete"
                "youtube_routed_to_bramble" -> "Open Videos in Bramble Child"
                "parent_locked" -> "Device Paused by Parent"
                else -> "Quiet Hours Active"
            }

            val subcopy = when (reason) {
                "game_timer_expired" ->
                    "Today's timer for ${targetPackage ?: "this game"} reached zero. Unused minutes on other games stay saved."
                "youtube_routed_to_bramble" ->
                    "Direct YouTube access is restricted on this profile. Open links directly inside Bramble Child."
                else ->
                    "Screen access pauses until ${policy?.quietHoursEnd ?: "7:00 AM"} (${policy?.bedtimeStart ?: "Quiet Hours"})."
            }

            Surface(
                modifier = Modifier.fillMaxSize(),
                color = Color(0xFF132E22)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 24.dp, vertical = 40.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .background(Color(0xFF20392E), RoundedCornerShape(18.dp))
                            .border(1.dp, Color(0xFFA7D129).copy(alpha = 0.4f), RoundedCornerShape(18.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (reason == "game_timer_expired") Icons.Default.Schedule else Icons.Default.Lock,
                            contentDescription = null,
                            tint = Color(0xFFA7D129),
                            modifier = Modifier.size(30.dp)
                        )
                    }

                    Spacer(modifier = Modifier.height(20.dp))

                    Text(
                        text = policy?.nickname ?: "Bramble Child",
                        color = Color(0xFFA7D129),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = headline,
                        color = Color(0xFFF4F1E8),
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = subcopy,
                        color = Color(0xFFC7D2B7),
                        fontSize = 14.sp,
                        textAlign = TextAlign.Center,
                        lineHeight = 20.sp
                    )

                    val checkpoints = policy?.habitCheckpoints.orEmpty()
                    if (checkpoints.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(24.dp))
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Color(0xFF20392E), RoundedCornerShape(16.dp))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(16.dp))
                                .padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "Habit Reward Check-ins",
                                color = Color(0xFFF4F1E8),
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            )
                            checkpoints.forEach { cp ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${cp.title} (+${cp.bonusMinutes}m)",
                                        color = Color(0xFFC7D2B7),
                                        fontSize = 13.sp,
                                        modifier = Modifier.weight(1f)
                                    )
                                    if (cp.approvedToday) {
                                        Icon(
                                            imageVector = Icons.Default.CheckCircle,
                                            contentDescription = "Approved",
                                            tint = Color(0xFFA7D129)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(24.dp))
                    Button(
                        onClick = {
                            scope.launch {
                                val refreshed = PairingEnrollmentManager(applicationContext)
                                    .fetchLatestPolicySnapshot()
                                if (refreshed != null && !refreshed.appLocked && reason == "parent_locked") {
                                    finish()
                                }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color(0xFFA7D129),
                            contentColor = Color(0xFF132E22)
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Text("Check Parent Approval", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
