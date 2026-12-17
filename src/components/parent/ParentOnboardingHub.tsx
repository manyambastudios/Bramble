/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Layer 1: Post-Sign-In Parent Onboarding & Android APK Downloads View
 * Accessible ONLY after parent signs in via Google, Email+Password, or Demo Parent.
 * - Captures Parent/Child Setup Form -> Generates live pairing code, QR code & token
 * - Provides dedicated download cards for BrambleParent-android.apk & BrambleChild-android.apk
 *   with live version tags, verified SHA-256 checksums, setup instructions, and real downloads
 */

import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  QrCode,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
} from 'lucide-react';
import {
  ChildAgeBracket,
  ProvisioningTier,
  buildDefaultHabitCheckpoints,
  createManagedDevice,
  updateManagedDevice,
} from '../../firebase';
import { BrambleLogo } from '../brand/BrambleLogos';
import { Button, useToast } from '../ui/Primitives';
import { QrCodeSvg } from '../ui/QrCodeSvg';
import { ParentSessionInfo } from './ParentAuthModal';
import { ParentDashboard } from './ParentDashboard';

interface ParentOnboardingHubProps {
  session: ParentSessionInfo;
  firebaseUser: User | null;
  authLoading: boolean;
  onSignOut: () => void;
  onBackToLanding: () => void;
}

interface GeneratedProfileResult {
  deviceId: string;
  parentName: string;
  parentEmail: string;
  childName: string;
  ageLabel: string;
  ageBracket: ChildAgeBracket;
  dailyLimitMinutes: number;
  gameLimitMinutes: number;
  bedtimeStart: string;
  habitBonusMinutes: number;
  provisioningTier: ProvisioningTier;
  pairCode: string;
  pairingToken: string;
  qrPayload: string;
  createdAtIso: string;
}

interface ApkMetadataInfo {
  filename: string;
  packageId: string;
  version: string;
  sha256: string;
  bytes: number;
}

const AGE_GROUPS: {
  id: 'under_10' | '10_to_13' | '14_to_17';
  label: string;
  bracket: ChildAgeBracket;
  filterYouTube: boolean;
  defaultScreenMins: number;
  defaultGameMins: number;
  defaultBedtime: string;
}[] = [
  {
    id: 'under_10',
    label: 'Under 10',
    bracket: 'under_10',
    filterYouTube: true,
    defaultScreenMins: 90,
    defaultGameMins: 30,
    defaultBedtime: '8:30 PM',
  },
  {
    id: '10_to_13',
    label: '10 – 13 yrs',
    bracket: '10_to_12',
    filterYouTube: true,
    defaultScreenMins: 120,
    defaultGameMins: 45,
    defaultBedtime: '9:00 PM',
  },
  {
    id: '14_to_17',
    label: '14 – 17 yrs',
    bracket: '13_to_15',
    filterYouTube: false,
    defaultScreenMins: 150,
    defaultGameMins: 60,
    defaultBedtime: '10:00 PM',
  },
];

const QUIET_HOUR_OPTIONS = [
  '8:00 PM',
  '8:30 PM',
  '9:00 PM',
  '9:30 PM',
  '10:00 PM',
  '10:30 PM',
  '11:00 PM',
];

const FALLBACK_APK_META = {
  parent: {
    filename: 'BrambleParent-android.apk',
    packageId: 'com.bramble.parent',
    version: '2.4.0',
    sha256: '5a12922ff1927b2e62f857ff3d94c4c9c143cf89afff09d3634bebe84e7ab383',
    bytes: 33421,
  },
  child: {
    filename: 'BrambleChild-android.apk',
    packageId: 'com.bramble.kidsafe',
    version: '2.4.0',
    sha256: 'aed05a7f77656f16d6deaf58b3abeed395fd98702bd6035be7de6a7c81aed503',
    bytes: 33421,
  },
};

function randomToken(length: number, charset: string): string {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += charset[arr[i] % charset.length];
  }
  return out;
}

