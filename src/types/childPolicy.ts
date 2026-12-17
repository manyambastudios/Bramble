/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Shared Signed PolicyBundle & Offline Local Cache Helpers for Bramble Child
 */

import type {
  ChildAgeBracket,
  GameCategoryTag,
  HabitTemplateId,
  OsHealthStatus,
  ProvisioningTier,
} from '../firebase';

export interface ChildGameBudget {
  packageName: string;
  label: string;
  categoryTag: GameCategoryTag;
  dailyLimitMinutes: number;
  blocked: boolean;
}

export interface ChildHabitCheckpoint {
  id: string;
  title: string;
  bonusMinutes: number;
  completedToday: boolean;
  approvedToday: boolean;
}

export interface ChildAppUsage {
  packageName: string;
  label: string;
  categoryTag: string;
  minutesUsed: number;
  blockedAttempts: number;
}

export interface ChildUsageSummary {
  dateKey: string;
  totalActiveMinutes: number;
  blockedAttemptsCount: number;
  habitBonusEarnedMinutes: number;
  appUsages: ChildAppUsage[];
  updatedAtIso: string;
}

export interface DiscoveredGameApp {
  packageName: string;
  label: string;
  isSystemGame: boolean;
}

export interface SignedPolicyBundle {
  deviceId: string;
  nickname: string;
  mode: 'kids' | 'teen';
  ageBracket: ChildAgeBracket;
  provisioningTier: ProvisioningTier;
  habitTemplate: HabitTemplateId;
  policyVersion: number;
  signature: string;
  appLocked: boolean;
  dailyLimitMinutes: number;
  effectiveDailyLimitMinutes: number;
  stepDownMinutesPerDay: number;
  earnedBonusMinutesToday: number;
  bedtimeStart: string;
  quietHoursEnd: string;
  filterYouTube: boolean;
  allowedChannels: string[];
  blockedKeywords: string[];
  blockedDomains: string[];
  perGameBudgets: ChildGameBudget[];
  habitCheckpoints: ChildHabitCheckpoint[];
  osHealth: OsHealthStatus;
  latestUsageSummary?: ChildUsageSummary | null;
  discoveredApps?: DiscoveredGameApp[];
  updatedAtIso?: string;
}

const PAIR_TOKEN_KEYS = [
  'bramble_child_pair_token',
  'bramble_kids_pair_token',
  'bramble_teen_pair_token',
];

const POLICY_CACHE_KEY = 'bramble_signed_policy_cache_v1';
const GAME_USAGE_CACHE_KEY = 'bramble_game_usage_today_v1';

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadChildPairToken(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const urlPair = params.get('pair')?.trim();
  if (urlPair) {
    saveChildPairToken(urlPair);
    return urlPair;
  }
  for (const key of PAIR_TOKEN_KEYS) {
    try {
      const val = localStorage.getItem(key);
      if (val && val.trim()) return val.trim();
    } catch {
      // ignore storage errors
    }
  }
  return '';
}

export function saveChildPairToken(token: string): void {
  const clean = token.trim();
  if (!clean) return;
  for (const key of PAIR_TOKEN_KEYS) {
    try {
      localStorage.setItem(key, clean);
    } catch {
      // ignore storage errors
    }
  }
}

export function clearChildPairToken(): void {
  for (const key of PAIR_TOKEN_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

export function saveCachedChildPolicy(policy: SignedPolicyBundle): void {
  try {
    localStorage.setItem(POLICY_CACHE_KEY, JSON.stringify(policy));
  } catch {
    // ignore storage errors
  }
}

export function loadCachedChildPolicy(): SignedPolicyBundle | null {
  try {
    const raw = localStorage.getItem(POLICY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SignedPolicyBundle;
    return parsed && parsed.deviceId ? parsed : null;
  } catch {
    return null;
  }
}

export function parseEnrollmentInput(raw: string): { code?: string; token?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  if (trimmed.toLowerCase().startsWith('bramble://')) {
    try {
      const normalized = trimmed.replace(/^bramble:\/\//i, 'https://bramble.local/');
      const url = new URL(normalized);
      const token = url.searchParams.get('token')?.trim();
      const code = url.searchParams.get('code')?.trim().toUpperCase();
      return { token: token || undefined, code: code || undefined };
    } catch {
      return {};
    }
  }
  if (trimmed.startsWith('pair_')) {
    return { token: trimmed };
  }
  return { code: trimmed.toUpperCase() };
}

export function loadLocalGameMinutesToday(): Record<string, number> {
  try {
    const raw = localStorage.getItem(GAME_USAGE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { date: string; byPackage: Record<string, number> };
    if (parsed.date !== getTodayDateKey()) return {};
    return parsed.byPackage || {};
  } catch {
    return {};
  }
}

export function saveLocalGameMinutesToday(byPackage: Record<string, number>): void {
  try {
    localStorage.setItem(
      GAME_USAGE_CACHE_KEY,
      JSON.stringify({ date: getTodayDateKey(), byPackage })
    );
  } catch {
    // ignore
  }
}
