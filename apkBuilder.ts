/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Dynamic Pre-Paired Signed Android APK Builder & Signed PolicyBundle Relay Store
 * Supports:
 * - Signed PolicyBundle snapshots (HMAC-SHA256 signature + policyVersion)
 * - Unified ChildProfile + ProvisioningTier (standard / device_owner) + AgeBracket (<18)
 * - Per-Game Budgets, Habit Checkpoints, Quiet Hours & Step-Down limits
 * - Child Device Heartbeats (OS Mechanism Health + UsageEventSummary) & Habit Completion Claims
 */

import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SDK_BUILD = '/opt/android-sdk/build-tools/34.0.0';
const ANDROID_JAR = '/opt/android-sdk/platforms/android-34/android.jar';
const ASSETS_DIR = path.resolve(__dirname, 'android_apk_assets');
const DATA_DIR = path.resolve(__dirname, 'data');
const DEVICES_FILE = path.join(DATA_DIR, 'paired_devices.json');
const TMP_DEVICES_FILE = path.join(os.tmpdir(), 'bramble_paired_devices.json');

const SIGNING_SECRET =
  process.env.BRAMBLE_POLICY_SECRET || 'bramble-signed-policy-snapshot-hmac-v2';

export function canBuildDynamicApk(): boolean {
  return (
    fs.existsSync(`${SDK_BUILD}/aapt2`) &&
    fs.existsSync(`${SDK_BUILD}/zipalign`) &&
    fs.existsSync(`${SDK_BUILD}/apksigner`) &&
    fs.existsSync(ANDROID_JAR)
  );
}

export const SHARED_APP_BASE_URL =
  'https://ais-pre-jnxy3ehp6ckfzu2yqoyznb-715256137836.europe-west3.run.app';

export type ChildAgeBracket = 'under_10' | '10_to_12' | '13_to_15' | '16_to_17';
export type ProvisioningTier = 'standard' | 'device_owner';
export type HabitTemplateId = 'balanced' | 'focus_withdrawal' | 'study_first';
export type GameCategoryTag = 'game' | 'high_distraction' | 'app';

export interface RelayPerGameBudget {
  packageName: string;
  label: string;
  categoryTag: GameCategoryTag;
  dailyLimitMinutes: number;
  blocked: boolean;
}

export interface RelayHabitCheckpoint {
  id: string;
  title: string;
  bonusMinutes: number;
  completedToday: boolean;
  approvedToday: boolean;
}

export interface RelayOsHealth {
  usageStatsGranted: boolean;
  exactAlarmGranted: boolean;
  accessibilityEnabled: boolean;
  vpnActive: boolean;
  deviceAdminOrOwnerActive: boolean;
  batteryExemptionGranted: boolean;
  lastHeartbeatAt: string;
}

export interface RelayAppUsageEntry {
  packageName: string;
  label: string;
  categoryTag: string;
  minutesUsed: number;
  blockedAttempts: number;
}

export interface RelayUsageSummary {
  dateKey: string;
  totalActiveMinutes: number;
  blockedAttemptsCount: number;
  habitBonusEarnedMinutes: number;
  appUsages: RelayAppUsageEntry[];
  updatedAtIso: string;
}

export interface RelayDiscoveredApp {
  packageName: string;
  label: string;
  isSystemGame: boolean;
}

export interface RelayDeviceRecord {
  deviceId: string;
  ownerId: string;
  nickname: string;
  mode: 'kids' | 'teen';
  ageBracket: ChildAgeBracket;
  provisioningTier: ProvisioningTier;
  habitTemplate: HabitTemplateId;
  pairingToken: string;
  pairCode: string;
  pairingExpiresAt: string;
  policyVersion: number;
  appLocked: boolean;
  dailyLimitMinutes: number;
  stepDownMinutesPerDay: number;
  earnedBonusMinutesToday: number;
  bedtimeStart: string;
  quietHoursEnd: string;
  filterYouTube: boolean;
  allowedChannels: string[];
  blockedKeywords: string[];
  blockedDomains: string[];
  perGameBudgets: RelayPerGameBudget[];
  habitCheckpoints: RelayHabitCheckpoint[];
  osHealth: RelayOsHealth;
  latestUsageSummary?: RelayUsageSummary;
  discoveredApps?: RelayDiscoveredApp[];
  updatedAtIso: string;
}

let memoryStore: Record<string, RelayDeviceRecord> | null = null;

function loadStore(): Record<string, RelayDeviceRecord> {
  if (memoryStore) return memoryStore;
  for (const candidate of [DEVICES_FILE, TMP_DEVICES_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf8');
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const typed = parsed as Record<string, RelayDeviceRecord>;
          memoryStore = typed;
          return typed;
        }
      }
    } catch {
      // try next path
    }
  }
  memoryStore = {};
  return memoryStore;
}

