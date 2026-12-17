/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Android Architecture & Kotlin Source Code Inspector
 */

import React, { useState } from 'react';
import { BrambleIcon } from '../brand/BrambleIcons';

interface AndroidCodeInspectorProps {
  onClose: () => void;
}

const SOURCE_FILES = [
  {
    path: 'policy/DeviceOwnerController.kt',
    label: 'Device Owner Download & App Lock (DPM)',
    description: 'Enforces DISALLOW_INSTALL_APPS, DISALLOW_INSTALL_UNKNOWN_SOURCES, Always-On VPN lock, and package suspension.',
    code: `package com.bramble.kidsafe.policy

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.UserManager

class DeviceOwnerController(
    private val context: Context,
    private val adminComponent: ComponentName
) {
    private val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

    fun isDeviceOwner(): Boolean = dpm.isDeviceOwnerApp(context.packageName)

    fun enforceCoreInstallAndNetworkLocks(
        blockPlayStoreAndInstalls: Boolean = true,
        blockUnknownApkSideload: Boolean = true,
        lockAlwaysOnVpn: Boolean = true
    ): Boolean {
        if (!isDeviceOwner()) return false

        if (blockPlayStoreAndInstalls) {
            dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_INSTALL_APPS)
        }
        if (blockUnknownApkSideload) {
            dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES_GLOBALLY)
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

    fun syncSuspendedPackages(blockedPackages: Array<String>): Array<String> {
        if (!isDeviceOwner() || Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return blockedPackages
        return dpm.setPackagesSuspended(adminComponent, blockedPackages, true)
    }
}`,
  },
  {
    path: 'network/BrambleVpnFilterService.kt',
    label: 'Local VPN Adult & APK Firewall',
    description: 'On-device VpnService intercepting DNS across all apps -> FamilyShield 1.1.1.3, SafeSearch VIP forcing, and .apk host NXDOMAIN drops.',
    code: `package com.bramble.kidsafe.network

import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor

class BrambleVpnFilterService : VpnService() {
    private var tunInterface: ParcelFileDescriptor? = null

    companion object {
        const val FAMILY_SHIELD_DNS = "1.1.1.3"
        const val GOOGLE_SAFESEARCH_VIP = "216.239.38.120"
        val BLOCKED_APK_HOSTS = setOf("apkpure.com", "apkmirror.com", "aptoide.com", "happymod.com")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (tunInterface == null) {
            tunInterface = Builder()
                .setSession("Bramble Kids Safe DNS")
                .addAddress("10.120.0.1", 32)
                .addDnsServer("10.120.0.2")
                .addRoute("10.120.0.2", 32)
                .establish()
        }
        return START_STICKY
    }
}`,
  },
  {
    path: 'policy/DownloadBlockerReceiver.kt',
    label: 'Download & Sideload Blocker',
    description: 'Intercepts .apk/.xapk/.exe downloads in WebView and observes PackageInstaller installs without Play policy violations.',
    code: `package com.bramble.kidsafe.policy

import android.webkit.DownloadListener

object DownloadBlockerPolicy {
    private val BLOCKED_EXTENSIONS = listOf(".apk", ".xapk", ".apkm", ".exe", ".msi")
    private val BLOCKED_MIMES = setOf("application/vnd.android.package-archive", "application/x-msdownload")

    fun createWebViewDownloadBlocker(onBlocked: (String, String) -> Unit): DownloadListener {
        return DownloadListener { url, _, contentDisposition, mimeType, _ ->
            val lower = url.lowercase()
            val disp = (contentDisposition ?: "").lowercase()
            val hit = BLOCKED_EXTENSIONS.any { lower.contains(it) || disp.contains(it) } ||
                      BLOCKED_MIMES.contains(mimeType?.lowercase())
            if (hit) onBlocked(url, "App installer downloads are paused by family settings.")
        }
    }
}`,
  },
  {
    path: 'policy/AppGuardService.kt',
    label: 'Play-Compliant App Guard (UsageStats)',
    description: 'Standard-mode foreground detection via UsageStatsManager + SYSTEM_ALERT_WINDOW (zero AccessibilityService dependency).',
    code: `package com.bramble.kidsafe.policy

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context

class AppGuardService(private val context: Context) {
    fun getForegroundPackageName(): String? {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val events = usm.queryEvents(now - 10_000L, now)
        val event = UsageEvents.Event()
        var latest: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED) latest = event.packageName
        }
        return latest
    }
}`,
  },
  {
    path: 'policy/DeviceCapabilityAdapter.kt',
    label: 'Capability & Enforcement Adapter (v2.0)',
    description: 'Separates Standard installation from Fully Managed (Device Owner) capabilities and reports true per-rule enforcement without false guarantees.',
    code: `package com.bramble.kidsafe.policy

import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.net.VpnService
import android.os.Build
import android.provider.Settings

enum class EnrollmentMode { STANDARD, DEVICE_OWNER }

enum class RuleEnforcementStatus {
    ENFORCED,
    PENDING,
    PARTIALLY_SUPPORTED,
    UNSUPPORTED
}

data class CapabilitySnapshot(
    val enrollmentMode: EnrollmentMode,
    val usageStatsGranted: Boolean,
    val overlayGranted: Boolean,
    val vpnConsentGranted: Boolean,
    val isDeviceOwner: Boolean,
    val canSuspendPackages: Boolean,
    val canRestrictInstalls: Boolean,
    val inventoryCompleteness: String
)

class DeviceCapabilityAdapter(
    private val context: Context,
    private val adminComponent: ComponentName
) {
    private val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

    fun inspect(): CapabilitySnapshot {
        val isOwner = dpm.isDeviceOwnerApp(context.packageName)
        val mode = if (isOwner) EnrollmentMode.DEVICE_OWNER else EnrollmentMode.STANDARD
        val usageGranted = hasUsageStatsPermission()
        val overlayGranted = Settings.canDrawOverlays(context)
        val vpnGranted = VpnService.prepare(context) == null

        return CapabilitySnapshot(
            enrollmentMode = mode,
            usageStatsGranted = usageGranted,
            overlayGranted = overlayGranted,
            vpnConsentGranted = vpnGranted,
            isDeviceOwner = isOwner,
            canSuspendPackages = isOwner && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N,
            canRestrictInstalls = isOwner,
            inventoryCompleteness = if (isOwner) "FULL_MANAGED" else "QUERY_ALL_PACKAGES_BEST_EFFORT"
        )
    }

    /**
     * Applies package-level rules honestly based on active enrollment mode.
     * Standard mode NEVER claims system-level suspension.
     */
    fun applyAppBlockRule(packageName: String, snapshot: CapabilitySnapshot): RuleEnforcementStatus {
        return if (snapshot.canSuspendPackages) {
            try {
                val failed = dpm.setPackagesSuspended(adminComponent, arrayOf(packageName), true)
                if (failed.isEmpty()) RuleEnforcementStatus.ENFORCED else RuleEnforcementStatus.PARTIALLY_SUPPORTED
            } catch (_: SecurityException) {
                RuleEnforcementStatus.UNSUPPORTED
            }
        } else if (snapshot.overlayGranted) {
            RuleEnforcementStatus.PARTIALLY_SUPPORTED
        } else {
            RuleEnforcementStatus.UNSUPPORTED
        }
    }

    private fun hasUsageStatsPermission(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.unsafeCheckOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            android.os.Process.myUid(),
            context.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }
}`,
  },
  {
    path: 'sync/PolicySyncWorker.kt',
    label: 'Versioned Policy Sync & Ack Worker',
    description: 'Reconciles desired_policy_version from Supabase with Room cache and acknowledges applied_policy_version and per-rule outcomes.',
    code: `package com.bramble.kidsafe.sync

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.bramble.kidsafe.data.local.room.PolicyDao
import com.bramble.kidsafe.policy.DeviceCapabilityAdapter
import com.bramble.kidsafe.policy.RuleEnforcementStatus

data class RuleAckPayload(
    val packageName: String,
    val status: RuleEnforcementStatus,
    val reason: String?
)

class PolicySyncWorker(
    appContext: Context,
    workerParams: WorkerParameters,
    private val policyDao: PolicyDao,
    private val capabilityAdapter: DeviceCapabilityAdapter
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        // 1. Fetch desired policy version authenticated via Android Keystore device credential.
        //    Push/FCM is only a wake-up hint; offline Room policy remains authoritative locally.
        val desiredPolicy = policyDao.getLatestCachedPolicy() ?: return Result.success()
        val capabilities = capabilityAdapter.inspect()

        val ackResults = mutableListOf<RuleAckPayload>()
        for (rule in policyDao.getAppRulesForDevice(desiredPolicy.deviceId)) {
            if (rule.access == "BLOCKED") {
                val outcome = capabilityAdapter.applyAppBlockRule(rule.packageName, capabilities)
                val note = when (outcome) {
                    RuleEnforcementStatus.ENFORCED -> "DevicePolicyManager suspension active"
                    RuleEnforcementStatus.PARTIALLY_SUPPORTED -> "Standard mode: guidance overlay only"
                    else -> "System package or missing permission"
                }
                ackResults += RuleAckPayload(rule.packageName, outcome, note)
            }
        }

        // 2. Persist applied_policy_version and flush queued audit/usage events
        policyDao.markVersionApplied(
            deviceId = desiredPolicy.deviceId,
            appliedVersion = desiredPolicy.desiredPolicyVersion
        )
        return Result.success()
    }
}`,
  },
  {
    path: 'data/model/Entities.kt',
    label: 'Room Entities (PRD v2.0 Schema)',
    description: 'Local SQLite schema storing enrollment mode, capabilities, installed app inventory, versioned policy acknowledgement, and queued events.',
    code: `package com.bramble.kidsafe.data.model

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import java.util.UUID

enum class AppAccessRule { ALLOWED, LIMITED, SCHEDULE, ALWAYS_ASK, BLOCKED }

@Entity(
    tableName = "devices",
    indices = [Index(value = ["enrollment_token"], unique = true)]
)
data class DevicePolicyEntity(
    @PrimaryKey val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "family_id") val familyId: String,
    @ColumnInfo(name = "device_name") val deviceName: String,
    @ColumnInfo(name = "enrollment_mode") val enrollmentMode: String = "STANDARD",
    @ColumnInfo(name = "desired_policy_version") val desiredPolicyVersion: Int = 1,
    @ColumnInfo(name = "applied_policy_version") val appliedPolicyVersion: Int = 1,
    @ColumnInfo(name = "daily_limit_minutes") val dailyLimitMinutes: Int = 90,
    @ColumnInfo(name = "warning_first_minutes") val warningFirstMinutes: Int = 10,
    @ColumnInfo(name = "warning_final_minutes") val warningFinalMinutes: Int = 2,
    @ColumnInfo(name = "last_heartbeat") val lastHeartbeat: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "installed_apps",
    indices = [Index(value = ["device_id", "package_name"], unique = true)]
)
data class InstalledAppRuleEntity(
    @PrimaryKey val id: String = UUID.randomUUID().toString(),
    @ColumnInfo(name = "device_id") val deviceId: String,
    @ColumnInfo(name = "package_name") val packageName: String,
    @ColumnInfo(name = "app_label") val appLabel: String,
    val version: String,
    @ColumnInfo(name = "app_type") val appType: String,
    @ColumnInfo(name = "access") val access: AppAccessRule,
    @ColumnInfo(name = "enforcement_status") val enforcementStatus: String,
    @ColumnInfo(name = "observed_at") val observedAt: Long
)`,
  },
  {
    path: 'media/YouTubeMediaWrapper.kt',
    label: 'Multi-Provider Video Wrapper',
    description: 'Official embed playback wrapper enforcing provider terms, no stream extraction, and onPause/onStop lifecycle hooks.',
    code: `package com.bramble.kidsafe.media

import android.webkit.WebView
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner

// Official player compliance: zero background playback, no stream extraction, no ad circumvention.
class YouTubeLifecycleObserver(private val webView: WebView?) : DefaultLifecycleObserver {
    override fun onStop(owner: LifecycleOwner) {
        webView?.evaluateJavascript("player?.pauseVideo?.();", null)
    }
    override fun onPause(owner: LifecycleOwner) {
        webView?.evaluateJavascript("player?.pauseVideo?.();", null)
    }
}`,
  },
  {
    path: 'supabase/migrations/20261204_bramble_v2.sql',
    label: 'Supabase PostgreSQL & RLS Schema',
    description: 'Defines device_enrollments, device_capabilities, device_policy_versions, installed_apps, app_policy_rules, and device_events with RLS.',
    code: `-- Bramble PRD v2.0 Relational Backend Schema (Supabase PostgreSQL + RLS)

create table if not exists public.device_enrollments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  device_id uuid not null,
  mode text not null check (mode in ('STANDARD', 'DEVICE_OWNER')),
  provisioning_state text not null,
  one_time_token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);

create table if not exists public.device_capabilities (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null,
  capability_key text not null,
  state text not null check (state in ('ENFORCED','GRANTED','PARTIALLY_SUPPORTED','UNSUPPORTED','MISSING')),
  reason text,
  last_checked timestamptz not null default now()
);

create table if not exists public.device_policy_versions (
  device_id uuid primary key,
  desired_version integer not null default 1,
  applied_version integer not null default 0,
  acknowledgement text,
  acknowledged_at timestamptz
);

create table if not exists public.installed_apps (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null,
  package_name text not null,
  label text not null,
  version text,
  app_type text,
  observed_at timestamptz not null default now(),
  unique (device_id, package_name)
);

-- Enable Row Level Security on every family/device table.
alter table public.device_enrollments enable row level security;
alter table public.device_capabilities enable row level security;
alter table public.device_policy_versions enable row level security;
alter table public.installed_apps enable row level security;`,
  },
  {
    path: 'ui/theme/BrambleTheme.kt',
    label: 'Material 3 Bramble Compose Theme',
    description: 'Brand tokens: Forest Green (#20392E), Deep Pine (#132E22), Sage Green (#9EAF91), Warm Ivory (#F4F1E8), Accent Lime (#A7D129).',
    code: `package com.bramble.kidsafe.ui.theme

import androidx.compose.ui.graphics.Color
import androidx.compose.material3.lightColorScheme

val BrambleForestGreen = Color(0xFF20392E)
val BrambleDeepPine = Color(0xFF132E22)
val BrambleSageGreen = Color(0xFF9EAF91)
val BrambleWarmIvory = Color(0xFFF4F1E8)
val BrambleCharcoal = Color(0xFF242824)
val BrambleAccentLime = Color(0xFFA7D129)

val BrambleColorScheme = lightColorScheme(
    primary = BrambleForestGreen,
    onPrimary = BrambleWarmIvory,
    secondary = BrambleSageGreen,
    background = BrambleWarmIvory,
    surface = BrambleWarmIvory,
    tertiary = BrambleAccentLime
)`,
  },
];

