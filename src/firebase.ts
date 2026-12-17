/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Firebase Client Initialization, Auth, Firestore Unified Child Pairing,
 * PolicyBundle Sync, Game Budgets, Habit Checkpoints & Usage Summaries
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy,
  limit,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration — client is offline.');
    }
    return false;
  }
}

export type ManagedDeviceMode = 'kids' | 'teen';
export type ChildAgeBracket = 'under_10' | '10_to_12' | '13_to_15' | '16_to_17';
export type ProvisioningTier = 'standard' | 'device_owner';
export type HabitTemplateId = 'balanced' | 'focus_withdrawal' | 'study_first';
export type GameCategoryTag = 'game' | 'high_distraction' | 'app';

export interface PerGameBudget {
  packageName: string;
  label: string;
  categoryTag: GameCategoryTag;
  dailyLimitMinutes: number;
  blocked: boolean;
}

export interface HabitCheckpoint {
  id: string;
  title: string;
  bonusMinutes: number;
  completedToday: boolean;
  approvedToday: boolean;
}

export interface OsHealthStatus {
  usageStatsGranted: boolean;
  exactAlarmGranted: boolean;
  accessibilityEnabled: boolean;
  vpnActive: boolean;
  deviceAdminOrOwnerActive: boolean;
  batteryExemptionGranted: boolean;
  lastHeartbeatAt: string;
}

export interface AppUsageEntry {
  packageName: string;
  label: string;
  categoryTag: string;
  minutesUsed: number;
  blockedAttempts: number;
}

export interface UsageEventSummary {
  summaryId: string;
  deviceId: string;
  ownerId: string;
  dateKey: string;
  totalActiveMinutes: number;
  blockedAttemptsCount: number;
  habitBonusEarnedMinutes: number;
  appUsages: AppUsageEntry[];
  updatedAt?: Timestamp | null;
}

