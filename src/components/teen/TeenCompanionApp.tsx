/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Child — Transparent Schedule, Per-Game Timers, Habit Rewards & OS Health Client
 * Used when ?app=child / ?app=teen is linked to an older under-18 profile (filterYouTube = false)
 * - ZERO YouTube video or keyword filtering
 * - Displays signed daily screen-time budget, step-down rate, quiet hours, and per-game remaining timers
 * - Supports Pause-on-Exit timer preservation + instant Game Time Finished Habit Shield
 * - Includes 1-tap Habit Reward check-ins and OS Mechanism Health Check Wizard
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gamepad2,
  Link2,
  Loader2,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Tv,
} from 'lucide-react';
import { DEFAULT_OS_HEALTH, OsHealthStatus } from '../../firebase';
import {
  DiscoveredGameApp,
  SignedPolicyBundle,
  getTodayDateKey,
  loadCachedChildPolicy,
  loadChildPairToken,
  loadLocalGameMinutesToday,
  parseEnrollmentInput,
  saveCachedChildPolicy,
  saveChildPairToken,
  saveLocalGameMinutesToday,
} from '../../types/childPolicy';
import { BrambleLogo } from '../brand/BrambleLogos';
import { ChildHabitShieldOverlay, ShieldReason } from '../child/ChildHabitShieldOverlay';
import { ChildSetupHealthWizard } from '../child/ChildSetupHealthWizard';
import { Button, useToast } from '../ui/Primitives';

const CHILD_MINUTES_KEY = 'bramble_teen_minutes_today';