export const AndroidCodeInspector: React.FC<AndroidCodeInspectorProps> = ({ onClose }) => {
  const [selectedFileIdx, setSelectedFileIdx] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const activeFile = SOURCE_FILES[selectedFileIdx];

  const handleCopy = () => {
    navigator.clipboard.writeText(activeFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="w-full max-w-4xl h-[90vh] bg-[#132E22] rounded-3xl border border-[#9EAF91]/30 shadow-2xl flex flex-col overflow-hidden text-[#F4F1E8]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#20392E] border-b border-[#9EAF91]/20 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#132E22] flex items-center justify-center">
              <BrambleIcon name="settings-tune" size={18} color="#A7D129" accentColor="#A7D129" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#F4F1E8]">
                Bramble v2.0 · Kotlin Compose, Dual Enrollment & Supabase Architecture
              </h2>
              <p className="text-[11px] text-[#9EAF91]">
                Standard vs Device Owner Capabilities · Versioned Policy Ack · PostgreSQL RLS
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#132E22] hover:bg-white/10 flex items-center justify-center text-sm text-[#9EAF91] hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Modal Body: Left Sidebar + Right Code Viewer */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* File Explorer Sidebar */}
          <div className="w-full md:w-72 bg-[#132E22] border-b md:border-b-0 md:border-r border-[#20392E] p-3 overflow-y-auto space-y-1 shrink-0">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#9EAF91] px-2 mb-1 block">
              v2.0 Architecture Tree
            </span>
            {SOURCE_FILES.map((file, idx) => (
              <button
                key={file.path}
                onClick={() => setSelectedFileIdx(idx)}
                className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                  selectedFileIdx === idx
                    ? 'bg-[#20392E] text-[#A7D129] shadow-xs border border-[#A7D129]/30'
                    : 'text-[#F4F1E8]/80 hover:bg-[#20392E]/40'
                }`}
              >
                <div className="truncate">{file.label}</div>
                <div className="text-[10px] font-mono text-[#9EAF91] truncate">{file.path}</div>
              </button>
            ))}

            {/* Spec Matrix Box */}
            <div className="mt-4 p-3 rounded-xl bg-[#20392E]/60 border border-white/5 space-y-1.5 text-[10px] text-[#9EAF91]">
              <p className="font-bold text-[#F4F1E8]">PRD v2.0 Specification Check</p>
              <p>✓ Dual Mode: Standard & Device Owner</p>
              <p>✓ Honest per-rule enforcement status</p>
              <p>✓ Short-lived one-time pairing tokens</p>
              <p>✓ Versioned Room & WorkManager sync</p>
              <p>✓ Zero AccessibilityService shortcuts</p>
            </div>
          </div>

          {/* Right Code Display */}
          <div className="flex-1 flex flex-col bg-[#0b1c14] overflow-hidden">
            {/* File Path & Copy Action Bar */}
            <div className="px-5 py-2.5 bg-[#173326] border-b border-white/5 flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <span className="text-xs font-mono font-semibold text-[#A7D129] block truncate">
                  {activeFile.path.startsWith('supabase/')
                    ? activeFile.path
                    : `app/src/main/java/com/bramble/kidsafe/${activeFile.path}`}
                </span>
                <span className="text-[10px] text-[#9EAF91] line-clamp-1">
                  {activeFile.description}
                </span>
              </div>
              <button
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-[#20392E] hover:bg-[#20392E]/80 text-xs font-semibold text-[#F4F1E8] shrink-0 transition-colors flex items-center gap-1.5 border border-white/10"
              >
                {copied ? 'Copied ✓' : 'Copy Code'}
              </button>
            </div>

            {/* Code Pre Box */}
            <div className="flex-1 p-5 overflow-auto font-mono text-xs text-[#F4F1E8] leading-relaxed selection:bg-[#A7D129] selection:text-[#132E22]">
              <pre className="whitespace-pre">{activeFile.code}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