function saveStore(store: Record<string, RelayDeviceRecord>): void {
  memoryStore = store;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DEVICES_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    try {
      fs.writeFileSync(TMP_DEVICES_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch {
      // in-memory store already updated
    }
  }
}

const DEFAULT_OS_HEALTH: RelayOsHealth = {
  usageStatsGranted: false,
  exactAlarmGranted: false,
  accessibilityEnabled: false,
  vpnActive: false,
  deviceAdminOrOwnerActive: false,
  batteryExemptionGranted: false,
  lastHeartbeatAt: '',
};

function sanitizeGameBudgets(raw: unknown, fallback: RelayPerGameBudget[]): RelayPerGameBudget[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 25)
    .map((item) => ({
      packageName: String(item.packageName || 'com.game.app').slice(0, 120),
      label: String(item.label || 'Game').slice(0, 60),
      categoryTag:
        item.categoryTag === 'high_distraction' || item.categoryTag === 'app'
          ? item.categoryTag
          : 'game',
      dailyLimitMinutes: Math.max(0, Math.min(480, Number(item.dailyLimitMinutes ?? 45) || 0)),
      blocked: Boolean(item.blocked),
    }));
}

function sanitizeHabitCheckpoints(
  raw: unknown,
  fallback: RelayHabitCheckpoint[]
): RelayHabitCheckpoint[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 15)
    .map((item, idx) => ({
      id: String(item.id || `hab_${idx + 1}`).slice(0, 64),
      title: String(item.title || 'Complete offline habit').slice(0, 100),
      bonusMinutes: Math.max(5, Math.min(120, Number(item.bonusMinutes ?? 15) || 15)),
      completedToday: Boolean(item.completedToday),
      approvedToday: Boolean(item.approvedToday),
    }));
}