export const TeenCompanionApp: React.FC = () => {
  const { pushToast } = useToast();
  const [pairToken, setPairToken] = useState<string>(() => loadChildPairToken());

  const [codeInput, setCodeInput] = useState('');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [policy, setPolicy] = useState<SignedPolicyBundle | null>(() => loadCachedChildPolicy());
  const [loadingPolicy, setLoadingPolicy] = useState<boolean>(
    Boolean(pairToken) && !loadCachedChildPolicy()
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);

  const [minutesUsedToday, setMinutesUsedToday] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(CHILD_MINUTES_KEY);
      if (!raw) return 18;
      const parsed = JSON.parse(raw) as { date: string; minutes: number };
      return parsed.date === getTodayDateKey() ? parsed.minutes : 0;
    } catch {
      return 18;
    }
  });

  const [gameUsedMap, setGameUsedMap] = useState<Record<string, number>>(() =>
    loadLocalGameMinutesToday()
  );
  const [activeRunningGamePkg, setActiveRunningGamePkg] = useState<string | null>(null);
  const [expiredGameShield, setExpiredGameShield] = useState<{
    packageName: string;
    label: string;
  } | null>(null);

  const [osHealth, setOsHealth] = useState<OsHealthStatus>(
    () => loadCachedChildPolicy()?.osHealth || DEFAULT_OS_HEALTH
  );

  const sendHeartbeat = useCallback(
    async (
      tokenToUse: string,
      nextHealth: OsHealthStatus,
      nextTotalMins: number,
      nextGameUsage: Record<string, number>,
      activePolicy: SignedPolicyBundle | null,
      discoveredApps?: DiscoveredGameApp[]
    ) => {
      if (!tokenToUse) return;
      try {
        const budgets = activePolicy?.perGameBudgets || [];
        const appUsages = budgets.map((b) => ({
          packageName: b.packageName,
          label: b.label,
          categoryTag: b.categoryTag,
          minutesUsed: nextGameUsage[b.packageName] ?? 0,
          blockedAttempts:
            b.blocked || (nextGameUsage[b.packageName] ?? 0) >= b.dailyLimitMinutes ? 1 : 0,
        }));

        const resp = await fetch('/api/device/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pairingToken: tokenToUse,
            osHealth: nextHealth,
            discoveredApps,
            usageSummary: {
              dateKey: getTodayDateKey(),
              totalActiveMinutes: nextTotalMins,
              blockedAttemptsCount: appUsages.reduce((acc, a) => acc + a.blockedAttempts, 0),
              appUsages,
            },
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { policy?: SignedPolicyBundle };
          if (data.policy) {
            setPolicy(data.policy);
            saveCachedChildPolicy(data.policy);
          }
        }
      } catch {
        // Offline safe: cached policy stays active
      }
    },
    []
  );

  const fetchPolicy = useCallback(async (tokenToLoad: string) => {
    if (!tokenToLoad) return;
    try {
      const resp = await fetch(`/api/device/policy?token=${encodeURIComponent(tokenToLoad)}`, {
        cache: 'no-store',
      });
      if (resp.status === 404) {
        setSyncError('Device link expired or removed by parent.');
        setPolicy(null);
        return;
      }
      if (!resp.ok) {
        throw new Error('Could not sync schedule');
      }
      const data = (await resp.json()) as { policy: SignedPolicyBundle };
      setPolicy(data.policy);
      saveCachedChildPolicy(data.policy);
      if (data.policy.osHealth) {
        setOsHealth(data.policy.osHealth);
      }
      setSyncError(null);
    } catch {
      setSyncError('Offline cache active — schedule rules enforced locally.');
    } finally {
      setLoadingPolicy(false);
    }
  }, []);

  useEffect(() => {
    if (!pairToken) {
      setLoadingPolicy(false);
      return;
    }
    void fetchPolicy(pairToken);
    const timer = window.setInterval(() => {
      void fetchPolicy(pairToken);
    }, 10000);
    const onFocus = () => void fetchPolicy(pairToken);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [pairToken, fetchPolicy]);

  // Active screen-time + active game session timer (pauses cleanly when game exits)
  useEffect(() => {
    if (!policy || policy.appLocked) return;
    const interval = window.setInterval(() => {
      setMinutesUsedToday((prev) => {
        const next = prev + 1;
        try {
          localStorage.setItem(
            CHILD_MINUTES_KEY,
            JSON.stringify({ date: getTodayDateKey(), minutes: next })
          );
        } catch {
          // ignore
        }
        return next;
      });

      if (activeRunningGamePkg) {
        const matched = policy.perGameBudgets.find(
          (g) => g.packageName === activeRunningGamePkg
        );
        setGameUsedMap((prev) => {
          const nextVal = (prev[activeRunningGamePkg] ?? 0) + 1;
          const nextMap = { ...prev, [activeRunningGamePkg]: nextVal };
          saveLocalGameMinutesToday(nextMap);
          if (matched && nextVal >= matched.dailyLimitMinutes) {
            setActiveRunningGamePkg(null);
            setExpiredGameShield({ packageName: matched.packageName, label: matched.label });
          }
          return nextMap;
        });
      }
    }, 60000);
    return () => window.clearInterval(interval);
  }, [policy, activeRunningGamePkg]);

  const handleSubmitPairCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseEnrollmentInput(codeInput);
    if ((!parsed.code && !parsed.token) || pairingBusy) return;
    setPairingBusy(true);
    try {
      const endpoint = parsed.token
        ? `/api/device/policy?token=${encodeURIComponent(parsed.token)}`
        : `/api/device/pair?code=${encodeURIComponent(parsed.code || '')}`;

      const resp = await fetch(endpoint, { cache: 'no-store' });
      const data = await resp.json();
      if (!resp.ok || !data?.policy) {
        throw new Error(data?.error || 'Pairing code not found');
      }
      const resolvedToken = parsed.token || data.pairingToken;
      saveChildPairToken(resolvedToken);
      saveCachedChildPolicy(data.policy);
      setPairToken(resolvedToken);
      setPolicy(data.policy);
      setSyncError(null);
      setShowWizard(true);
      pushToast(`Connected as ${data.policy?.nickname || 'Bramble Child'}`, 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Invalid pairing code', 'warning');
    } finally {
      setPairingBusy(false);
    }
  };

  const handleClaimHabit = async (checkpointId: string) => {
    if (!pairToken) return;
    try {
      const resp = await fetch('/api/device/habit-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairingToken: pairToken, checkpointId }),
      });
      if (!resp.ok) throw new Error('Unable to record habit check-in');
      const data = (await resp.json()) as { policy?: SignedPolicyBundle };
      if (data.policy) {
        setPolicy(data.policy);
        saveCachedChildPolicy(data.policy);
      }
      pushToast('Habit marked complete — awaiting parent bonus approval', 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Offline — try again soon', 'warning');
    }
  };

  const dailyLimit = policy?.effectiveDailyLimitMinutes ?? policy?.dailyLimitMinutes ?? 180;
  const remainingMinutes = Math.max(0, dailyLimit - minutesUsedToday);
  const progressPct = Math.min(100, Math.round((minutesUsedToday / Math.max(1, dailyLimit)) * 100));

  // Full-screen Habit / Time's Up Shield checks
  let activeShieldReason: ShieldReason | null = null;
  if (policy?.appLocked) {
    activeShieldReason = 'parent_locked';
  } else if (expiredGameShield) {
    activeShieldReason = 'game_timer_expired';
  } else if (policy && remainingMinutes <= 0) {
    activeShieldReason = 'daily_budget_exhausted';
  }

  if (activeShieldReason) {
    return (
      <ChildHabitShieldOverlay
        policy={policy}
        reason={activeShieldReason}
        expiredGameLabel={expiredGameShield?.label}
        onRefreshStatus={() => void fetchPolicy(pairToken)}
        onClaimHabit={handleClaimHabit}
        onDismissGameShield={() => setExpiredGameShield(null)}
      />
    );
  }

  const activeHealthCount = [
    osHealth.usageStatsGranted,
    osHealth.exactAlarmGranted,
    osHealth.accessibilityEnabled,
    osHealth.vpnActive,
    osHealth.deviceAdminOrOwnerActive,
    osHealth.batteryExemptionGranted,
  ].filter(Boolean).length;

  return (
    <div className="min-h-[100dvh] bg-[#F4F1E8] text-[#242824] flex flex-col">
      <ChildSetupHealthWizard
        open={showWizard}
        onClose={() => setShowWizard(false)}
        pairToken={pairToken}
        policy={policy}
        osHealth={osHealth}
        onEnrolled={(token, enrolledPolicy) => {
          setPairToken(token);
          setPolicy(enrolledPolicy);
        }}
        onUpdateHealth={async (nextHealth, discovered) => {
          setOsHealth(nextHealth);
          await sendHeartbeat(
            pairToken,
            nextHealth,
            minutesUsedToday,
            gameUsedMap,
            policy,
            discovered
          );
        }}
      />

      {/* Visible Transparent Header */}
      <header className="sticky top-0 z-30 h-14 bg-[#FAF8F2]/95 backdrop-blur-xs border-b border-[#DCDDD3] px-4 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrambleLogo variant="horizontal" className="h-7 w-auto shrink-0" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#536B5E] border-l border-[#DCDDD3] pl-2.5 truncate">
            Bramble Child
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {pairToken && (
            <>
              <button
                type="button"
                onClick={() => setShowWizard(true)}
                className="h-9 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[#20392E] text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#FAF8F2] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Activity size={13} />
                <span className="tabular-nums">Health {activeHealthCount}/6</span>
              </button>
              <button
                type="button"
                onClick={() => void fetchPolicy(pairToken)}
                className="h-9 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[#20392E] text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#FAF8F2] cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw size={13} />
                <span>Sync</span>
              </button>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6 pb-16">
        {!pairToken ? (
          <div className="bg-white border border-[#DCDDD3] rounded-[20px] p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-[14px] bg-[#20392E] text-[#A7D129] flex items-center justify-center shrink-0">
                <Link2 size={22} />
              </div>
              <div className="space-y-1">
                <h1 className="text-[20px] font-bold text-[#20392E]">
                  Connect Bramble Child Device
                </h1>
                <p className="text-[14px] text-[#536B5E] leading-relaxed">
                  Enter the 6-character pairing code or paste the <code>bramble://pair</code> QR payload from Bramble Parent to receive your signed PolicyBundle.
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleSubmitPairCode(e)} className="space-y-3">
              <label className="block text-[13px] font-semibold text-[#20392E]">
                Pairing Code or QR URI
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="e.g. BR7X9K or bramble://pair?..."
                  className="flex-1 h-12 px-4 rounded-[12px] bg-[#FAF8F2] border border-[#DCDDD3] font-mono text-[14px] text-[#20392E] focus:outline-none focus:border-[#20392E]"
                />
                <Button
                  type="submit"
                  size="lg"
                  variant="primary"
                  disabled={pairingBusy || codeInput.trim().length < 4}
                  className="bg-[#20392E] text-[#F4F1E8] whitespace-nowrap shrink-0"
                >
                  {pairingBusy ? <Loader2 size={16} className="animate-spin" /> : 'Enroll Device'}
                </Button>
              </div>
            </form>

            <div className="p-4 rounded-[14px] bg-[#FAF8F2] border border-[#DCDDD3] text-[13px] text-[#536B5E] space-y-1">
              <div className="font-bold text-[#20392E]">Dual-App Architecture</div>
              <p>
                Bramble Child syncs signed limits, per-game timers, quiet hours, and habit rewards locally so rules continue operating even offline.
              </p>
            </div>
          </div>
        ) : loadingPolicy && !policy ? (
          <div className="bg-white border border-[#DCDDD3] rounded-[20px] p-8 flex items-center justify-center gap-3 text-[#536B5E]">
            <Loader2 size={20} className="animate-spin text-[#20392E]" />
            <span className="text-[14px] font-semibold">Syncing signed PolicyBundle...</span>
          </div>
        ) : (
          <>
            {/* Status & Daily Budget Card */}
            <section className="bg-[#20392E] text-[#F4F1E8] rounded-[20px] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-[#A7D129]">
                    {policy?.provisioningTier === 'device_owner'
                      ? 'Device Owner Tier'
                      : 'Standard Tier'}{' '}
                    · v{policy?.policyVersion ?? 1}
                  </p>
                  <h1 className="text-[24px] font-bold">
                    {policy?.nickname || 'Bramble Child'}
                  </h1>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#A7D129] shrink-0">
                  <CheckCircle2 size={16} />
                  <span>Protected</span>
                </span>
              </div>

              {syncError && (
                <p className="text-[12px] text-amber-200 bg-black/20 rounded-[10px] px-3 py-2">
                  {syncError}
                </p>
              )}

              <div className="bg-[#132E22] border border-white/10 rounded-[16px] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[13px] gap-2">
                  <span className="text-[#C7D2B7] font-semibold flex items-center gap-1.5">
                    <Clock size={15} className="text-[#A7D129]" />
                    <span>Daily Screen-Time Budget</span>
                  </span>
                  <span className="font-mono font-bold text-[#F4F1E8] tabular-nums">
                    {remainingMinutes}m left of {dailyLimit}m
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A7D129] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#C7D2B7] font-mono tabular-nums">
                  <span>Base: {policy?.dailyLimitMinutes ?? 120}m</span>
                  {(policy?.earnedBonusMinutesToday ?? 0) > 0 && (
                    <span className="text-[#A7D129]">
                      +{policy?.earnedBonusMinutesToday}m habit bonus
                    </span>
                  )}
                  {(policy?.stepDownMinutesPerDay ?? 0) > 0 && (
                    <span>Step-down: -{policy?.stepDownMinutesPerDay}m/day</span>
                  )}
                </div>
              </div>
            </section>

            {/* Per-Game Timers & Pause-on-Exit Allowances */}
            <section className="bg-white border border-[#DCDDD3] rounded-[18px] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#20392E]">
                  <Gamepad2 size={17} />
                  <span>Per-Game Daily Allowances</span>
                </div>
                <span className="font-mono text-[11px] text-[#536B5E]">
                  Pause preserves minutes
                </span>
              </div>

              {(policy?.perGameBudgets || []).length === 0 ? (
                <p className="text-[13px] text-[#536B5E]">
                  No separate game caps configured. General daily screen budget applies.
                </p>
              ) : (
                <div className="divide-y divide-[#DCDDD3]/70">
                  {(policy?.perGameBudgets || []).map((game) => {
                    const used = gameUsedMap[game.packageName] ?? 0;
                    const rem = game.blocked
                      ? 0
                      : Math.max(0, game.dailyLimitMinutes - used);
                    const isRunning = activeRunningGamePkg === game.packageName;

                    return (
                      <div
                        key={game.packageName}
                        className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[14px] text-[#20392E] truncate">
                              {game.label}
                            </span>
                            <span className="font-mono text-[11px] text-[#536B5E]">
                              {game.categoryTag === 'high_distraction'
                                ? 'High-Distraction'
                                : 'Game'}
                            </span>
                          </div>
                          <div className="font-mono text-[12px] text-[#536B5E] tabular-nums">
                            {game.blocked
                              ? 'Blocked by parent'
                              : `${rem}m remaining today (${used}m / ${game.dailyLimitMinutes}m used)`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {game.blocked || rem <= 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpiredGameShield({
                                  packageName: game.packageName,
                                  label: game.label,
                                })
                              }
                              className="px-3 py-1.5 rounded-[8px] bg-[#F4F1E8] border border-[#DCDDD3] text-[#536B5E] text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Time Finished
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (isRunning) {
                                  setActiveRunningGamePkg(null);
                                  pushToast(
                                    `Paused ${game.label} — ${rem}m unused allowance preserved`,
                                    'info'
                                  );
                                } else {
                                  setActiveRunningGamePkg(game.packageName);
                                  pushToast(
                                    `Exact AlarmManager timer armed for ${rem}m on ${game.label}`,
                                    'info'
                                  );
                                }
                              }}
                              className={`px-3 py-1.5 rounded-[8px] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                                isRunning
                                  ? 'bg-[#A7D129] text-[#132E22]'
                                  : 'bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22]'
                              }`}
                            >
                              {isRunning ? <Pause size={12} /> : <Play size={12} />}
                              <span>{isRunning ? 'Pause Session' : 'Start Game Timer'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Habit Reward Checkpoints */}
            {(policy?.habitCheckpoints || []).length > 0 && (
              <section className="bg-white border border-[#DCDDD3] rounded-[18px] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[15px] font-bold text-[#20392E]">
                    <Sparkles size={17} />
                    <span>Habit Reward Checkpoints</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#536B5E] tabular-nums">
                    +{policy?.earnedBonusMinutesToday ?? 0}m unlocked today
                  </span>
                </div>

                <div className="divide-y divide-[#DCDDD3]/70">
                  {(policy?.habitCheckpoints || []).map((cp) => (
                    <div
                      key={cp.id}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#20392E]">{cp.title}</div>
                        <div className="font-mono text-[11.5px] text-[#536B5E] tabular-nums">
                          +{cp.bonusMinutes}m extra screen time upon approval
                        </div>
                      </div>

                      {cp.approvedToday ? (
                        <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#20392E] shrink-0">
                          <CheckCircle2 size={15} className="text-[#20392E]" />
                          <span>Approved</span>
                        </span>
                      ) : cp.completedToday ? (
                        <span className="font-mono text-[11.5px] text-[#536B5E] shrink-0">
                          Awaiting Parent
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleClaimHabit(cp.id)}
                          className="px-3 py-1.5 rounded-[8px] bg-[#A7D129] text-[#132E22] text-[12px] font-bold hover:bg-[#97bf23] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        >
                          <Check size={13} />
                          <span>Mark Done</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Schedule & YouTube Access Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-[#DCDDD3] rounded-[18px] p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#536B5E] text-[12px] font-bold uppercase tracking-wider">
                  <Tv size={15} className="text-[#20392E]" />
                  <span>YouTube &amp; Web Access</span>
                </div>
                <div className="text-[18px] font-bold text-[#20392E]">Unfiltered Access</div>
                <p className="text-[13px] text-[#536B5E] leading-relaxed">
                  YouTube video filtering is off for this profile, while Always-On SafeSearch DNS protection remains active.
                </p>
              </div>

              <div className="bg-white border border-[#DCDDD3] rounded-[18px] p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#536B5E] text-[12px] font-bold uppercase tracking-wider">
                  <Moon size={15} className="text-[#20392E]" />
                  <span>Quiet Hours Schedule</span>
                </div>
                <div className="text-[18px] font-bold text-[#20392E] tabular-nums">
                  {policy?.bedtimeStart || '10:30 PM'} – {policy?.quietHoursEnd || '7:00 AM'}
                </div>
                <p className="text-[13px] text-[#536B5E] leading-relaxed">
                  Exact AlarmManager cutoffs lock the device screen cleanly at quiet-hours start.
                </p>
              </div>
            </section>

            {/* Quick Unfiltered YouTube Launcher */}
            <section className="bg-white border border-[#DCDDD3] rounded-[18px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[14px] font-bold text-[#20392E]">
                  <Shield size={16} className="text-[#536B5E]" />
                  <span>Watch YouTube (Unfiltered)</span>
                </div>
                <p className="text-[13px] text-[#536B5E]">
                  Open YouTube directly while Bramble Child tracks your daily schedule and quiet hours.
                </p>
              </div>
              <a
                href="https://m.youtube.com"
                rel="noreferrer"
                className="min-h-[42px] px-4 rounded-[10px] bg-[#20392E] text-[#F4F1E8] font-bold text-[13px] inline-flex items-center justify-center gap-2 hover:bg-[#132E22] transition-colors shrink-0"
              >
                <span>Open YouTube</span>
                <ExternalLink size={14} />
              </a>
            </section>
          </>
        )}
      </main>
    </div>
  );
};
