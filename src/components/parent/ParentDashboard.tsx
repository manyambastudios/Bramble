/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Parent Command Center (BrambleParent.apk & Web Console)
 * - Firebase Google Sign-In authentication
 * - Unified Under-18 Child Profile Creation (Age Brackets, Standard vs Device Owner Tier, Habit Template)
 * - QR Code (bramble://pair) & 6-Char Pairing + Paired BrambleChild.apk / Android Studio ZIP
 * - Live OS Mechanism Health Matrix (UsageStats, AlarmManager, Accessibility, VpnService, Device Owner, Battery)
 * - Per-Game Budgets & Instant Game Blocking + Screen Time Step-Down + Habit Reward Approvals
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  Clock,
  Copy,
  Gamepad2,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Tv,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ChildAgeBracket,
  CloudManagedDevice,
  GameCategoryTag,
  HabitCheckpoint,
  HabitTemplateId,
  PerGameBudget,
  ProvisioningTier,
  UsageEventSummary,
  ageBracketDefaults,
  createManagedDevice,
  deleteManagedDevice,
  normalizeDeviceDefaults,
  saveUsageSummary,
  signInParentWithGoogle,
  signOutParent,
  subscribeDeviceUsageSummaries,
  subscribeParentDevices,
  syncDeviceToRelay,
  updateManagedDevice,
} from '../../firebase';
import { SignedPolicyBundle } from '../../types/childPolicy';
import { BrambleLogo } from '../brand/BrambleLogos';
import {
  AndroidChildApkDownloadButton,
  AndroidParentApkDownloadButton,
  AndroidProjectDownloadButton,
  AndroidTeenApkDownloadButton,
} from '../pwa/PWAInstallControls';
import { Button, useToast } from '../ui/Primitives';
import { QrCodeSvg } from '../ui/QrCodeSvg';

interface ParentDashboardProps {
  user: User | null;
  authLoading: boolean;
  standalone?: boolean;
  onBackToLanding?: () => void;
}

const AGE_BRACKETS: { id: ChildAgeBracket; label: string; hint: string }[] = [
  { id: 'under_10', label: 'Under 10 yrs', hint: 'Curated YouTube · 90m/day · 8:30 PM' },
  { id: '10_to_12', label: '10 – 12 yrs', hint: 'Curated YouTube · 120m/day · 9:00 PM' },
  { id: '13_to_15', label: '13 – 15 yrs', hint: 'Unfiltered YouTube · 150m/day · 10:00 PM' },
  { id: '16_to_17', label: '16 – 17 yrs', hint: 'Unfiltered YouTube · 180m/day · 10:30 PM' },
];

const HABIT_TEMPLATES: { id: HabitTemplateId; label: string; desc: string }[] = [
  { id: 'balanced', label: 'Balanced Daily Rhythm', desc: 'Homework & screen-free break bonuses' },
  { id: 'focus_withdrawal', label: 'Habit Withdrawal Plan', desc: 'Daily step-down + reading/sport unlocks' },
  { id: 'study_first', label: 'Study-First Checkpoints', desc: 'Unlock extra time after schoolwork' },
];

const BEDTIME_OPTIONS = ['8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM', '10:00 PM', '10:30 PM', '11:00 PM'];
const WAKE_OPTIONS = ['6:00 AM', '6:30 AM', '7:00 AM', '7:30 AM', '8:00 AM'];
const STEP_DOWN_OPTIONS = [0, 5, 10, 15];

function formatAgeBracket(b?: ChildAgeBracket): string {
  switch (b) {
    case 'under_10':
      return 'Under 10 yrs';
    case '10_to_12':
      return '10–12 yrs';
    case '13_to_15':
      return '13–15 yrs';
    case '16_to_17':
      return '16–17 yrs';
    default:
      return 'Under 18';
  }
}