export function upsertRelayDevice(
  ownerId: string,
  input: Partial<RelayDeviceRecord> & { deviceId: string }
): RelayDeviceRecord | null {
  const store = loadStore();
  const existing = store[input.deviceId];
  if (existing && existing.ownerId !== ownerId) {
    return null;
  }

  const mode = input.mode === 'teen' ? 'teen' : existing?.mode || 'kids';
  const ageBracket: ChildAgeBracket =
    input.ageBracket === 'under_10' ||
    input.ageBracket === '10_to_12' ||
    input.ageBracket === '13_to_15' ||
    input.ageBracket === '16_to_17'
      ? input.ageBracket
      : existing?.ageBracket || (mode === 'teen' ? '13_to_15' : '10_to_12');

  const filterYouTube =
    typeof input.filterYouTube === 'boolean'
      ? input.filterYouTube
      : existing?.filterYouTube ?? mode === 'kids';

  const next: RelayDeviceRecord = {
    deviceId: input.deviceId,
    ownerId,
    nickname: String(
      input.nickname || existing?.nickname || (mode === 'kids' ? 'Child Phone' : 'Teen Phone')
    ).slice(0, 60),
    mode,
    ageBracket,
    provisioningTier:
      input.provisioningTier === 'device_owner'
        ? 'device_owner'
        : input.provisioningTier === 'standard'
        ? 'standard'
        : existing?.provisioningTier || 'standard',
    habitTemplate:
      input.habitTemplate === 'focus_withdrawal' || input.habitTemplate === 'study_first'
        ? input.habitTemplate
        : input.habitTemplate === 'balanced'
        ? 'balanced'
        : existing?.habitTemplate || 'balanced',
    pairingToken: String(input.pairingToken || existing?.pairingToken || ''),
    pairCode: String(input.pairCode || existing?.pairCode || '').toUpperCase(),
    pairingExpiresAt: String(
      input.pairingExpiresAt ||
        existing?.pairingExpiresAt ||
        new Date(Date.now() + 7 * 86_400_000).toISOString()
    ).slice(0, 40),
    policyVersion:
      typeof input.policyVersion === 'number' && input.policyVersion >= 1
        ? input.policyVersion
        : (existing?.policyVersion ?? 0) + 1,
    appLocked: typeof input.appLocked === 'boolean' ? input.appLocked : existing?.appLocked ?? false,
    dailyLimitMinutes:
      typeof input.dailyLimitMinutes === 'number'
        ? Math.min(480, Math.max(15, input.dailyLimitMinutes))
        : existing?.dailyLimitMinutes ?? (mode === 'kids' ? 120 : 180),
    stepDownMinutesPerDay:
      typeof input.stepDownMinutesPerDay === 'number'
        ? Math.min(60, Math.max(0, input.stepDownMinutesPerDay))
        : existing?.stepDownMinutesPerDay ?? 0,
    earnedBonusMinutesToday:
      typeof input.earnedBonusMinutesToday === 'number'
        ? Math.min(240, Math.max(0, input.earnedBonusMinutesToday))
        : existing?.earnedBonusMinutesToday ?? 0,
    bedtimeStart: String(
      input.bedtimeStart || existing?.bedtimeStart || (mode === 'kids' ? '9:00 PM' : '10:30 PM')
    ).slice(0, 20),
    quietHoursEnd: String(input.quietHoursEnd || existing?.quietHoursEnd || '7:00 AM').slice(
      0,
      20
    ),
    filterYouTube,
    allowedChannels: Array.isArray(input.allowedChannels)
      ? input.allowedChannels.map(String).slice(0, 50)
      : existing?.allowedChannels ?? [],
    blockedKeywords: Array.isArray(input.blockedKeywords)
      ? input.blockedKeywords.map(String).slice(0, 50)
      : existing?.blockedKeywords ?? [],
    blockedDomains: Array.isArray(input.blockedDomains)
      ? input.blockedDomains.map(String).slice(0, 50)
      : existing?.blockedDomains ?? ['apkpure.com', 'apkmirror.com', 'aptoide.com'],
    perGameBudgets: sanitizeGameBudgets(input.perGameBudgets, existing?.perGameBudgets ?? []),
    habitCheckpoints: sanitizeHabitCheckpoints(
      input.habitCheckpoints,
      existing?.habitCheckpoints ?? []
    ),
    osHealth:
      input.osHealth && typeof input.osHealth === 'object'
        ? {
            usageStatsGranted: Boolean(input.osHealth.usageStatsGranted),
            exactAlarmGranted: Boolean(input.osHealth.exactAlarmGranted),
            accessibilityEnabled: Boolean(input.osHealth.accessibilityEnabled),
            vpnActive: Boolean(input.osHealth.vpnActive),
            deviceAdminOrOwnerActive: Boolean(input.osHealth.deviceAdminOrOwnerActive),
            batteryExemptionGranted: Boolean(input.osHealth.batteryExemptionGranted),
            lastHeartbeatAt: String(
              input.osHealth.lastHeartbeatAt || existing?.osHealth?.lastHeartbeatAt || ''
            ).slice(0, 40),
          }
        : existing?.osHealth ?? DEFAULT_OS_HEALTH,
    latestUsageSummary: existing?.latestUsageSummary,
    discoveredApps: existing?.discoveredApps,
    updatedAtIso: new Date().toISOString(),
  };

  if (!next.pairingToken || !next.pairCode) {
    return null;
  }

  store[next.deviceId] = next;
  saveStore(store);
  return next;
}