export interface CloudManagedDevice {
  deviceId: string;
  ownerId: string;
  nickname: string;
  mode: ManagedDeviceMode;
  ageBracket?: ChildAgeBracket;
  provisioningTier?: ProvisioningTier;
  habitTemplate?: HabitTemplateId;
  pairingToken: string;
  pairCode: string;
  pairingExpiresAt?: string;
  policyVersion?: number;
  appLocked: boolean;
  dailyLimitMinutes: number;
  stepDownMinutesPerDay?: number;
  earnedBonusMinutesToday?: number;
  bedtimeStart: string;
  quietHoursEnd?: string;
  filterYouTube: boolean;
  allowedChannels: string[];
  blockedKeywords: string[];
  blockedDomains?: string[];
  perGameBudgets?: PerGameBudget[];
  habitCheckpoints?: HabitCheckpoint[];
  osHealth?: OsHealthStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CreateDeviceInput {
  nickname: string;
  mode?: ManagedDeviceMode;
  ageBracket?: ChildAgeBracket;
  provisioningTier?: ProvisioningTier;
  habitTemplate?: HabitTemplateId;
  filterYouTube?: boolean;
  dailyLimitMinutes?: number;
  bedtimeStart?: string;
  quietHoursEnd?: string;
}

export const DEFAULT_KIDS_CHANNELS = [
  'Mark Rober',
  'MrBeast',
  'Kurzgesagt',
  'UEFA',
  'SciShow Kids',
  'Seed of Life Tabernacle',
  'Nat Geo Kids',
  'Veritasium',
];

export const DEFAULT_KIDS_KEYWORDS = ['violence', 'weapon', 'fight', 'horror'];

export const DEFAULT_BLOCKED_DOMAINS = [
  'apkpure.com',
  'apkmirror.com',
  'aptoide.com',
  'happymod.com',
  'pornhub.com',
  'xvideos.com',
];

export const DEFAULT_GAME_BUDGETS: PerGameBudget[] = [
  {
    packageName: 'com.roblox.client',
    label: 'Roblox',
    categoryTag: 'game',
    dailyLimitMinutes: 45,
    blocked: false,
  },
  {
    packageName: 'com.mojang.minecraftpe',
    label: 'Minecraft',
    categoryTag: 'game',
    dailyLimitMinutes: 60,
    blocked: false,
  },
  {
    packageName: 'com.supercell.brawlstars',
    label: 'Brawl Stars',
    categoryTag: 'high_distraction',
    dailyLimitMinutes: 30,
    blocked: false,
  },
];

export function buildDefaultHabitCheckpoints(template: HabitTemplateId): HabitCheckpoint[] {
  if (template === 'focus_withdrawal') {
    return [
      {
        id: 'hab_read_30',
        title: '30m offline book reading',
        bonusMinutes: 15,
        completedToday: false,
        approvedToday: false,
      },
      {
        id: 'hab_sport_45',
        title: '45m outdoor exercise or chores',
        bonusMinutes: 20,
        completedToday: false,
        approvedToday: false,
      },
    ];
  }
  if (template === 'study_first') {
    return [
      {
        id: 'hab_homework',
        title: 'Complete daily schoolwork before games',
        bonusMinutes: 25,
        completedToday: false,
        approvedToday: false,
      },
      {
        id: 'hab_devices_off_table',
        title: 'Phone docked during family dinner',
        bonusMinutes: 15,
        completedToday: false,
        approvedToday: false,
      },
    ];
  }
  return [
    {
      id: 'hab_homework_30',
      title: '30m focused homework or study',
      bonusMinutes: 15,
      completedToday: false,
      approvedToday: false,
    },
    {
      id: 'hab_offline_break',
      title: 'Take a 20m screen-free break',
      bonusMinutes: 10,
      completedToday: false,
      approvedToday: false,
    },
  ];
}

export const DEFAULT_OS_HEALTH: OsHealthStatus = {
  usageStatsGranted: false,
  exactAlarmGranted: false,
  accessibilityEnabled: false,
  vpnActive: false,
  deviceAdminOrOwnerActive: false,
  batteryExemptionGranted: false,
  lastHeartbeatAt: '',
};

export function ageBracketDefaults(ageBracket: ChildAgeBracket): {
  mode: ManagedDeviceMode;
  filterYouTube: boolean;
  dailyLimitMinutes: number;
  bedtimeStart: string;
  quietHoursEnd: string;
  stepDownMinutesPerDay: number;
} {
  switch (ageBracket) {
    case 'under_10':
      return {
        mode: 'kids',
        filterYouTube: true,
        dailyLimitMinutes: 90,
        bedtimeStart: '8:30 PM',
        quietHoursEnd: '7:00 AM',
        stepDownMinutesPerDay: 0,
      };
    case '10_to_12':
      return {
        mode: 'kids',
        filterYouTube: true,
        dailyLimitMinutes: 120,
        bedtimeStart: '9:00 PM',
        quietHoursEnd: '7:00 AM',
        stepDownMinutesPerDay: 5,
      };
    case '13_to_15':
      return {
        mode: 'teen',
        filterYouTube: false,
        dailyLimitMinutes: 150,
        bedtimeStart: '10:00 PM',
        quietHoursEnd: '6:30 AM',
        stepDownMinutesPerDay: 10,
      };
    case '16_to_17':
      return {
        mode: 'teen',
        filterYouTube: false,
        dailyLimitMinutes: 180,
        bedtimeStart: '10:30 PM',
        quietHoursEnd: '6:30 AM',
        stepDownMinutesPerDay: 0,
      };
  }
}

export function normalizeDeviceDefaults(dev: CloudManagedDevice): Required<
  Omit<CloudManagedDevice, 'createdAt' | 'updatedAt'>
> {
  const bracket: ChildAgeBracket =
    dev.ageBracket || (dev.mode === 'teen' ? '13_to_15' : '10_to_12');
  const defaults = ageBracketDefaults(bracket);
  const template: HabitTemplateId = dev.habitTemplate || 'balanced';
  return {
    deviceId: dev.deviceId,
    ownerId: dev.ownerId,
    nickname: dev.nickname,
    mode: dev.mode,
    ageBracket: bracket,
    provisioningTier: dev.provisioningTier || 'standard',
    habitTemplate: template,
    pairingToken: dev.pairingToken,
    pairCode: dev.pairCode,
    pairingExpiresAt:
      dev.pairingExpiresAt || new Date(Date.now() + 7 * 86_400_000).toISOString(),
    policyVersion: dev.policyVersion ?? 1,
    appLocked: dev.appLocked,
    dailyLimitMinutes: dev.dailyLimitMinutes,
    stepDownMinutesPerDay: dev.stepDownMinutesPerDay ?? defaults.stepDownMinutesPerDay,
    earnedBonusMinutesToday: dev.earnedBonusMinutesToday ?? 0,
    bedtimeStart: dev.bedtimeStart,
    quietHoursEnd: dev.quietHoursEnd || defaults.quietHoursEnd,
    filterYouTube: dev.filterYouTube,
    allowedChannels: dev.allowedChannels || [],
    blockedKeywords: dev.blockedKeywords || [],
    blockedDomains: dev.blockedDomains || DEFAULT_BLOCKED_DOMAINS,
    perGameBudgets: dev.perGameBudgets || DEFAULT_GAME_BUDGETS,
    habitCheckpoints: dev.habitCheckpoints || buildDefaultHabitCheckpoints(template),
    osHealth: dev.osHealth || DEFAULT_OS_HEALTH,
  };
}

function randomAlphaNum(length: number, charset: string): string {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += charset[arr[i] % charset.length];
  }
  return out;
}