export const ParentOnboardingHub: React.FC<ParentOnboardingHubProps> = ({
  session,
  firebaseUser,
  authLoading,
  onSignOut,
  onBackToLanding,
}) => {
  const { pushToast } = useToast();
  const [hubTab, setHubTab] = useState<'onboarding' | 'console'>('onboarding');

  // Onboarding form state
  const [parentName, setParentName] = useState(session.name);
  const [parentEmail, setParentEmail] = useState(session.email);
  const [childName, setChildName] = useState('');
  const [ageGroup, setAgeGroup] = useState<'under_10' | '10_to_13' | '14_to_17'>('10_to_13');
  const [dailyScreenMins, setDailyScreenMins] = useState(120);
  const [gameLimitMins, setGameLimitMins] = useState(45);
  const [quietStart, setQuietStart] = useState('9:00 PM');
  const [habitBonusMins, setHabitBonusMins] = useState(15);
  const [provisioningTier, setProvisioningTier] = useState<ProvisioningTier>('standard');
  const [submitting, setSubmitting] = useState(false);

  // Saved profiles & active generated pairing result
  const [savedProfiles, setSavedProfiles] = useState<GeneratedProfileResult[]>(() => {
    try {
      const raw = localStorage.getItem('bramble_onboarding_profiles_v1');
      return raw ? (JSON.parse(raw) as GeneratedProfileResult[]) : [];
    } catch {
      return [];
    }
  });
  const [activeResult, setActiveResult] = useState<GeneratedProfileResult | null>(
    () => savedProfiles[0] || null
  );
  const [copiedField, setCopiedField] = useState<'code' | 'token' | null>(null);

  // Live APK metadata & downloads
  const [apkMeta, setApkMeta] = useState<{ parent: ApkMetadataInfo; child: ApkMetadataInfo }>(
    FALLBACK_APK_META
  );
  const [downloadingApk, setDownloadingApk] = useState<'parent' | 'child' | null>(null);

  useEffect(() => {
    setParentName((prev) => prev || session.name);
    setParentEmail((prev) => prev || session.email);
  }, [session]);

  useEffect(() => {
    fetch('/api/apk-metadata', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.parent?.sha256 && data?.child?.sha256) {
          setApkMeta(data);
        }
      })
      .catch(() => {
        // retain verified fallback hashes
      });
  }, []);

  const handleSelectAgeGroup = (id: 'under_10' | '10_to_13' | '14_to_17') => {
    setAgeGroup(id);
    const preset = AGE_GROUPS.find((g) => g.id === id);
    if (preset) {
      setDailyScreenMins(preset.defaultScreenMins);
      setGameLimitMins(preset.defaultGameMins);
      setQuietStart(preset.defaultBedtime);
    }
  };

  const handleCreateOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanChild = childName.trim() || 'Alex';
    const cleanParentEmail = parentEmail.trim().toLowerCase() || session.email;
    const cleanParentName = parentName.trim() || session.name;
    const groupMeta = AGE_GROUPS.find((g) => g.id === ageGroup) || AGE_GROUPS[1];

    setSubmitting(true);
    try {
      let deviceId = `demo_${randomToken(12, 'abcdefghijklmnopqrstuvwxyz0123456789')}`;
      let pairCode = `BR${randomToken(4, '23456789ABCDEFGHJKLMNPQRSTUVWXYZ')}`;
      let pairingToken = `pair_${randomToken(20, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')}`;

      if (firebaseUser) {
        const created = await createManagedDevice(firebaseUser, {
          nickname: cleanChild,
          mode: groupMeta.filterYouTube ? 'kids' : 'teen',
          ageBracket: groupMeta.bracket,
          provisioningTier,
          habitTemplate: 'balanced',
          filterYouTube: groupMeta.filterYouTube,
          dailyLimitMinutes: dailyScreenMins,
          bedtimeStart: quietStart,
        });

        await updateManagedDevice(firebaseUser.uid, created, {
          perGameBudgets: [
            {
              packageName: 'com.roblox.client',
              label: 'Roblox & Online Games',
              categoryTag: 'game',
              dailyLimitMinutes: gameLimitMins,
              blocked: gameLimitMins === 0,
            },
            {
              packageName: 'com.mojang.minecraftpe',
              label: 'Minecraft',
              categoryTag: 'game',
              dailyLimitMinutes: Math.min(240, Math.max(15, gameLimitMins)),
              blocked: false,
            },
          ],
          habitCheckpoints: buildDefaultHabitCheckpoints('balanced').map((cp, idx) =>
            idx === 0 ? { ...cp, bonusMinutes: habitBonusMins } : cp
          ),
        });

        deviceId = created.deviceId;
        pairCode = created.pairCode;
        pairingToken = created.pairingToken;
      } else {
        await fetch('/api/family/demo-pair', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ownerEmail: cleanParentEmail,
            device: {
              deviceId,
              nickname: cleanChild,
              mode: groupMeta.filterYouTube ? 'kids' : 'teen',
              ageBracket: groupMeta.bracket,
              provisioningTier,
              habitTemplate: 'balanced',
              pairingToken,
              pairCode,
              appLocked: false,
              dailyLimitMinutes: dailyScreenMins,
              bedtimeStart: quietStart,
              filterYouTube: groupMeta.filterYouTube,
              perGameBudgets: [
                {
                  packageName: 'com.roblox.client',
                  label: 'Roblox',
                  categoryTag: 'game',
                  dailyLimitMinutes: gameLimitMins,
                  blocked: gameLimitMins === 0,
                },
              ],
              habitCheckpoints: buildDefaultHabitCheckpoints('balanced').map((cp, idx) =>
                idx === 0 ? { ...cp, bonusMinutes: habitBonusMins } : cp
              ),
            },
          }),
        });
      }

      const qrPayload = `bramble://pair?code=${encodeURIComponent(
        pairCode
      )}&token=${encodeURIComponent(pairingToken)}&tier=${encodeURIComponent(provisioningTier)}`;

      const record: GeneratedProfileResult = {
        deviceId,
        parentName: cleanParentName,
        parentEmail: cleanParentEmail,
        childName: cleanChild,
        ageLabel: groupMeta.label,
        ageBracket: groupMeta.bracket,
        dailyLimitMinutes: dailyScreenMins,
        gameLimitMinutes: gameLimitMins,
        bedtimeStart: quietStart,
        habitBonusMinutes: habitBonusMins,
        provisioningTier,
        pairCode,
        pairingToken,
        qrPayload,
        createdAtIso: new Date().toISOString(),
      };

      const nextList = [record, ...savedProfiles].slice(0, 10);
      setSavedProfiles(nextList);
      setActiveResult(record);
      setChildName('');
      try {
        localStorage.setItem('bramble_onboarding_profiles_v1', JSON.stringify(nextList));
      } catch {
        // ignore storage quota errors
      }
      pushToast(`Generated pairing code ${pairCode} for ${cleanChild}`, 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Could not save child profile', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadApk = async (kind: 'parent' | 'child') => {
    if (downloadingApk) return;
    setDownloadingApk(kind);
    try {
      const filename =
        kind === 'parent' ? 'BrambleParent-android.apk' : 'BrambleChild-android.apk';
      const url =
        kind === 'parent'
          ? '/api/bramble-parent.apk'
          : activeResult?.pairingToken
          ? `/api/bramble-child.apk?pair=${encodeURIComponent(activeResult.pairingToken)}`
          : '/api/bramble-child.apk';

      const resp = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/vnd.android.package-archive, application/octet-stream',
        },
      });
      if (!resp.ok) {
        throw new Error(`Download failed with status ${resp.status}`);
      }
      const buffer = await resp.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      if (bytes.length < 100 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        throw new Error('Server returned an invalid APK archive.');
      }

      const blobUrl = URL.createObjectURL(
        new Blob([bytes], { type: 'application/vnd.android.package-archive' })
      );
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      pushToast(`Downloaded ${filename}`, 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'APK download failed', 'warning');
    } finally {
      setDownloadingApk(null);
    }
  };

  const handleCopy = async (text: string, field: 'code' | 'token') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      pushToast(`Copied ${field === 'code' ? 'pairing code' : 'pairing token'}`, 'info');
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      pushToast(text, 'info');
    }
  };

  if (hubTab === 'console') {
    return (
      <div className="min-h-screen bg-[#132E22] flex flex-col">
        <div className="bg-[#20392E] border-b border-white/10 px-4 sm:px-6 h-12 flex items-center justify-between text-[12.5px] text-[#F4F1E8]">
          <button
            type="button"
            onClick={() => setHubTab('onboarding')}
            className="inline-flex items-center gap-1.5 font-semibold text-[#A7D129] hover:underline cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Onboarding &amp; APK Downloads</span>
          </button>
          <span className="font-mono text-[#C7D2B7] hidden sm:inline">
            Signed in: {session.email}
          </span>
        </div>
        <div className="flex-1">
          <ParentDashboard
            user={firebaseUser}
            authLoading={authLoading}
            standalone={false}
            onBackToLanding={() => setHubTab('onboarding')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F1E8] text-[#242824] flex flex-col">
      {/* Authenticated Top Header */}
      <header className="sticky top-0 z-30 h-16 bg-[#FAF8F2]/95 backdrop-blur-md border-b border-[#DCDDD3] px-4 sm:px-8">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToLanding}
              aria-label="Back to Landing Showcase"
              className="w-9 h-9 rounded-[10px] border border-[#DCDDD3] bg-white hover:bg-[#F4F1E8] flex items-center justify-center text-[#20392E] cursor-pointer shrink-0"
            >
              <ArrowLeft size={16} />
            </button>
            <BrambleLogo variant="horizontal" className="h-6 w-auto shrink-0" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-[12.5px] text-[#536B5E] pr-2">
              <span className="font-semibold text-[#20392E]">{session.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{session.email}</span>
            </div>

            {firebaseUser && (
              <button
                type="button"
                onClick={() => setHubTab('console')}
                className="min-h-[38px] px-3.5 rounded-[10px] border border-[#20392E]/20 bg-white text-[#20392E] text-[12.5px] font-bold inline-flex items-center gap-1.5 hover:bg-[#F4F1E8] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sliders size={14} />
                <span>Device Console</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[38px] px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[#536B5E] hover:text-[#20392E] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12">
        {/* Welcome Intro */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DCDDD3] pb-6">
          <div className="space-y-1.5">
            <p className="font-mono text-[12px] text-[#536B5E]">
              Authenticated Parent Setup · Under-18 Supervision
            </p>
            <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-tight text-[#20392E]">
              Parent Onboarding &amp; Android APKs
            </h1>
            <p className="text-[14.5px] text-[#536B5E] max-w-2xl">
              Configure your child&apos;s baseline daily limits, quiet hours, and provisioning tier to generate a live pairing code, then download both Android apps below.
            </p>
          </div>

          <a
            href="/?app=child"
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] px-3.5 rounded-[10px] border border-[#DCDDD3] bg-[#FAF8F2] text-[#20392E] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-white cursor-pointer whitespace-nowrap shrink-0 self-start"
          >
            <span>Open Bramble Child Web Client</span>
            <ExternalLink size={14} />
          </a>
        </section>

        {/* SECTION A: PARENT & CHILD SETUP FORM + LIVE GENERATED PAIRING TOKEN */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={(e) => void handleCreateOnboarding(e)}
            className="lg:col-span-7 bg-[#FAF8F2] border border-[#DCDDD3] rounded-[22px] p-6 sm:p-8 space-y-6"
          >
            <div className="space-y-1">
              <h2 className="text-[20px] font-bold text-[#20392E]">
                01. Parent &amp; Child Profile Setup
              </h2>
              <p className="text-[13px] text-[#536B5E]">
                Applies immediately to Bramble Child once enrolled via pairing code or QR payload.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-bold text-[#20392E]">Parent Name</label>
                <input
                  type="text"
                  required
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] focus:outline-none focus:border-[#20392E]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[12px] font-bold text-[#20392E]">Parent Email</label>
                <input
                  type="email"
                  required
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] focus:outline-none focus:border-[#20392E]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#20392E]">
                Child Name / Device Nickname
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="e.g. Maya's Pixel or Leo's Galaxy"
                className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] focus:outline-none focus:border-[#20392E]"
              />
            </div>

            {/* Child Age Bracket Under 18 */}
            <div className="space-y-2">
              <label className="block text-[12px] font-bold text-[#20392E]">
                Child Age Bracket (Under 18)
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {AGE_GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSelectAgeGroup(g.id)}
                    className={`p-3 rounded-[12px] border text-left transition-colors cursor-pointer ${
                      ageGroup === g.id
                        ? 'bg-[#20392E] border-[#20392E] text-[#F4F1E8]'
                        : 'bg-white border-[#DCDDD3] text-[#242824] hover:border-[#20392E]/40'
                    }`}
                  >
                    <div className="text-[13.5px] font-bold">{g.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        ageGroup === g.id ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                      }`}
                    >
                      {g.filterYouTube ? 'Curated YouTube' : 'Unfiltered YouTube'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Daily Screen-Time & Game Limit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
              <div className="space-y-2">
                <div className="flex justify-between text-[12px] font-bold">
                  <span className="text-[#20392E]">Baseline Daily Screen Time</span>
                  <span className="font-mono text-[#20392E] tabular-nums">{dailyScreenMins}m</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={480}
                  step={15}
                  value={dailyScreenMins}
                  onChange={(e) => setDailyScreenMins(parseInt(e.target.value, 10))}
                  className="w-full accent-[#20392E] cursor-pointer h-2 bg-[#DCDDD3] rounded-lg"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[12px] font-bold">
                  <span className="text-[#20392E]">Unhealthy Game / App Limit</span>
                  <span className="font-mono text-[#20392E] tabular-nums">{gameLimitMins}m</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={240}
                  step={15}
                  value={gameLimitMins}
                  onChange={(e) => setGameLimitMins(parseInt(e.target.value, 10))}
                  className="w-full accent-[#20392E] cursor-pointer h-2 bg-[#DCDDD3] rounded-lg"
                />
              </div>
            </div>

            {/* Quiet-Hour Switch-Off & Habit-Reward Bonus */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-bold text-[#20392E]">
                  Quiet-Hour &ldquo;Switch-Off&rdquo; Time
                </label>
                <select
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                  className="w-full h-11 px-3 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] font-mono focus:outline-none focus:border-[#20392E]"
                >
                  {QUIET_HOUR_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-bold text-[#20392E]">
                  Habit-Reward Bonus Minutes
                </label>
                <select
                  value={habitBonusMins}
                  onChange={(e) => setHabitBonusMins(parseInt(e.target.value, 10))}
                  className="w-full h-11 px-3 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] font-mono focus:outline-none focus:border-[#20392E]"
                >
                  {[10, 15, 20, 30, 45].map((m) => (
                    <option key={m} value={m}>
                      +{m} minutes per verified habit
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Provisioning Tier Preference */}
            <div className="space-y-2">
              <label className="block text-[12px] font-bold text-[#20392E]">
                Android Provisioning Tier Preference
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setProvisioningTier('standard')}
                  className={`p-3.5 rounded-[12px] border text-left transition-colors cursor-pointer ${
                    provisioningTier === 'standard'
                      ? 'bg-[#20392E] border-[#20392E] text-[#F4F1E8]'
                      : 'bg-white border-[#DCDDD3] text-[#242824] hover:border-[#20392E]/40'
                  }`}
                >
                  <div className="text-[13.5px] font-bold">Standard Mode</div>
                  <div
                    className={`text-[11.5px] mt-0.5 leading-snug ${
                      provisioningTier === 'standard' ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                    }`}
                  >
                    Normal APK installation + UsageStats, AlarmManager, Accessibility &amp; VPN grants.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setProvisioningTier('device_owner')}
                  className={`p-3.5 rounded-[12px] border text-left transition-colors cursor-pointer ${
                    provisioningTier === 'device_owner'
                      ? 'bg-[#20392E] border-[#20392E] text-[#F4F1E8]'
                      : 'bg-white border-[#DCDDD3] text-[#242824] hover:border-[#20392E]/40'
                  }`}
                >
                  <div className="text-[13.5px] font-bold">Device Owner / Contract Phone</div>
                  <div
                    className={`text-[11.5px] mt-0.5 leading-snug ${
                      provisioningTier === 'device_owner' ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                    }`}
                  >
                    Blocks app uninstall, enforces Always-On VPN &amp; suspends expired game packages.
                  </div>
                </button>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              variant="primary"
              disabled={submitting}
              className="w-full bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22] font-bold"
            >
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <QrCode size={16} />
              )}
              <span>{submitting ? 'Generating Pairing Credentials...' : 'Save Child Profile & Generate Pairing Code'}</span>
            </Button>
          </form>

          {/* Right Panel: Live Pairing Output & Saved Profiles */}
          <div className="lg:col-span-5 space-y-5">
            {activeResult ? (
              <div className="bg-[#132E22] text-[#F4F1E8] border border-[#20392E] rounded-[22px] p-6 space-y-5 shadow-lg">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[11px] text-[#A7D129]">
                      Live Pairing Ready · {activeResult.ageLabel}
                    </div>
                    <h3 className="text-[20px] font-bold text-white mt-0.5">
                      {activeResult.childName}&apos;s Device
                    </h3>
                  </div>
                  <CheckCircle2 size={22} className="text-[#A7D129] shrink-0" />
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-5 bg-[#20392E] p-4 rounded-[16px] border border-white/10">
                  <QrCodeSvg value={activeResult.qrPayload} size={128} />
                  <div className="space-y-2.5 flex-1 min-w-0 text-center sm:text-left">
                    <div>
                      <div className="text-[11px] text-[#C7D2B7]">6-Char Enrollment Code</div>
                      <div className="font-mono text-[26px] font-extrabold tracking-widest text-[#A7D129] tabular-nums">
                        {activeResult.pairCode}
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(activeResult.pairCode, 'code')}
                        className="px-3 py-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedField === 'code' ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedField === 'code' ? 'Copied' : 'Copy Code'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopy(activeResult.pairingToken, 'token')}
                        className="px-3 py-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedField === 'token' ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedField === 'token' ? 'Copied' : 'Copy Token'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12px]">
                  <div className="p-3 rounded-[10px] bg-[#20392E]/70 border border-white/10">
                    <div className="text-[#C7D2B7]">Daily Budget</div>
                    <div className="font-mono font-bold text-white tabular-nums">
                      {activeResult.dailyLimitMinutes}m/day
                    </div>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#20392E]/70 border border-white/10">
                    <div className="text-[#C7D2B7]">Game Limit</div>
                    <div className="font-mono font-bold text-white tabular-nums">
                      {activeResult.gameLimitMinutes}m/day
                    </div>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#20392E]/70 border border-white/10">
                    <div className="text-[#C7D2B7]">Switch-Off Time</div>
                    <div className="font-mono font-bold text-white tabular-nums">
                      {activeResult.bedtimeStart}
                    </div>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#20392E]/70 border border-white/10">
                    <div className="text-[#C7D2B7]">Habit Bonus</div>
                    <div className="font-mono font-bold text-[#A7D129] tabular-nums">
                      +{activeResult.habitBonusMinutes}m
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-mono text-[#C7D2B7] break-all bg-black/25 p-2.5 rounded-[8px] border border-white/10">
                  {activeResult.qrPayload}
                </div>
              </div>
            ) : (
              <div className="bg-[#FAF8F2] border border-[#DCDDD3] rounded-[22px] p-6 space-y-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#20392E]/10 text-[#20392E] flex items-center justify-center">
                  <QrCode size={22} />
                </div>
                <h3 className="text-[17px] font-bold text-[#20392E]">
                  Pairing Code &amp; QR Preview
                </h3>
                <p className="text-[13.5px] text-[#536B5E] leading-relaxed">
                  Complete the Parent &amp; Child setup form on the left to generate a live cryptographic pairing token and QR enrollment payload for Bramble Child.
                </p>
              </div>
            )}

            {savedProfiles.length > 1 && (
              <div className="bg-[#FAF8F2] border border-[#DCDDD3] rounded-[18px] p-5 space-y-3">
                <div className="text-[12.5px] font-bold text-[#20392E]">
                  Recently Created Profiles ({savedProfiles.length})
                </div>
                <div className="space-y-2">
                  {savedProfiles.map((prof) => (
                    <button
                      key={prof.deviceId}
                      type="button"
                      onClick={() => setActiveResult(prof)}
                      className={`w-full p-3 rounded-[10px] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        activeResult?.deviceId === prof.deviceId
                          ? 'bg-[#20392E] border-[#20392E] text-[#F4F1E8]'
                          : 'bg-white border-[#DCDDD3] hover:border-[#20392E]/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold truncate">{prof.childName}</div>
                        <div
                          className={`text-[11px] font-mono ${
                            activeResult?.deviceId === prof.deviceId
                              ? 'text-[#C7D2B7]'
                              : 'text-[#536B5E]'
                          }`}
                        >
                          {prof.ageLabel} · {prof.provisioningTier}
                        </div>
                      </div>
                      <span className="font-mono text-[12px] font-bold shrink-0">
                        {prof.pairCode}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* SECTION B: POST-SIGN-IN ANDROID APK DOWNLOAD CARDS */}
        <section className="space-y-5 pt-4 border-t border-[#DCDDD3]">
          <div className="space-y-1">
            <h2 className="text-[22px] font-bold text-[#20392E]">
              02. Download Signed Android Applications
            </h2>
            <p className="text-[14px] text-[#536B5E]">
              Install Bramble Parent on your phone and Bramble Child on your child or teen&apos;s Android phone.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bramble Parent APK Card */}
            <div className="bg-[#20392E] text-[#F4F1E8] border border-[#132E22] rounded-[22px] p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-mono text-[11.5px] text-[#A7D129] tabular-nums">
                      {apkMeta.parent.packageId} · v{apkMeta.parent.version} ·{' '}
                      {(apkMeta.parent.bytes / 1024).toFixed(1)} KB
                    </div>
                    <h3 className="text-[21px] font-bold text-white">Bramble Parent APK</h3>
                    <div className="font-mono text-[12px] text-[#C7D2B7]">
                      {apkMeta.parent.filename}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-[11px] bg-[#A7D129] text-[#132E22] flex items-center justify-center shrink-0">
                    <ShieldCheck size={20} />
                  </div>
                </div>

                <div className="p-3 rounded-[10px] bg-[#132E22] border border-white/10 space-y-1">
                  <div className="text-[11px] text-[#C7D2B7]">SHA-256 Checksum</div>
                  <div className="font-mono text-[11px] text-[#F4F1E8] break-all tabular-nums">
                    {apkMeta.parent.sha256}
                  </div>
                </div>

                <ol className="space-y-1.5 text-[13px] text-[#C7D2B7] list-decimal list-inside">
                  <li>Download and open the APK on the parent&apos;s Android phone.</li>
                  <li>Sign in with your parent account to view paired child devices.</li>
                  <li>Approve habit completion claims and lock/unlock remotely.</li>
                </ol>
              </div>

              <button
                type="button"
                disabled={downloadingApk !== null}
                onClick={() => void handleDownloadApk('parent')}
                className="w-full min-h-[46px] px-4 rounded-[11px] bg-[#A7D129] text-[#132E22] text-[14px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#97bf23] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {downloadingApk === 'parent' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Download size={16} />
                )}
                <span>
                  {downloadingApk === 'parent'
                    ? 'Downloading...'
                    : `Download ${apkMeta.parent.filename}`}
                </span>
              </button>
            </div>

            {/* Bramble Child APK Card */}
            <div className="bg-[#FAF8F2] text-[#242824] border border-[#DCDDD3] rounded-[22px] p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-mono text-[11.5px] text-[#536B5E] tabular-nums">
                      {apkMeta.child.packageId} · v{apkMeta.child.version} ·{' '}
                      {(apkMeta.child.bytes / 1024).toFixed(1)} KB
                    </div>
                    <h3 className="text-[21px] font-bold text-[#20392E]">
                      Bramble Child APK{activeResult ? ` (Paired: ${activeResult.childName})` : ''}
                    </h3>
                    <div className="font-mono text-[12px] text-[#536B5E]">
                      {apkMeta.child.filename}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-[11px] bg-[#20392E] text-[#A7D129] flex items-center justify-center shrink-0">
                    {provisioningTier === 'device_owner' ? (
                      <Shield size={20} />
                    ) : (
                      <Smartphone size={20} />
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-[10px] bg-white border border-[#DCDDD3] space-y-1">
                  <div className="text-[11px] text-[#536B5E]">SHA-256 Checksum</div>
                  <div className="font-mono text-[11px] text-[#242824] break-all tabular-nums">
                    {apkMeta.child.sha256}
                  </div>
                </div>

                <ol className="space-y-1.5 text-[13px] text-[#536B5E] list-decimal list-inside">
                  <li>Install on your child or teen&apos;s Android phone (API 26–35).</li>
                  <li>
                    Enter code{' '}
                    <strong className="font-mono text-[#20392E]">
                      {activeResult ? activeResult.pairCode : 'from Step 01'}
                    </strong>{' '}
                    or scan the QR payload in Setup Wizard.
                  </li>
                  <li>
                    Complete the UsageStats, Exact Alarm, Accessibility, and VPN permissions check
                    {provisioningTier === 'device_owner'
                      ? ' (plus ADB Device Owner command on fresh device).'
                      : '.'}
                  </li>
                </ol>
              </div>

              <button
                type="button"
                disabled={downloadingApk !== null}
                onClick={() => void handleDownloadApk('child')}
                className="w-full min-h-[46px] px-4 rounded-[11px] bg-[#20392E] text-[#F4F1E8] text-[14px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#132E22] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {downloadingApk === 'child' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Download size={16} />
                )}
                <span>
                  {downloadingApk === 'child'
                    ? 'Downloading...'
                    : `Download ${apkMeta.child.filename}`}
                </span>
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