export function recordDeviceHeartbeat(
  pairingToken: string,
  payload: {
    osHealth?: Partial<RelayOsHealth>;
    usageSummary?: Partial<RelayUsageSummary>;
    discoveredApps?: RelayDiscoveredApp[];
  }
): RelayDeviceRecord | null {
  const dev = findDeviceByToken(pairingToken);
  if (!dev) return null;

  const store = loadStore();
  const nowIso = new Date().toISOString();
  const prevHealth = dev.osHealth || DEFAULT_OS_HEALTH;

  const nextHealth: RelayOsHealth = {
    usageStatsGranted:
      typeof payload.osHealth?.usageStatsGranted === 'boolean'
        ? payload.osHealth.usageStatsGranted
        : prevHealth.usageStatsGranted,
    exactAlarmGranted:
      typeof payload.osHealth?.exactAlarmGranted === 'boolean'
        ? payload.osHealth.exactAlarmGranted
        : prevHealth.exactAlarmGranted,
    accessibilityEnabled:
      typeof payload.osHealth?.accessibilityEnabled === 'boolean'
        ? payload.osHealth.accessibilityEnabled
        : prevHealth.accessibilityEnabled,
    vpnActive:
      typeof payload.osHealth?.vpnActive === 'boolean'
        ? payload.osHealth.vpnActive
        : prevHealth.vpnActive,
    deviceAdminOrOwnerActive:
      typeof payload.osHealth?.deviceAdminOrOwnerActive === 'boolean'
        ? payload.osHealth.deviceAdminOrOwnerActive
        : prevHealth.deviceAdminOrOwnerActive,
    batteryExemptionGranted:
      typeof payload.osHealth?.batteryExemptionGranted === 'boolean'
        ? payload.osHealth.batteryExemptionGranted
        : prevHealth.batteryExemptionGranted,
    lastHeartbeatAt: nowIso,
  };

  let nextSummary = dev.latestUsageSummary;
  if (payload.usageSummary && typeof payload.usageSummary === 'object') {
    const appUsages: RelayAppUsageEntry[] = Array.isArray(payload.usageSummary.appUsages)
      ? payload.usageSummary.appUsages.slice(0, 30).map((u) => ({
          packageName: String(u.packageName || 'unknown').slice(0, 120),
          label: String(u.label || 'App').slice(0, 60),
          categoryTag: String(u.categoryTag || 'app').slice(0, 32),
          minutesUsed: Math.max(0, Math.min(1440, Number(u.minutesUsed ?? 0) || 0)),
          blockedAttempts: Math.max(0, Math.min(10000, Number(u.blockedAttempts ?? 0) || 0)),
        }))
      : nextSummary?.appUsages || [];

    nextSummary = {
      dateKey: String(payload.usageSummary.dateKey || nowIso.slice(0, 10)).slice(0, 20),
      totalActiveMinutes: Math.max(
        0,
        Math.min(1440, Number(payload.usageSummary.totalActiveMinutes ?? 0) || 0)
      ),
      blockedAttemptsCount: Math.max(
        0,
        Math.min(10000, Number(payload.usageSummary.blockedAttemptsCount ?? 0) || 0)
      ),
      habitBonusEarnedMinutes: dev.earnedBonusMinutesToday,
      appUsages,
      updatedAtIso: nowIso,
    };
  }

  const nextDiscovered = Array.isArray(payload.discoveredApps)
    ? payload.discoveredApps.slice(0, 40).map((a) => ({
        packageName: String(a.packageName || '').slice(0, 120),
        label: String(a.label || 'App').slice(0, 60),
        isSystemGame: Boolean(a.isSystemGame),
      }))
    : dev.discoveredApps;

  const updated: RelayDeviceRecord = {
    ...dev,
    osHealth: nextHealth,
    latestUsageSummary: nextSummary,
    discoveredApps: nextDiscovered,
  };
  store[dev.deviceId] = updated;
  saveStore(store);
  return updated;
}

export function submitHabitClaim(
  pairingToken: string,
  checkpointId: string
): RelayDeviceRecord | null {
  const dev = findDeviceByToken(pairingToken);
  if (!dev) return null;

  const store = loadStore();
  let bonusAwarded = 0;
  const nextCheckpoints = (dev.habitCheckpoints || []).map((cp) => {
    if (cp.id !== checkpointId) return cp;
    if (!cp.completedToday) {
      // Phase 2 habit withdrawal claim marks checkpoint completed today
      return { ...cp, completedToday: true };
    }
    return cp;
  });

  for (const cp of nextCheckpoints) {
    if (cp.approvedToday) bonusAwarded += cp.bonusMinutes;
  }

  const updated: RelayDeviceRecord = {
    ...dev,
    habitCheckpoints: nextCheckpoints,
    earnedBonusMinutesToday: Math.max(dev.earnedBonusMinutesToday, Math.min(240, bonusAwarded)),
    policyVersion: dev.policyVersion + 1,
    updatedAtIso: new Date().toISOString(),
  };
  store[dev.deviceId] = updated;
  saveStore(store);
  return updated;
}

export function deleteRelayDevice(ownerId: string, deviceId: string): boolean {
  const store = loadStore();
  const existing = store[deviceId];
  if (!existing) return true;
  if (existing.ownerId !== ownerId) return false;
  delete store[deviceId];
  saveStore(store);
  return true;
}

export function findDeviceByToken(token: string): RelayDeviceRecord | null {
  const clean = token.trim();
  if (!clean) return null;
  const store = loadStore();
  for (const dev of Object.values(store)) {
    if (dev.pairingToken === clean) return dev;
  }
  return null;
}

export function findDeviceByPairCode(code: string): RelayDeviceRecord | null {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  const store = loadStore();
  for (const dev of Object.values(store)) {
    if (dev.pairCode.toUpperCase() === clean) return dev;
  }
  return null;
}

export function signPolicyPayload(policyCore: Record<string, unknown>): string {
  const canonical = JSON.stringify(policyCore);
  return crypto.createHmac('sha256', SIGNING_SECRET).update(canonical).digest('hex');
}