export async function signInParentWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await ensureParentAccountDoc(result.user);
  return result.user;
}

export async function signOutParent(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function ensureParentAccountDoc(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const email = (user.email || `${user.uid}@parent.bramble.app`).slice(0, 254);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Parent').slice(0, 120);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      if (existing.email !== email || existing.displayName !== displayName) {
        await updateDoc(ref, {
          email,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function syncDeviceToRelay(
  action: 'upsert' | 'delete',
  device: Partial<CloudManagedDevice> & { deviceId: string }
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const idToken = await user.getIdToken();
    await fetch('/api/family/device-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ action, device }),
    });
  } catch (err) {
    console.warn('Relay sync skipped:', err);
  }
}

export function subscribeParentDevices(
  uid: string,
  onDevices: (devices: CloudManagedDevice[]) => void,
  onError?: (error: Error) => void
): () => void {
  const devicesPath = `users/${uid}/devices`;
  const q = query(collection(db, 'users', uid, 'devices'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudManagedDevice[] = [];
      snapshot.forEach((d) => {
        list.push(normalizeDeviceDefaults(d.data() as CloudManagedDevice));
      });
      onDevices(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, devicesPath);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeDeviceUsageSummaries(
  uid: string,
  deviceId: string,
  onSummaries: (summaries: UsageEventSummary[]) => void
): () => void {
  const q = query(
    collection(db, 'users', uid, 'devices', deviceId, 'usageSummaries'),
    orderBy('updatedAt', 'desc'),
    limit(7)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: UsageEventSummary[] = [];
      snapshot.forEach((d) => {
        list.push(d.data() as UsageEventSummary);
      });
      onSummaries(list);
    },
    () => {
      onSummaries([]);
    }
  );
}

export async function saveUsageSummary(
  uid: string,
  deviceId: string,
  summary: Omit<UsageEventSummary, 'summaryId' | 'deviceId' | 'ownerId' | 'updatedAt'>
): Promise<void> {
  const summaryId = summary.dateKey.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `users/${uid}/devices/${deviceId}/usageSummaries/${summaryId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'devices', deviceId, 'usageSummaries', summaryId), {
      summaryId,
      deviceId,
      ownerId: uid,
      dateKey: summary.dateKey.slice(0, 20),
      totalActiveMinutes: Math.max(0, Math.min(1440, summary.totalActiveMinutes)),
      blockedAttemptsCount: Math.max(0, Math.min(10000, summary.blockedAttemptsCount)),
      habitBonusEarnedMinutes: Math.max(0, Math.min(240, summary.habitBonusEarnedMinutes)),
      appUsages: summary.appUsages.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createManagedDevice(
  user: User,
  input: CreateDeviceInput
): Promise<CloudManagedDevice> {
  await ensureParentAccountDoc(user);
  const deviceId = `dev_${randomAlphaNum(14, 'abcdefghijklmnopqrstuvwxyz0123456789')}`;
  const pairingToken = `pair_${randomAlphaNum(22, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;
  const pairCode = `BR${randomAlphaNum(4, '23456789ABCDEFGHJKLMNPQRSTUVWXYZ')}`;

  const ageBracket: ChildAgeBracket =
    input.ageBracket || (input.mode === 'teen' ? '13_to_15' : '10_to_12');
  const defaults = ageBracketDefaults(ageBracket);
  const mode: ManagedDeviceMode = input.mode || defaults.mode;
  const filterYouTube =
    typeof input.filterYouTube === 'boolean' ? input.filterYouTube : defaults.filterYouTube;
  const provisioningTier: ProvisioningTier = input.provisioningTier || 'standard';
  const habitTemplate: HabitTemplateId = input.habitTemplate || 'balanced';
  const cleanNickname =
    input.nickname.trim().slice(0, 60) || (mode === 'kids' ? 'Child Phone' : 'Teen Phone');

  const payload = {
    deviceId,
    ownerId: user.uid,
    nickname: cleanNickname,
    mode,
    ageBracket,
    provisioningTier,
    habitTemplate,
    pairingToken,
    pairCode,
    pairingExpiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    policyVersion: 1,
    appLocked: false,
    dailyLimitMinutes: Math.min(480, Math.max(15, input.dailyLimitMinutes ?? defaults.dailyLimitMinutes)),
    stepDownMinutesPerDay: defaults.stepDownMinutesPerDay,
    earnedBonusMinutesToday: 0,
    bedtimeStart: input.bedtimeStart || defaults.bedtimeStart,
    quietHoursEnd: input.quietHoursEnd || defaults.quietHoursEnd,
    filterYouTube,
    allowedChannels: filterYouTube ? DEFAULT_KIDS_CHANNELS : [],
    blockedKeywords: filterYouTube ? DEFAULT_KIDS_KEYWORDS : [],
    blockedDomains: DEFAULT_BLOCKED_DOMAINS,
    perGameBudgets: DEFAULT_GAME_BUDGETS,
    habitCheckpoints: buildDefaultHabitCheckpoints(habitTemplate),
    osHealth: DEFAULT_OS_HEALTH,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docPath = `users/${user.uid}/devices/${deviceId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'devices', deviceId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }

  const localRecord: CloudManagedDevice = {
    ...payload,
    createdAt: null,
    updatedAt: null,
  };
  await syncDeviceToRelay('upsert', localRecord);
  return localRecord;
}

export async function updateManagedDevice(
  uid: string,
  device: CloudManagedDevice,
  patch: Partial<
    Pick<
      CloudManagedDevice,
      | 'nickname'
      | 'mode'
      | 'ageBracket'
      | 'provisioningTier'
      | 'habitTemplate'
      | 'pairingExpiresAt'
      | 'policyVersion'
      | 'appLocked'
      | 'dailyLimitMinutes'
      | 'stepDownMinutesPerDay'
      | 'earnedBonusMinutesToday'
      | 'bedtimeStart'
      | 'quietHoursEnd'
      | 'filterYouTube'
      | 'allowedChannels'
      | 'blockedKeywords'
      | 'blockedDomains'
      | 'perGameBudgets'
      | 'habitCheckpoints'
      | 'osHealth'
    >
  >
): Promise<CloudManagedDevice> {
  const docPath = `users/${uid}/devices/${device.deviceId}`;
  const normalized = normalizeDeviceDefaults(device);
  const nextVersion = (normalized.policyVersion || 1) + 1;

  const isLockOnly =
    Object.keys(patch).length === 1 && typeof patch.appLocked === 'boolean';

  const fullMergedPayload = isLockOnly
    ? {
        appLocked: patch.appLocked,
        policyVersion: nextVersion,
        updatedAt: serverTimestamp(),
      }
    : {
        nickname: patch.nickname ?? normalized.nickname,
        mode: patch.mode ?? normalized.mode,
        ageBracket: patch.ageBracket ?? normalized.ageBracket,
        provisioningTier: patch.provisioningTier ?? normalized.provisioningTier,
        habitTemplate: patch.habitTemplate ?? normalized.habitTemplate,
        pairingExpiresAt: patch.pairingExpiresAt ?? normalized.pairingExpiresAt,
        policyVersion: nextVersion,
        appLocked: patch.appLocked ?? normalized.appLocked,
        dailyLimitMinutes: patch.dailyLimitMinutes ?? normalized.dailyLimitMinutes,
        stepDownMinutesPerDay: patch.stepDownMinutesPerDay ?? normalized.stepDownMinutesPerDay,
        earnedBonusMinutesToday:
          patch.earnedBonusMinutesToday ?? normalized.earnedBonusMinutesToday,
        bedtimeStart: patch.bedtimeStart ?? normalized.bedtimeStart,
        quietHoursEnd: patch.quietHoursEnd ?? normalized.quietHoursEnd,
        filterYouTube: patch.filterYouTube ?? normalized.filterYouTube,
        allowedChannels: patch.allowedChannels ?? normalized.allowedChannels,
        blockedKeywords: patch.blockedKeywords ?? normalized.blockedKeywords,
        blockedDomains: patch.blockedDomains ?? normalized.blockedDomains,
        perGameBudgets: (patch.perGameBudgets ?? normalized.perGameBudgets).slice(0, 25),
        habitCheckpoints: (patch.habitCheckpoints ?? normalized.habitCheckpoints).slice(0, 15),
        osHealth: patch.osHealth ?? normalized.osHealth,
        updatedAt: serverTimestamp(),
      };

  try {
    await updateDoc(doc(db, 'users', uid, 'devices', device.deviceId), fullMergedPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }

  const merged: CloudManagedDevice = {
    ...normalized,
    ...patch,
    policyVersion: nextVersion,
    createdAt: device.createdAt ?? null,
    updatedAt: device.updatedAt ?? null,
  };
  await syncDeviceToRelay('upsert', merged);
  return merged;
}

export async function deleteManagedDevice(uid: string, deviceId: string): Promise<void> {
  const docPath = `users/${uid}/devices/${deviceId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'devices', deviceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
  await syncDeviceToRelay('delete', { deviceId });
}