const DEMO_PARENT_DEVICES: CloudManagedDevice[] = [
  {
    deviceId: 'demo_maya_pixel',
    ownerId: 'demo_parent',
    nickname: "Maya's Pixel",
    mode: 'kids',
    ageBracket: 'under_10',
    provisioningTier: 'standard',
    habitTemplate: 'balanced',
    pairingToken: 'pair_demo_maya_987654',
    pairCode: 'BR8492',
    appLocked: false,
    dailyLimitMinutes: 90,
    stepDownMinutesPerDay: 0,
    earnedBonusMinutesToday: 15,
    bedtimeStart: '8:30 PM',
    quietHoursEnd: '7:00 AM',
    filterYouTube: true,
    allowedChannels: ['Mark Rober', 'SciShow Kids', 'Nat Geo Kids', 'Kurzgesagt'],
    blockedKeywords: ['violence', 'fight', 'weapon'],
    blockedDomains: ['apkpure.com', 'apkmirror.com', 'aptoide.com'],
    perGameBudgets: [
      { packageName: 'com.roblox.client', label: 'Roblox', categoryTag: 'game', dailyLimitMinutes: 45, blocked: false },
      { packageName: 'com.mojang.minecraftpe', label: 'Minecraft', categoryTag: 'game', dailyLimitMinutes: 60, blocked: false },
    ],
    habitCheckpoints: [
      { id: 'hab_read_30', title: '30m offline book reading', bonusMinutes: 15, completedToday: true, approvedToday: true },
      { id: 'hab_offline_break', title: 'Take a 20m screen-free break', bonusMinutes: 10, completedToday: false, approvedToday: false },
    ],
    osHealth: {
      usageStatsGranted: true,
      exactAlarmGranted: true,
      accessibilityEnabled: true,
      vpnActive: true,
      deviceAdminOrOwnerActive: false,
      batteryExemptionGranted: true,
      lastHeartbeatAt: new Date().toISOString(),
    },
  },
  {
    deviceId: 'demo_sam_galaxy',
    ownerId: 'demo_parent',
    nickname: "Sam's Galaxy",
    mode: 'teen',
    ageBracket: '13_to_15',
    provisioningTier: 'device_owner',
    habitTemplate: 'balanced',
    pairingToken: 'pair_demo_sam_123456',
    pairCode: 'BR9124',
    appLocked: false,
    dailyLimitMinutes: 150,
    stepDownMinutesPerDay: 5,
    earnedBonusMinutesToday: 0,
    bedtimeStart: '10:00 PM',
    quietHoursEnd: '6:30 AM',
    filterYouTube: false,
    allowedChannels: [],
    blockedKeywords: [],
    blockedDomains: ['apkpure.com', 'apkmirror.com', 'aptoide.com'],
    perGameBudgets: [
      { packageName: 'com.supercell.brawlstars', label: 'Brawl Stars', categoryTag: 'high_distraction', dailyLimitMinutes: 30, blocked: false },
      { packageName: 'com.mojang.minecraftpe', label: 'Minecraft', categoryTag: 'game', dailyLimitMinutes: 60, blocked: false },
    ],
    habitCheckpoints: [
      { id: 'hab_homework_30', title: '30m focused homework or study', bonusMinutes: 20, completedToday: false, approvedToday: false },
      { id: 'hab_sport_45', title: '45m outdoor exercise or sport', bonusMinutes: 20, completedToday: false, approvedToday: false },
    ],
    osHealth: {
      usageStatsGranted: true,
      exactAlarmGranted: true,
      accessibilityEnabled: true,
      vpnActive: true,
      deviceAdminOrOwnerActive: true,
      batteryExemptionGranted: true,
      lastHeartbeatAt: new Date().toISOString(),
    },
  },
];

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  user,
  authLoading,
  standalone = false,
  onBackToLanding,
}) => {
  const { pushToast } = useToast();
  const [signingIn, setSigningIn] = useState(false);
  const [demoParentActive, setDemoParentActive] = useState(false);
  const [devices, setDevices] = useState<CloudManagedDevice[]>([]);
  const [loadingDevices, setLoadingDevices] = useState<boolean>(true);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'overview' | 'games' | 'time' | 'filters'>('overview');

  // Live relay telemetry & Firestore usage history
  const [relayPolicy, setRelayPolicy] = useState<SignedPolicyBundle | null>(null);
  const [refreshingTelemetry, setRefreshingTelemetry] = useState(false);
  const [usageHistory, setUsageHistory] = useState<UsageEventSummary[]>([]);

  // Add device modal state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [newAgeBracket, setNewAgeBracket] = useState<ChildAgeBracket>('10_to_12');
  const [newProvisioningTier, setNewProvisioningTier] = useState<ProvisioningTier>('standard');
  const [newHabitTemplate, setNewHabitTemplate] = useState<HabitTemplateId>('balanced');
  const [newFilterYouTube, setNewFilterYouTube] = useState<boolean>(true);
  const [creatingDevice, setCreatingDevice] = useState(false);

  // Per-device input states
  const [newChannelInput, setNewChannelInput] = useState('');
  const [newKeywordInput, setNewKeywordInput] = useState('');
  const [newDomainInput, setNewDomainInput] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [copiedUriId, setCopiedUriId] = useState<string | null>(null);

  // Add custom game/app budget form
  const [newGameLabel, setNewGameLabel] = useState('');
  const [newGamePackage, setNewGamePackage] = useState('');
  const [newGameCategory, setNewGameCategory] = useState<GameCategoryTag>('game');
  const [newGameMinutes, setNewGameMinutes] = useState<number>(45);

  // Add custom habit checkpoint form
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitBonus, setNewHabitBonus] = useState<number>(15);

  const isNativeParentApk =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('BrambleParentApp');

  useEffect(() => {
    if (!user) {
      if (!demoParentActive) {
        setDevices([]);
        setLoadingDevices(false);
      }
      return;
    }

    setLoadingDevices(true);
    const unsubscribe = subscribeParentDevices(
      user.uid,
      (list) => {
        setDevices(list);
        setLoadingDevices(false);
        list.forEach((dev) => {
          void syncDeviceToRelay('upsert', dev);
        });
        setSelectedDeviceId((prev) => {
          if (prev && list.some((d) => d.deviceId === prev)) return prev;
          return list[0]?.deviceId || '';
        });
      },
      (err) => {
        setLoadingDevices(false);
        pushToast(err.message || 'Could not load family devices', 'warning');
      }
    );

    return () => unsubscribe();
  }, [user, pushToast]);

  const rawSelected = devices.find((d) => d.deviceId === selectedDeviceId) || devices[0] || null;
  const selectedDevice = useMemo(
    () => (rawSelected ? normalizeDeviceDefaults(rawSelected) : null),
    [rawSelected]
  );

  // Subscribe to usage summaries subcollection for selected device
  useEffect(() => {
    if (!user || !selectedDevice?.deviceId) {
      setUsageHistory([]);
      return;
    }
    const unsub = subscribeDeviceUsageSummaries(user.uid, selectedDevice.deviceId, setUsageHistory);
    return () => unsub();
  }, [user, selectedDevice?.deviceId]);

  // Poll live relay state (OS health, child habit completion claims, game telemetry)
  const fetchRelayTelemetry = useCallback(async (token: string, showSpinner = false) => {
    if (!token) return;
    if (showSpinner) setRefreshingTelemetry(true);
    try {
      const resp = await fetch(`/api/device/policy?token=${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { paired?: boolean; policy?: SignedPolicyBundle };
      if (data.paired && data.policy) {
        setRelayPolicy(data.policy);
      }
    } catch {
      // ignore offline poll errors
    } finally {
      if (showSpinner) setRefreshingTelemetry(false);
    }
  }, []);

  useEffect(() => {
    const token = selectedDevice?.pairingToken;
    if (!token) {
      setRelayPolicy(null);
      return;
    }
    void fetchRelayTelemetry(token, false);
    const interval = setInterval(() => {
      void fetchRelayTelemetry(token, false);
    }, 8000);
    return () => clearInterval(interval);
  }, [selectedDevice?.pairingToken, fetchRelayTelemetry]);

  const handleAgeBracketSelect = (bracket: ChildAgeBracket) => {
    setNewAgeBracket(bracket);
    const defaults = ageBracketDefaults(bracket);
    setNewFilterYouTube(defaults.filterYouTube);
  };

  const handleGoogleLogin = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await signInParentWithGoogle();
      pushToast('Signed in to Bramble Parent Command Center', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!msg.includes('popup-closed-by-user')) {
        pushToast(msg, 'warning');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleCreateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!user && !demoParentActive) || creatingDevice) return;
    const defaults = ageBracketDefaults(newAgeBracket);
    const cleanName = newNickname.trim() || "Child's Phone";
    setCreatingDevice(true);
    try {
      if (user) {
        const created = await createManagedDevice(user, {
          nickname: cleanName,
          mode: newFilterYouTube ? 'kids' : 'teen',
          ageBracket: newAgeBracket,
          provisioningTier: newProvisioningTier,
          habitTemplate: newHabitTemplate,
          filterYouTube: newFilterYouTube,
          dailyLimitMinutes: defaults.dailyLimitMinutes,
          bedtimeStart: defaults.bedtimeStart,
          quietHoursEnd: defaults.quietHoursEnd,
        });
        setSelectedDeviceId(created.deviceId);
        pushToast(`Created paired profile for ${created.nickname}`, 'success');
      } else {
        const demoId = `demo_dev_${Date.now()}`;
        const newDev: CloudManagedDevice = {
          deviceId: demoId,
          ownerId: 'demo_parent',
          nickname: cleanName,
          mode: newFilterYouTube ? 'kids' : 'teen',
          ageBracket: newAgeBracket,
          provisioningTier: newProvisioningTier,
          habitTemplate: newHabitTemplate,
          pairingToken: `pair_${demoId}`,
          pairCode: `BR${Math.floor(1000 + Math.random() * 9000)}`,
          appLocked: false,
          dailyLimitMinutes: defaults.dailyLimitMinutes,
          stepDownMinutesPerDay: defaults.stepDownMinutesPerDay,
          earnedBonusMinutesToday: 0,
          bedtimeStart: defaults.bedtimeStart,
          quietHoursEnd: defaults.quietHoursEnd,
          filterYouTube: newFilterYouTube,
          allowedChannels: ['Mark Rober', 'SciShow Kids'],
          blockedKeywords: ['violence'],
          blockedDomains: ['apkpure.com'],
          perGameBudgets: [
            { packageName: 'com.roblox.client', label: 'Roblox', categoryTag: 'game', dailyLimitMinutes: 45, blocked: false },
          ],
          habitCheckpoints: [
            { id: 'hab_1', title: '30m reading', bonusMinutes: 15, completedToday: false, approvedToday: false },
          ],
          osHealth: {
            usageStatsGranted: true,
            exactAlarmGranted: true,
            accessibilityEnabled: true,
            vpnActive: true,
            deviceAdminOrOwnerActive: false,
            batteryExemptionGranted: true,
            lastHeartbeatAt: new Date().toISOString(),
          },
        };
        setDevices((prev) => [newDev, ...prev]);
        setSelectedDeviceId(demoId);
        pushToast(`Created paired profile for ${cleanName}`, 'success');
      }
      setNewNickname('');
      setShowAddForm(false);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Could not add device', 'warning');
    } finally {
      setCreatingDevice(false);
    }
  };

  const handleCopyText = async (
    text: string,
    deviceId: string,
    kind: 'code' | 'uri',
    toastLabel: string
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'code') {
        setCopiedCodeId(deviceId);
        setTimeout(() => setCopiedCodeId(null), 2000);
      } else {
        setCopiedUriId(deviceId);
        setTimeout(() => setCopiedUriId(null), 2000);
      }
      pushToast(toastLabel, 'info');
    } catch {
      pushToast(text, 'info');
    }
  };

  const applyDevicePatch = useCallback(
    async (
      device: CloudManagedDevice,
      patch: Parameters<typeof updateManagedDevice>[2]
    ) => {
      setDevices((prev) =>
        prev.map((d) => (d.deviceId === device.deviceId ? { ...d, ...patch } : d))
      );
      if (user) {
        try {
          await updateManagedDevice(user.uid, device, patch);
        } catch (err: unknown) {
          pushToast(err instanceof Error ? err.message : 'Could not sync update', 'warning');
        }
      } else {
        void syncDeviceToRelay('upsert', { ...device, ...patch });
      }
    },
    [user, pushToast]
  );

  const handleSnapshotUsageToCloud = async () => {
    if (!user || !selectedDevice || !relayPolicy?.latestUsageSummary) return;
    const sum = relayPolicy.latestUsageSummary;
    try {
      await saveUsageSummary(user.uid, selectedDevice.deviceId, {
        dateKey: sum.dateKey,
        totalActiveMinutes: sum.totalActiveMinutes,
        blockedAttemptsCount: sum.blockedAttemptsCount,
        habitBonusEarnedMinutes: sum.habitBonusEarnedMinutes,
        appUsages: sum.appUsages,
      });
      if (relayPolicy.osHealth) {
        await updateManagedDevice(user.uid, selectedDevice, {
          osHealth: relayPolicy.osHealth,
        });
      }
      pushToast('Saved daily usage snapshot to Firestore', 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Could not archive usage', 'warning');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#132E22] text-[#F4F1E8] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-[#C7D2B7]">
          <Loader2 size={20} className="animate-spin text-[#A7D129]" />
          <span className="text-[14px] font-semibold">Loading Parent Command Center...</span>
        </div>
      </div>
    );
  }

  if (!user && !demoParentActive) {
    return (
      <div className="min-h-screen bg-[#132E22] text-[#F4F1E8] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-[#20392E] border border-white/15 rounded-[24px] p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <BrambleLogo variant="darkSurface" className="h-8 w-auto" />
            {onBackToLanding && !standalone && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="text-[12px] font-semibold text-[#C7D2B7] hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#A7D129]">
              Bramble Parent Console
            </p>
            <h1 className="text-[24px] font-bold">Parent &amp; Guardian Controls</h1>
            <p className="text-[13px] text-[#C7D2B7] leading-relaxed">
              Pair Bramble Child devices via QR code, configure per-game timers and quiet hours, curate YouTube channels, and approve habit reward bonuses.
            </p>
          </div>

          <div className="space-y-3">
            <Button
              size="lg"
              variant="primary"
              disabled={signingIn}
              onClick={() => void handleGoogleLogin()}
              className="w-full h-12 rounded-[12px] bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold"
            >
              {signingIn ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <ShieldCheck size={18} />
              )}
              <span>{signingIn ? 'Connecting with Google...' : 'Sign in with Google'}</span>
            </Button>

            <button
              type="button"
              onClick={() => {
                setDemoParentActive(true);
                setDevices(DEMO_PARENT_DEVICES);
                setSelectedDeviceId(DEMO_PARENT_DEVICES[0].deviceId);
                pushToast('Loaded demo family with Maya (9 yrs) & Sam (15 yrs)', 'success');
              }}
              className="w-full h-12 rounded-[12px] bg-white/10 hover:bg-white/15 text-white text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <UserCheck size={16} className="text-[#A7D129]" />
              <span>Explore Demo Family Controls</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const effectiveHealth = relayPolicy?.osHealth?.lastHeartbeatAt
    ? relayPolicy.osHealth
    : selectedDevice?.osHealth;

  const liveUsageMap = new Map<string, { minutesUsed: number; blockedAttempts: number }>();
  for (const u of relayPolicy?.latestUsageSummary?.appUsages || []) {
    liveUsageMap.set(u.packageName, {
      minutesUsed: u.minutesUsed,
      blockedAttempts: u.blockedAttempts,
    });
  }

  const mergedHabitCheckpoints: HabitCheckpoint[] = (selectedDevice?.habitCheckpoints || []).map(
    (cp) => {
      const relayMatch = relayPolicy?.habitCheckpoints?.find((r) => r.id === cp.id);
      return {
        ...cp,
        completedToday: cp.completedToday || Boolean(relayMatch?.completedToday),
      };
    }
  );

  const pairDeepLink = selectedDevice
    ? `bramble://pair?code=${encodeURIComponent(selectedDevice.pairCode)}&token=${encodeURIComponent(
        selectedDevice.pairingToken
      )}&tier=${encodeURIComponent(selectedDevice.provisioningTier)}`
    : '';

  return (
    <div className="min-h-screen bg-[#132E22] text-[#F4F1E8] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-[#20392E] border-b border-white/10 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBackToLanding && !standalone && !isNativeParentApk && (
            <button
              type="button"
              onClick={onBackToLanding}
              aria-label="Back to Landing Page"
              className="w-10 h-10 rounded-[12px] bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#F4F1E8] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-[10px] bg-[#A7D129] text-[#132E22] flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </span>
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-[16px] font-bold truncate">
                Bramble Parent Console
              </h1>
              <p className="text-[11px] text-[#C7D2B7] truncate">
                {user ? (user.email || user.displayName) : 'parent.demo@bramble.family (Demo)'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="primary"
            onClick={() => setShowAddForm(true)}
            className="bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold whitespace-nowrap shrink-0"
          >
            <Plus size={15} />
            <span>Add Child Device</span>
          </Button>
          <button
            type="button"
            onClick={() => {
              if (user) {
                void signOutParent();
              } else {
                setDemoParentActive(false);
                setDevices([]);
                pushToast('Signed out of demo parent mode', 'info');
              }
            }}
            aria-label="Sign out"
            title="Sign out"
            className="w-9 h-9 rounded-[10px] bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#F4F1E8] cursor-pointer shrink-0"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Add Child Profile Modal */}
      {showAddForm && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowAddForm(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleCreateDevice(e)}
            className="w-full max-w-lg bg-[#20392E] border border-white/15 rounded-[22px] p-5 sm:p-6 space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold">Pair New Bramble Child Device</h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#C7D2B7]">
                Child Name / Device Label
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={newNickname}
                onChange={(e) => setNewNickname(e.target.value)}
                placeholder="e.g. Maya's Pixel or Sam's Galaxy"
                className="w-full h-11 px-3.5 rounded-[12px] bg-[#132E22] border border-white/20 text-[#F4F1E8] text-[14px] focus:outline-none focus:border-[#A7D129]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#C7D2B7]">
                Age Bracket (Under 18)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {AGE_BRACKETS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleAgeBracketSelect(b.id)}
                    className={`p-2.5 rounded-[12px] border text-left transition-colors cursor-pointer ${
                      newAgeBracket === b.id
                        ? 'bg-[#A7D129]/15 border-[#A7D129]'
                        : 'bg-[#132E22]/70 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[13px] font-bold">
                      <span>{b.label}</span>
                      {newAgeBracket === b.id && <Check size={14} className="text-[#A7D129]" />}
                    </div>
                    <div className="text-[11px] text-[#C7D2B7] mt-0.5 leading-snug">{b.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#C7D2B7]">
                Android Provisioning Tier
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewProvisioningTier('standard')}
                  className={`p-2.5 rounded-[12px] border text-left transition-colors cursor-pointer ${
                    newProvisioningTier === 'standard'
                      ? 'bg-[#A7D129]/15 border-[#A7D129]'
                      : 'bg-[#132E22]/70 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-[13px] font-bold">Standard Mode</div>
                  <div className="text-[11px] text-[#C7D2B7] mt-0.5">
                    Normal APK install + UsageStats, Alarm &amp; Accessibility
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewProvisioningTier('device_owner')}
                  className={`p-2.5 rounded-[12px] border text-left transition-colors cursor-pointer ${
                    newProvisioningTier === 'device_owner'
                      ? 'bg-[#A7D129]/15 border-[#A7D129]'
                      : 'bg-[#132E22]/70 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-[13px] font-bold">Device Owner Tier</div>
                  <div className="text-[11px] text-[#C7D2B7] mt-0.5">
                    Managed contract phone: package suspension &amp; anti-uninstall
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#C7D2B7]">
                Habit &amp; Screen Time Template
              </label>
              <select
                value={newHabitTemplate}
                onChange={(e) => setNewHabitTemplate(e.target.value as HabitTemplateId)}
                className="w-full h-11 px-3 rounded-[12px] bg-[#132E22] border border-white/20 text-[#F4F1E8] text-[13px] focus:outline-none focus:border-[#A7D129]"
              >
                {HABIT_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} — {t.desc}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-3 p-3 rounded-[12px] bg-[#132E22]/70 border border-white/10 cursor-pointer">
              <input
                type="checkbox"
                checked={newFilterYouTube}
                onChange={(e) => setNewFilterYouTube(e.target.checked)}
                className="mt-1 accent-[#A7D129] w-4 h-4 shrink-0"
              />
              <div>
                <div className="text-[13px] font-bold">
                  Filter YouTube Videos &amp; Channels inside Bramble Child
                </div>
                <div className="text-[11px] text-[#C7D2B7]">
                  Enabled automatically for under-13 kids. Turn off for 13–17 teens so YouTube stays unfiltered while game timers &amp; quiet hours enforce.
                </div>
              </div>
            </label>

            <Button
              type="submit"
              size="lg"
              variant="primary"
              disabled={creatingDevice}
              className="w-full bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold"
            >
              {creatingDevice ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <span>Create Paired Child Profile</span>
              )}
            </Button>
          </form>
        </div>
      )}

      {/* Main Workspace */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 pb-16">
        {loadingDevices ? (
          <div className="bg-[#20392E] border border-white/10 rounded-[18px] p-6 flex items-center gap-3 text-[#C7D2B7]">
            <Loader2 size={18} className="animate-spin text-[#A7D129]" />
            <span className="text-[14px]">Syncing family profiles...</span>
          </div>
        ) : devices.length === 0 ? (
          <div className="bg-[#20392E] border border-white/15 rounded-[22px] p-7 sm:p-10 text-center space-y-5">
            <div className="w-14 h-14 rounded-[16px] bg-[#A7D129]/15 text-[#A7D129] flex items-center justify-center mx-auto">
              <Smartphone size={28} />
            </div>
            <div className="max-w-md mx-auto space-y-2">
              <h2 className="text-[20px] font-bold">Pair your first Bramble Child phone</h2>
              <p className="text-[13px] text-[#C7D2B7] leading-relaxed">
                Create an under-18 child profile to generate a QR code, 6-character pairing token, and pre-paired <code>BrambleChild.apk</code> with per-game timers and habit rewards.
              </p>
            </div>
            <Button
              size="lg"
              variant="primary"
              onClick={() => setShowAddForm(true)}
              className="bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold"
            >
              <Plus size={17} />
              <span>Add Child Device</span>
            </Button>
          </div>
        ) : (
          <>
            {/* Paired Device Switcher */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
              {devices.map((dev) => {
                const active = selectedDevice?.deviceId === dev.deviceId;
                return (
                  <button
                    key={dev.deviceId}
                    type="button"
                    onClick={() => {
                      setSelectedDeviceId(dev.deviceId);
                      setActiveTab('overview');
                    }}
                    className={`px-4 py-2.5 rounded-[12px] border text-[13px] font-bold inline-flex items-center gap-2 shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#A7D129] text-[#132E22] border-[#A7D129]'
                        : 'bg-[#20392E] text-[#F4F1E8] border-white/10 hover:border-white/25'
                    }`}
                  >
                    {dev.filterYouTube ? <Tv size={15} /> : <Shield size={15} />}
                    <span>{dev.nickname}</span>
                    {dev.appLocked && (
                      <Lock size={13} className={active ? 'text-[#132E22]' : 'text-red-400'} />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedDevice && (
              <div className="space-y-6">
                {/* Control Sub-Navigation */}
                <div className="bg-[#20392E] border border-white/10 rounded-[16px] p-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
                  {[
                    { id: 'overview', label: 'Overview & Pairing', icon: <QrCode size={14} /> },
                    { id: 'games', label: 'Games & Timers', icon: <Gamepad2 size={14} /> },
                    { id: 'time', label: 'Screen Time & Habits', icon: <Clock size={14} /> },
                    { id: 'filters', label: 'YouTube & Web Rules', icon: <Globe size={14} /> },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as typeof activeTab)}
                      className={`px-3.5 py-2 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-2 shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                        activeTab === tab.id
                          ? 'bg-[#A7D129] text-[#132E22]'
                          : 'text-[#F4F1E8] hover:bg-white/10'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                {/* TAB 1: OVERVIEW, QR PAIRING & LIVE OS HEALTH */}
                {activeTab === 'overview' && (
                  <div className="space-y-5">
                    {/* Remote Lock & Signed Policy Header */}
                    <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="font-mono text-[11px] text-[#A7D129] tabular-nums">
                          {formatAgeBracket(selectedDevice.ageBracket)} ·{' '}
                          {selectedDevice.provisioningTier === 'device_owner'
                            ? 'Device Owner Tier'
                            : 'Standard Tier'}{' '}
                          · Policy v{selectedDevice.policyVersion}
                        </div>
                        <h2 className="text-[22px] font-bold">{selectedDevice.nickname}</h2>
                        <p className="text-[13px] text-[#C7D2B7] tabular-nums">
                          Daily allowance: {selectedDevice.dailyLimitMinutes}m (+
                          {selectedDevice.earnedBonusMinutesToday}m habit bonus) · Quiet hours:{' '}
                          {selectedDevice.bedtimeStart} – {selectedDevice.quietHoursEnd}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button
                          size="md"
                          variant={selectedDevice.appLocked ? 'danger' : 'primary'}
                          onClick={() => {
                            const nextLock = !selectedDevice.appLocked;
                            void applyDevicePatch(selectedDevice, {
                              appLocked: nextLock,
                            }).then(() =>
                              pushToast(
                                nextLock
                                  ? `Locked ${selectedDevice.nickname} & armed Habit Shield`
                                  : `Unlocked ${selectedDevice.nickname}`,
                                'info'
                              )
                            );
                          }}
                          className={
                            selectedDevice.appLocked
                              ? 'whitespace-nowrap shrink-0'
                              : 'bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold whitespace-nowrap shrink-0'
                          }
                        >
                          {selectedDevice.appLocked ? <Lock size={15} /> : <Unlock size={15} />}
                          <span>
                            {selectedDevice.appLocked
                              ? 'Shield Active (Tap to Unlock)'
                              : 'Lock Device Now'}
                          </span>
                        </Button>

                        <button
                          type="button"
                          onClick={() => {
                            const devId = selectedDevice.deviceId;
                            const devName = selectedDevice.nickname;
                            setDevices((prev) => prev.filter((d) => d.deviceId !== devId));
                            if (user) {
                              void deleteManagedDevice(user.uid, devId).then(() =>
                                pushToast(`Removed ${devName}`, 'info')
                              );
                            } else {
                              pushToast(`Removed ${devName}`, 'info');
                            }
                          }}
                          aria-label="Remove device"
                          title="Remove device"
                          className="w-10 h-10 rounded-[10px] bg-white/10 hover:bg-red-500/20 text-red-300 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {/* QR Enrollment + Paired APK Card */}
                    <div className="bg-[#20392E] border border-[#A7D129]/35 rounded-[20px] p-5 sm:p-6 space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                        <div className="md:col-span-4 flex flex-col items-center gap-2">
                          <QrCodeSvg value={pairDeepLink} size={144} />
                          <span className="font-mono text-[11px] text-[#C7D2B7] text-center">
                            Scan inside Bramble Child Setup
                          </span>
                        </div>

                        <div className="md:col-span-8 space-y-3">
                          <div className="font-mono text-[11px] uppercase tracking-wider text-[#A7D129]">
                            Device Pairing &amp; Pre-Signed APK
                          </div>
                          <h3 className="text-[18px] font-bold">
                            Connect {selectedDevice.nickname}&apos;s Android Phone
                          </h3>
                          <p className="text-[13px] text-[#C7D2B7] leading-relaxed">
                            Install <strong>BrambleChild.apk</strong> (which covers all under-18 ages) and either scan the QR code or enter the 6-character code. Policies cache locally offline on the phone.
                          </p>

                          <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            <AndroidChildApkDownloadButton
                              pairingToken={selectedDevice.pairingToken}
                              deviceNickname={selectedDevice.nickname}
                              label="Download BrambleChild.apk (Paired)"
                            />
                            {!selectedDevice.filterYouTube && (
                              <AndroidTeenApkDownloadButton
                                pairingToken={selectedDevice.pairingToken}
                                deviceNickname={selectedDevice.nickname}
                                label="Legacy BrambleTeen.apk"
                              />
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[12px]">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-[#C7D2B7]">
                            Pairing Code:{' '}
                            <strong className="font-mono text-[#A7D129] tracking-widest text-[15px] ml-1">
                              {selectedDevice.pairCode}
                            </strong>
                          </span>
                          <span className="font-mono text-[11px] text-[#C7D2B7]/75 tabular-nums">
                            Expires{' '}
                            {new Date(selectedDevice.pairingExpiresAt).toLocaleDateString()}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(
                                selectedDevice.pairCode,
                                selectedDevice.deviceId,
                                'code',
                                `Copied pairing code ${selectedDevice.pairCode}`
                              )
                            }
                            className="px-3 py-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-[#F4F1E8] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {copiedCodeId === selectedDevice.deviceId ? (
                              <Check size={13} />
                            ) : (
                              <Copy size={13} />
                            )}
                            <span>
                              {copiedCodeId === selectedDevice.deviceId ? 'Copied Code' : 'Copy Code'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(
                                pairDeepLink,
                                selectedDevice.deviceId,
                                'uri',
                                'Copied bramble://pair deep link'
                              )
                            }
                            className="px-3 py-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-[#F4F1E8] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {copiedUriId === selectedDevice.deviceId ? (
                              <Check size={13} />
                            ) : (
                              <Copy size={13} />
                            )}
                            <span>
                              {copiedUriId === selectedDevice.deviceId ? 'Copied Link' : 'Copy Pair Link'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Live Android OS Mechanism Health Matrix & Usage Telemetry */}
                    <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 text-[15px] font-bold">
                            <Activity size={16} className="text-[#A7D129]" />
                            <span>Live OS Enforcement Health &amp; Telemetry</span>
                          </div>
                          <p className="text-[12px] text-[#C7D2B7]">
                            {effectiveHealth?.lastHeartbeatAt
                              ? `Last device heartbeat: ${new Date(
                                  effectiveHealth.lastHeartbeatAt
                                ).toLocaleString()}`
                              : 'Waiting for first heartbeat from Bramble Child device'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void fetchRelayTelemetry(selectedDevice.pairingToken, true)
                            }
                            className="px-3 py-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw
                              size={13}
                              className={refreshingTelemetry ? 'animate-spin' : ''}
                            />
                            <span>Refresh</span>
                          </button>
                          {relayPolicy?.latestUsageSummary && (
                            <button
                              type="button"
                              onClick={() => void handleSnapshotUsageToCloud()}
                              className="px-3 py-1.5 rounded-[8px] bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Check size={13} />
                              <span>Save Snapshot</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {[
                          {
                            label: 'UsageStats Events',
                            desc: 'Foreground/background + KEYGUARD_SHOWN',
                            ok: effectiveHealth?.usageStatsGranted,
                          },
                          {
                            label: 'Exact AlarmManager',
                            desc: 'Quiet hours & exact game expiry cutoffs',
                            ok: effectiveHealth?.exactAlarmGranted,
                          },
                          {
                            label: 'Accessibility App Guard',
                            desc: 'Immediate kick-out & stock YouTube guard',
                            ok: effectiveHealth?.accessibilityEnabled,
                          },
                          {
                            label: 'Always-On VPN DNS',
                            desc: 'Domain filtering & SafeSearch lock',
                            ok: effectiveHealth?.vpnActive,
                          },
                          {
                            label:
                              selectedDevice.provisioningTier === 'device_owner'
                                ? 'Device Owner Lock'
                                : 'Device Admin Lock',
                            desc: 'lockNow() + package suspension support',
                            ok: effectiveHealth?.deviceAdminOrOwnerActive,
                          },
                          {
                            label: 'OEM Battery Exemption',
                            desc: 'Excluded from Doze background kill',
                            ok: effectiveHealth?.batteryExemptionGranted,
                          },
                        ].map((mech) => (
                          <div
                            key={mech.label}
                            className="p-3 rounded-[12px] bg-[#132E22] border border-white/10 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold truncate">{mech.label}</div>
                              <div className="text-[11px] text-[#C7D2B7] leading-snug mt-0.5">
                                {mech.desc}
                              </div>
                            </div>
                            <span
                              className={`font-mono text-[11px] font-bold shrink-0 ${
                                mech.ok ? 'text-[#A7D129]' : 'text-amber-300'
                              }`}
                            >
                              {mech.ok ? 'Active' : 'Needs Grant'}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Today's Screen Time Summary */}
                      <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
                        <div className="p-3 rounded-[12px] bg-[#132E22]/70 border border-white/10">
                          <div className="text-[11px] text-[#C7D2B7]">Active Time Today</div>
                          <div className="font-mono text-[18px] font-bold text-[#A7D129] tabular-nums mt-0.5">
                            {relayPolicy?.latestUsageSummary?.totalActiveMinutes ??
                              usageHistory[0]?.totalActiveMinutes ??
                              0}
                            m
                          </div>
                        </div>
                        <div className="p-3 rounded-[12px] bg-[#132E22]/70 border border-white/10">
                          <div className="text-[11px] text-[#C7D2B7]">Blocked Cutoff Attempts</div>
                          <div className="font-mono text-[18px] font-bold text-[#F4F1E8] tabular-nums mt-0.5">
                            {relayPolicy?.latestUsageSummary?.blockedAttemptsCount ??
                              usageHistory[0]?.blockedAttemptsCount ??
                              0}
                          </div>
                        </div>
                        <div className="p-3 rounded-[12px] bg-[#132E22]/70 border border-white/10">
                          <div className="text-[11px] text-[#C7D2B7]">Habit Bonus Granted</div>
                          <div className="font-mono text-[18px] font-bold text-[#A7D129] tabular-nums mt-0.5">
                            +{selectedDevice.earnedBonusMinutesToday}m
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Parent App & Native Source Actions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {!isNativeParentApk && (
                        <div className="bg-[#20392E] border border-white/10 rounded-[18px] p-5 flex flex-col justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-[12px] font-bold text-[#A7D129]">
                              For Your Phone
                            </div>
                            <h3 className="text-[16px] font-bold">BrambleParent.apk</h3>
                            <p className="text-[12px] text-[#C7D2B7]">
                              Standalone parent console Android app.
                            </p>
                          </div>
                          <AndroidParentApkDownloadButton label="Download BrambleParent.apk" />
                        </div>
                      )}

                      <div className="bg-[#20392E] border border-white/10 rounded-[18px] p-5 flex flex-col justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-[12px] font-bold text-[#A7D129]">
                            Full Kotlin Enforcement Project
                          </div>
                          <h3 className="text-[16px] font-bold">Android Studio Source (.zip)</h3>
                          <p className="text-[12px] text-[#C7D2B7]">
                            Includes UsageStats, AlarmManager, AccessibilityService, DeviceOwner &amp; VpnService sources.
                          </p>
                        </div>
                        <AndroidProjectDownloadButton label="Download Source (.zip)" />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: PER-GAME BUDGETS & TIMERS */}
                {activeTab === 'games' && (
                  <div className="space-y-5">
                    <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 space-y-5">
                      <div className="space-y-1">
                        <h3 className="text-[17px] font-bold">
                          Per-Game &amp; High-Distraction App Timers
                        </h3>
                        <p className="text-[13px] text-[#C7D2B7]">
                          Bramble Child schedules exact <code>AlarmManager</code> expirations when a game opens and cancels them on early exit so unused minutes are preserved.
                        </p>
                      </div>

                      {/* Discovered Games Reported by Device */}
                      {relayPolicy?.discoveredApps && relayPolicy.discoveredApps.length > 0 && (
                        <div className="p-4 rounded-[14px] bg-[#132E22] border border-white/10 space-y-2.5">
                          <div className="text-[12px] font-bold text-[#A7D129]">
                            Installed Games &amp; Apps Detected on {selectedDevice.nickname}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {relayPolicy.discoveredApps
                              .filter(
                                (d) =>
                                  !selectedDevice.perGameBudgets.some(
                                    (b) => b.packageName === d.packageName
                                  )
                              )
                              .slice(0, 8)
                              .map((app) => (
                                <div
                                  key={app.packageName}
                                  className="p-2.5 rounded-[10px] bg-[#20392E] border border-white/10 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="text-[13px] font-bold truncate">
                                      {app.label}
                                    </div>
                                    <div className="font-mono text-[10.5px] text-[#C7D2B7] truncate">
                                      {app.packageName}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextBudget: PerGameBudget = {
                                        packageName: app.packageName.slice(0, 120),
                                        label: app.label.slice(0, 60),
                                        categoryTag: app.isSystemGame ? 'game' : 'high_distraction',
                                        dailyLimitMinutes: 45,
                                        blocked: false,
                                      };
                                      const next = [...selectedDevice.perGameBudgets, nextBudget].slice(
                                        0,
                                        25
                                      );
                                      void applyDevicePatch(selectedDevice, {
                                        perGameBudgets: next,
                                      }).then(() =>
                                        pushToast(`Added timer for ${app.label}`, 'success')
                                      );
                                    }}
                                    className="px-2.5 py-1.5 rounded-[8px] bg-[#A7D129] text-[#132E22] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    + Set Timer
                                  </button>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {/* Active Per-Game Budgets */}
                      <div className="space-y-3">
                        {selectedDevice.perGameBudgets.map((game, idx) => {
                          const usage = liveUsageMap.get(game.packageName);
                          const usedToday = usage?.minutesUsed ?? 0;
                          const remaining = Math.max(0, game.dailyLimitMinutes - usedToday);

                          return (
                            <div
                              key={game.packageName}
                              className="p-4 rounded-[14px] bg-[#132E22] border border-white/10 space-y-3"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-[15px] font-bold truncate">{game.label}</div>
                                  <div className="font-mono text-[11px] text-[#C7D2B7] truncate">
                                    {game.packageName} ·{' '}
                                    <span className="text-[#A7D129] tabular-nums">
                                      {usedToday}m used / {remaining}m remaining today
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <select
                                    value={game.categoryTag}
                                    onChange={(e) => {
                                      const updated = selectedDevice.perGameBudgets.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              categoryTag: e.target.value as GameCategoryTag,
                                            }
                                          : item
                                      );
                                      void applyDevicePatch(selectedDevice, {
                                        perGameBudgets: updated,
                                      });
                                    }}
                                    className="h-9 px-2.5 rounded-[8px] bg-[#20392E] border border-white/15 text-[12px] text-[#F4F1E8]"
                                  >
                                    <option value="game">Game</option>
                                    <option value="high_distraction">High-Distraction</option>
                                    <option value="app">Standard App</option>
                                  </select>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextBlocked = !game.blocked;
                                      const updated = selectedDevice.perGameBudgets.map((item, i) =>
                                        i === idx ? { ...item, blocked: nextBlocked } : item
                                      );
                                      void applyDevicePatch(selectedDevice, {
                                        perGameBudgets: updated,
                                      }).then(() =>
                                        pushToast(
                                          nextBlocked
                                            ? `Suspended ${game.label}`
                                            : `Unblocked ${game.label}`,
                                          'info'
                                        )
                                      );
                                    }}
                                    className={`h-9 px-3 rounded-[8px] text-[12px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                      game.blocked
                                        ? 'bg-red-500/20 border border-red-400/40 text-red-200'
                                        : 'bg-white/10 hover:bg-white/20 text-[#F4F1E8]'
                                    }`}
                                  >
                                    {game.blocked ? 'Blocked' : 'Allowed'}
                                  </button>

                                  <button
                                    type="button"
                                    aria-label={`Remove ${game.label}`}
                                    onClick={() => {
                                      const updated = selectedDevice.perGameBudgets.filter(
                                        (_, i) => i !== idx
                                      );
                                      void applyDevicePatch(selectedDevice, {
                                        perGameBudgets: updated,
                                      });
                                    }}
                                    className="w-9 h-9 rounded-[8px] bg-white/10 hover:bg-red-500/20 text-red-300 flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[12px] text-[#C7D2B7]">
                                  <span>Daily Game Allowance</span>
                                  <span className="font-mono font-bold text-[#A7D129] tabular-nums">
                                    {game.dailyLimitMinutes} minutes
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={240}
                                  step={15}
                                  value={game.dailyLimitMinutes}
                                  onChange={(e) => {
                                    const mins = parseInt(e.target.value, 10);
                                    const updated = selectedDevice.perGameBudgets.map((item, i) =>
                                      i === idx ? { ...item, dailyLimitMinutes: mins } : item
                                    );
                                    void applyDevicePatch(selectedDevice, {
                                      perGameBudgets: updated,
                                    });
                                  }}
                                  className="w-full accent-[#A7D129] cursor-pointer h-2 bg-white/10 rounded-lg"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Manual Add Game/App Form */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const cleanLabel = newGameLabel.trim().slice(0, 60);
                          const cleanPkg = newGamePackage.trim().slice(0, 120);
                          if (!cleanLabel || cleanPkg.length < 2) return;
                          if (
                            selectedDevice.perGameBudgets.some((b) => b.packageName === cleanPkg)
                          ) {
                            pushToast('Package already tracked', 'info');
                            return;
                          }
                          const next = [
                            ...selectedDevice.perGameBudgets,
                            {
                              packageName: cleanPkg,
                              label: cleanLabel,
                              categoryTag: newGameCategory,
                              dailyLimitMinutes: Math.min(480, Math.max(0, newGameMinutes)),
                              blocked: false,
                            },
                          ].slice(0, 25);
                          void applyDevicePatch(selectedDevice, {
                            perGameBudgets: next,
                          }).then(() => {
                            setNewGameLabel('');
                            setNewGamePackage('');
                            pushToast(`Added ${cleanLabel} game timer`, 'success');
                          });
                        }}
                        className="pt-4 border-t border-white/10 space-y-3"
                      >
                        <div className="text-[13px] font-bold text-[#C7D2B7]">
                          Add Game or High-Distraction App Manually
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          <input
                            type="text"
                            required
                            value={newGameLabel}
                            onChange={(e) => setNewGameLabel(e.target.value)}
                            placeholder="App name (e.g. Fortnite)"
                            className="h-10 px-3 rounded-[10px] bg-[#132E22] border border-white/20 text-[13px] text-[#F4F1E8] focus:outline-none focus:border-[#A7D129]"
                          />
                          <input
                            type="text"
                            required
                            value={newGamePackage}
                            onChange={(e) => setNewGamePackage(e.target.value)}
                            placeholder="Package (com.epicgames...)"
                            className="h-10 px-3 rounded-[10px] bg-[#132E22] border border-white/20 text-[13px] font-mono text-[#F4F1E8] focus:outline-none focus:border-[#A7D129]"
                          />
                          <select
                            value={newGameCategory}
                            onChange={(e) => setNewGameCategory(e.target.value as GameCategoryTag)}
                            className="h-10 px-3 rounded-[10px] bg-[#132E22] border border-white/20 text-[13px] text-[#F4F1E8]"
                          >
                            <option value="game">Game</option>
                            <option value="high_distraction">High-Distraction</option>
                            <option value="app">App</option>
                          </select>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              min={0}
                              max={240}
                              step={5}
                              value={newGameMinutes}
                              onChange={(e) =>
                                setNewGameMinutes(parseInt(e.target.value || '30', 10))
                              }
                              className="w-20 h-10 px-2.5 rounded-[10px] bg-[#132E22] border border-white/20 text-[13px] font-mono text-[#F4F1E8]"
                            />
                            <Button
                              type="submit"
                              variant="primary"
                              className="flex-1 h-10 bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold whitespace-nowrap"
                            >
                              <Plus size={15} />
                              <span>Add</span>
                            </Button>
                          </div>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* TAB 3: SCREEN TIME, STEP-DOWN & HABIT REWARDS */}
                {activeTab === 'time' && (
                  <div className="space-y-5">
                    <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 space-y-6">
                      <div className="space-y-1">
                        <h3 className="text-[17px] font-bold">
                          Screen Time, Step-Down &amp; Quiet Hours
                        </h3>
                        <p className="text-[13px] text-[#C7D2B7]">
                          Triggers Android <code>AlarmManager</code> exact cutoffs,{' '}
                          <code>lockNow()</code>, and Bramble&apos;s full-screen Habit Shield.
                        </p>
                      </div>

                      <div className="space-y-3">
                        <div className="flex justify-between text-[13px] font-bold">
                          <span className="text-[#C7D2B7]">Base Daily Allowance</span>
                          <span className="font-mono text-[#A7D129] tabular-nums">
                            {selectedDevice.dailyLimitMinutes} minutes
                          </span>
                        </div>
                        <input
                          type="range"
                          min={15}
                          max={480}
                          step={15}
                          value={selectedDevice.dailyLimitMinutes}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            void applyDevicePatch(selectedDevice, {
                              dailyLimitMinutes: val,
                            });
                          }}
                          className="w-full accent-[#A7D129] cursor-pointer h-2 bg-white/10 rounded-lg"
                        />
                      </div>

                      <div className="space-y-2.5 pt-4 border-t border-white/10">
                        <div className="text-[13px] font-bold text-[#C7D2B7]">
                          Gradual Step-Down Withdrawal (Reduce Daily Allowance)
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {STEP_DOWN_OPTIONS.map((step) => (
                            <button
                              key={step}
                              type="button"
                              onClick={() => {
                                void applyDevicePatch(selectedDevice, {
                                  stepDownMinutesPerDay: step,
                                }).then(() =>
                                  pushToast(
                                    step === 0
                                      ? 'Step-down withdrawal off'
                                      : `Step-down set to -${step}m/day`,
                                    'success'
                                  )
                                );
                              }}
                              className={`h-10 rounded-[10px] text-[13px] font-bold border transition-colors cursor-pointer tabular-nums ${
                                selectedDevice.stepDownMinutesPerDay === step
                                  ? 'bg-[#A7D129] text-[#132E22] border-[#A7D129]'
                                  : 'bg-[#132E22] border-white/10 text-[#F4F1E8] hover:border-white/30'
                              }`}
                            >
                              {step === 0 ? 'Steady (0m)' : `-${step} min/day`}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10">
                        <div className="space-y-2">
                          <div className="text-[13px] font-bold text-[#C7D2B7]">
                            Quiet Hours Cutoff Start
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {BEDTIME_OPTIONS.map((time) => (
                              <button
                                key={time}
                                type="button"
                                onClick={() => {
                                  void applyDevicePatch(selectedDevice, {
                                    bedtimeStart: time,
                                  }).then(() => pushToast(`Quiet hours start at ${time}`, 'success'));
                                }}
                                className={`h-10 rounded-[10px] text-[12px] font-bold border transition-colors cursor-pointer tabular-nums ${
                                  selectedDevice.bedtimeStart === time
                                    ? 'bg-[#A7D129] text-[#132E22] border-[#A7D129]'
                                    : 'bg-[#132E22] border-white/10 text-[#F4F1E8] hover:border-white/30'
                                }`}
                              >
                                {time}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="text-[13px] font-bold text-[#C7D2B7]">
                            Morning Unlock Time
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {WAKE_OPTIONS.map((time) => (
                              <button
                                key={time}
                                type="button"
                                onClick={() => {
                                  void applyDevicePatch(selectedDevice, {
                                    quietHoursEnd: time,
                                  }).then(() =>
                                    pushToast(`Morning unlock set to ${time}`, 'success')
                                  );
                                }}
                                className={`h-10 rounded-[10px] text-[12px] font-bold border transition-colors cursor-pointer tabular-nums ${
                                  selectedDevice.quietHoursEnd === time
                                    ? 'bg-[#A7D129] text-[#132E22] border-[#A7D129]'
                                    : 'bg-[#132E22] border-white/10 text-[#F4F1E8] hover:border-white/30'
                                }`}
                              >
                                {time}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Habit Reward Checkpoints & Parent Bonus Approval */}
                    <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-[17px] font-bold flex items-center gap-2">
                            <Award size={18} className="text-[#A7D129]" />
                            <span>Habit Reward Checkpoints</span>
                          </h3>
                          <p className="text-[13px] text-[#C7D2B7]">
                            When your child finishes an offline habit and requests check-in on their phone, approve it here to unlock bonus minutes.
                          </p>
                        </div>
                        <span className="font-mono text-[12px] text-[#A7D129] tabular-nums shrink-0">
                          Today&apos;s bonus: +{selectedDevice.earnedBonusMinutesToday}m
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {mergedHabitCheckpoints.map((habit) => (
                          <div
                            key={habit.id}
                            className="p-3.5 rounded-[14px] bg-[#132E22] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-[14px] font-bold">{habit.title}</div>
                              <div className="text-[12px] text-[#C7D2B7] tabular-nums mt-0.5">
                                Reward: +{habit.bonusMinutes}m ·{' '}
                                {habit.approvedToday
                                  ? 'Approved & bonus unlocked today'
                                  : habit.completedToday
                                  ? 'Child requested parent approval'
                                  : 'Pending offline completion'}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {!habit.approvedToday ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextList = mergedHabitCheckpoints.map((item) =>
                                      item.id === habit.id
                                        ? { ...item, completedToday: true, approvedToday: true }
                                        : item
                                    );
                                    const nextBonus = Math.min(
                                      240,
                                      selectedDevice.earnedBonusMinutesToday + habit.bonusMinutes
                                    );
                                    void applyDevicePatch(selectedDevice, {
                                      habitCheckpoints: nextList,
                                      earnedBonusMinutesToday: nextBonus,
                                    }).then(() =>
                                      pushToast(
                                        `Unlocked +${habit.bonusMinutes}m bonus for ${selectedDevice.nickname}`,
                                        'success'
                                      )
                                    );
                                  }}
                                  className={`px-3 py-1.5 rounded-[8px] text-[12px] font-bold cursor-pointer whitespace-nowrap ${
                                    habit.completedToday
                                      ? 'bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23]'
                                      : 'bg-white/10 hover:bg-white/20 text-[#F4F1E8]'
                                  }`}
                                >
                                  Approve +{habit.bonusMinutes}m
                                </button>
                              ) : (
                                <span className="font-mono text-[12px] font-bold text-[#A7D129] px-2">
                                  Granted
                                </span>
                              )}

                              <button
                                type="button"
                                aria-label={`Delete habit ${habit.title}`}
                                onClick={() => {
                                  const nextList = mergedHabitCheckpoints.filter(
                                    (item) => item.id !== habit.id
                                  );
                                  void applyDevicePatch(selectedDevice, {
                                    habitCheckpoints: nextList,
                                  });
                                }}
                                className="w-8 h-8 rounded-[8px] bg-white/10 hover:bg-red-500/20 text-red-300 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const cleanTitle = newHabitTitle.trim().slice(0, 100);
                          if (!cleanTitle) return;
                          const nextHabit: HabitCheckpoint = {
                            id: `hab_${Date.now().toString(36)}`,
                            title: cleanTitle,
                            bonusMinutes: Math.min(120, Math.max(5, newHabitBonus)),
                            completedToday: false,
                            approvedToday: false,
                          };
                          const nextList = [...mergedHabitCheckpoints, nextHabit].slice(0, 15);
                          void applyDevicePatch(selectedDevice, {
                            habitCheckpoints: nextList,
                          }).then(() => {
                            setNewHabitTitle('');
                            pushToast(`Added habit checkpoint "${cleanTitle}"`, 'success');
                          });
                        }}
                        className="pt-3 border-t border-white/10 flex flex-col sm:flex-row gap-2"
                      >
                        <input
                          type="text"
                          required
                          value={newHabitTitle}
                          onChange={(e) => setNewHabitTitle(e.target.value)}
                          placeholder="e.g. Finish math worksheet or tidy room"
                          className="flex-1 h-10 px-3 rounded-[10px] bg-[#132E22] border border-white/20 text-[13px] text-[#F4F1E8] focus:outline-none focus:border-[#A7D129]"
                        />
                        <input
                          type="number"
                          min={5}
                          max={120}
                          step={5}
                          value={newHabitBonus}
                          onChange={(e) => setNewHabitBonus(parseInt(e.target.value || '15', 10))}
                          className="w-24 h-10 px-3 rounded-[10px] bg-[#132E22] border border-white/20 text-[13px] font-mono text-[#F4F1E8]"
                        />
                        <Button
                          type="submit"
                          variant="primary"
                          className="h-10 px-4 bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold whitespace-nowrap"
                        >
                          <Plus size={15} />
                          <span>Add Habit</span>
                        </Button>
                      </form>
                    </div>
                  </div>
                )}

                {/* TAB 4: YOUTUBE CURATION & VPN DNS DOMAIN RULES */}
                {activeTab === 'filters' && (
                  <div className="space-y-5">
                    {/* Toggle YouTube Curation Mode */}
                    <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <h3 className="text-[17px] font-bold">
                          YouTube Filtering inside Bramble Child
                        </h3>
                        <p className="text-[13px] text-[#C7D2B7]">
                          {selectedDevice.filterYouTube
                            ? 'Curated Mode Active: Bramble Child shows only allowed channels and blocks matching keywords.'
                            : 'Unfiltered Teen Mode Active: Full YouTube access enabled while screen time, game timers, and DNS safety stay active.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextFilter = !selectedDevice.filterYouTube;
                          void applyDevicePatch(selectedDevice, {
                            filterYouTube: nextFilter,
                            mode: nextFilter ? 'kids' : 'teen',
                          }).then(() =>
                            pushToast(
                              nextFilter
                                ? 'Enabled curated YouTube filtering'
                                : 'Switched to unfiltered teen YouTube mode',
                              'info'
                            )
                          );
                        }}
                        className={`px-4 py-2.5 rounded-[10px] text-[13px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                          selectedDevice.filterYouTube
                            ? 'bg-[#A7D129] text-[#132E22]'
                            : 'bg-white/10 text-[#F4F1E8] hover:bg-white/20'
                        }`}
                      >
                        {selectedDevice.filterYouTube ? 'Filtering Active (Switch Off)' : 'Filtering Off (Enable)'}
                      </button>
                    </div>

                    {selectedDevice.filterYouTube && (
                      <>
                        {/* Allowed Channels */}
                        <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 space-y-4">
                          <div className="space-y-1">
                            <h3 className="text-[16px] font-bold flex items-center gap-2">
                              <BookOpen size={16} className="text-[#A7D129]" />
                              <span>Approved YouTube Channels</span>
                            </h3>
                            <p className="text-[13px] text-[#C7D2B7]">
                              Curated channels shown on {selectedDevice.nickname}&apos;s Bramble Child player.
                            </p>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const clean = newChannelInput.trim();
                              if (!clean) return;
                              if (
                                selectedDevice.allowedChannels
                                  .map((c) => c.toLowerCase())
                                  .includes(clean.toLowerCase())
                              ) {
                                pushToast('Channel already added', 'info');
                                return;
                              }
                              const next = [...selectedDevice.allowedChannels, clean].slice(0, 50);
                              void applyDevicePatch(selectedDevice, {
                                allowedChannels: next,
                              }).then(() => {
                                setNewChannelInput('');
                                pushToast(`Added ${clean}`, 'success');
                              });
                            }}
                            className="flex flex-col sm:flex-row gap-2"
                          >
                            <input
                              type="text"
                              value={newChannelInput}
                              onChange={(e) => setNewChannelInput(e.target.value)}
                              placeholder="e.g. NASA, SciShow Kids, Mark Rober"
                              className="flex-1 h-11 px-4 rounded-[12px] bg-[#132E22] border border-white/20 text-[#F4F1E8] text-[14px] focus:outline-none focus:border-[#A7D129]"
                            />
                            <Button
                              type="submit"
                              variant="primary"
                              className="h-11 px-5 bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold whitespace-nowrap"
                            >
                              <Plus size={16} />
                              <span>Add Channel</span>
                            </Button>
                          </form>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                            {selectedDevice.allowedChannels.map((ch) => (
                              <div
                                key={ch}
                                className="flex items-center justify-between p-3 rounded-[12px] bg-[#132E22] border border-white/10"
                              >
                                <span className="font-semibold text-[14px] truncate">{ch}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = selectedDevice.allowedChannels.filter(
                                      (c) => c !== ch
                                    );
                                    void applyDevicePatch(selectedDevice, {
                                      allowedChannels: next,
                                    }).then(() => pushToast(`Removed ${ch}`, 'info'));
                                  }}
                                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-red-500/20 text-red-300 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Blocked Keywords */}
                        <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 space-y-4">
                          <div className="space-y-1">
                            <h3 className="text-[16px] font-bold flex items-center gap-2">
                              <ShieldAlert size={16} className="text-red-300" />
                              <span>Blocked Video Keywords</span>
                            </h3>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const clean = newKeywordInput.trim().toLowerCase();
                              if (!clean) return;
                              if (selectedDevice.blockedKeywords.includes(clean)) {
                                pushToast('Keyword already blocked', 'info');
                                return;
                              }
                              const next = [...selectedDevice.blockedKeywords, clean].slice(0, 50);
                              void applyDevicePatch(selectedDevice, {
                                blockedKeywords: next,
                              }).then(() => {
                                setNewKeywordInput('');
                                pushToast(`Blocked "${clean}"`, 'success');
                              });
                            }}
                            className="flex flex-col sm:flex-row gap-2"
                          >
                            <input
                              type="text"
                              value={newKeywordInput}
                              onChange={(e) => setNewKeywordInput(e.target.value)}
                              placeholder="e.g. horror, fight, weapon"
                              className="flex-1 h-11 px-4 rounded-[12px] bg-[#132E22] border border-white/20 text-[#F4F1E8] text-[14px] focus:outline-none focus:border-[#A7D129]"
                            />
                            <Button
                              type="submit"
                              variant="primary"
                              className="h-11 px-5 bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold whitespace-nowrap"
                            >
                              <Plus size={16} />
                              <span>Block Keyword</span>
                            </Button>
                          </form>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {selectedDevice.blockedKeywords.map((kw) => (
                              <div
                                key={kw}
                                className="flex items-center justify-between px-3 py-2 rounded-[10px] bg-red-500/10 border border-red-500/30 text-red-200 text-[13px] font-semibold"
                              >
                                <span className="truncate">{kw}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = selectedDevice.blockedKeywords.filter(
                                      (k) => k !== kw
                                    );
                                    void applyDevicePatch(selectedDevice, {
                                      blockedKeywords: next,
                                    });
                                  }}
                                  className="w-6 h-6 rounded-full hover:bg-red-500/30 flex items-center justify-center cursor-pointer shrink-0"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    {/* VPN DNS Blocked Domains (All Ages Under 18) */}
                    <div className="bg-[#20392E] border border-white/10 rounded-[20px] p-5 sm:p-6 space-y-4">
                      <div className="space-y-1">
                        <h3 className="text-[16px] font-bold flex items-center gap-2">
                          <Globe size={16} className="text-[#A7D129]" />
                          <span>VPN DNS Blocked Domains (All Ages Under 18)</span>
                        </h3>
                        <p className="text-[13px] text-[#C7D2B7]">
                          Blocked at the device DNS level inside Bramble Child&apos;s <code>VpnService</code> alongside Family SafeSearch.
                        </p>
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const clean = newDomainInput
                            .trim()
                            .toLowerCase()
                            .replace(/^https?:\/\//, '')
                            .split('/')[0];
                          if (!clean) return;
                          if (selectedDevice.blockedDomains.includes(clean)) {
                            pushToast('Domain already blocked', 'info');
                            return;
                          }
                          const next = [...selectedDevice.blockedDomains, clean].slice(0, 50);
                          void applyDevicePatch(selectedDevice, {
                            blockedDomains: next,
                          }).then(() => {
                            setNewDomainInput('');
                            pushToast(`Blocked domain ${clean}`, 'success');
                          });
                        }}
                        className="flex flex-col sm:flex-row gap-2"
                      >
                        <input
                          type="text"
                          value={newDomainInput}
                          onChange={(e) => setNewDomainInput(e.target.value)}
                          placeholder="e.g. apkmirror.com or distracting-site.com"
                          className="flex-1 h-11 px-4 rounded-[12px] bg-[#132E22] border border-white/20 text-[#F4F1E8] text-[14px] font-mono focus:outline-none focus:border-[#A7D129]"
                        />
                        <Button
                          type="submit"
                          variant="primary"
                          className="h-11 px-5 bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold whitespace-nowrap"
                        >
                          <Plus size={16} />
                          <span>Block Domain</span>
                        </Button>
                      </form>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {selectedDevice.blockedDomains.map((dom) => (
                          <div
                            key={dom}
                            className="flex items-center justify-between px-3 py-2 rounded-[10px] bg-[#132E22] border border-white/10 text-[13px] font-mono"
                          >
                            <span className="truncate">{dom}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const next = selectedDevice.blockedDomains.filter((d) => d !== dom);
                                void applyDevicePatch(selectedDevice, {
                                  blockedDomains: next,
                                });
                              }}
                              className="w-6 h-6 rounded-full hover:bg-red-500/20 text-red-300 flex items-center justify-center cursor-pointer shrink-0"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