export function toPublicDevicePolicy(dev: RelayDeviceRecord) {
  const effectiveDailyLimitMinutes = Math.max(
    15,
    Math.min(480, dev.dailyLimitMinutes + (dev.earnedBonusMinutesToday || 0))
  );

  const core = {
    deviceId: dev.deviceId,
    nickname: dev.nickname,
    mode: dev.mode,
    ageBracket: dev.ageBracket || '10_to_12',
    provisioningTier: dev.provisioningTier || 'standard',
    habitTemplate: dev.habitTemplate || 'balanced',
    policyVersion: dev.policyVersion ?? 1,
    appLocked: dev.appLocked,
    dailyLimitMinutes: dev.dailyLimitMinutes,
    effectiveDailyLimitMinutes,
    stepDownMinutesPerDay: dev.stepDownMinutesPerDay ?? 0,
    earnedBonusMinutesToday: dev.earnedBonusMinutesToday ?? 0,
    bedtimeStart: dev.bedtimeStart,
    quietHoursEnd: dev.quietHoursEnd || '7:00 AM',
    filterYouTube: dev.filterYouTube,
    allowedChannels: dev.filterYouTube ? dev.allowedChannels : [],
    blockedKeywords: dev.filterYouTube ? dev.blockedKeywords : [],
    blockedDomains: dev.blockedDomains || [],
    perGameBudgets: dev.perGameBudgets || [],
    habitCheckpoints: dev.habitCheckpoints || [],
    osHealth: dev.osHealth || DEFAULT_OS_HEALTH,
    latestUsageSummary: dev.latestUsageSummary || null,
    discoveredApps: dev.discoveredApps || [],
    updatedAtIso: dev.updatedAtIso,
  };

  return {
    ...core,
    signature: signPolicyPayload(core),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function buildPairedApkBuffer(
  variant: 'kids' | 'teen',
  pairingToken: string
): Promise<Buffer> {
  const cleanToken = pairingToken.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanToken) {
    throw new Error('Invalid pairing token');
  }

  const tplDir = path.join(ASSETS_DIR, 'templates', variant);
  const manifestPath = path.join(tplDir, 'AndroidManifest.xml');
  const dexPath = path.join(tplDir, 'classes.dex');
  const keystorePath = path.join(ASSETS_DIR, 'debug.keystore');

  if (!fs.existsSync(manifestPath) || !fs.existsSync(dexPath) || !fs.existsSync(keystorePath)) {
    throw new Error(`APK template for ${variant} is not prepared on server`);
  }

  const appLabel = 'Bramble Child';
  const uaTag = variant === 'teen' ? 'BrambleTeenApp/2.0' : 'BrambleKidsApp/2.0';
  const appUrl = `${SHARED_APP_BASE_URL}/?app=child&mode=${variant}&pair=${cleanToken}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `bramble-${variant}-`));
  try {
    const resDir = path.join(tmpDir, 'res');
    fs.cpSync(path.join(tplDir, 'res'), resDir, { recursive: true });
    fs.mkdirSync(path.join(resDir, 'values'), { recursive: true });

    const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(appLabel)}</string>
    <string name="app_url">${escapeXml(appUrl)}</string>
    <string name="bramble_ua_tag">${escapeXml(uaTag)}</string>
</resources>
`;
    fs.writeFileSync(path.join(resDir, 'values', 'strings.xml'), stringsXml, 'utf8');

    const resZip = path.join(tmpDir, 'res.zip');
    const unalignedApk = path.join(tmpDir, 'unaligned.apk');
    const alignedApk = path.join(tmpDir, 'aligned.apk');
    const signedApk = path.join(tmpDir, 'signed.apk');

    await execFileAsync(`${SDK_BUILD}/aapt2`, ['compile', '--dir', resDir, '-o', resZip]);
    await execFileAsync(`${SDK_BUILD}/aapt2`, [
      'link',
      '-I',
      ANDROID_JAR,
      '--manifest',
      manifestPath,
      '-o',
      unalignedApk,
      resZip,
    ]);

    const dexStage = path.join(tmpDir, 'dex');
    fs.mkdirSync(dexStage, { recursive: true });
    fs.copyFileSync(dexPath, path.join(dexStage, 'classes.dex'));
    await execFileAsync('jar', ['-uf', unalignedApk, 'classes.dex'], { cwd: dexStage });

    await execFileAsync(`${SDK_BUILD}/zipalign`, ['-f', '-p', '4', unalignedApk, alignedApk]);
    await execFileAsync(`${SDK_BUILD}/apksigner`, [
      'sign',
      '--ks',
      keystorePath,
      '--ks-pass',
      'pass:android',
      '--key-pass',
      'pass:android',
      '--ks-key-alias',
      'androiddebugkey',
      '--out',
      signedApk,
      alignedApk,
    ]);

    return fs.readFileSync(signedApk);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
