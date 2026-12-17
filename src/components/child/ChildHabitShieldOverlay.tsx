/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 2 Section 3.2: Lock-Screen / Habit Shield Overlay for Bramble Child
 * Shown on remote lock, quiet hours cutoff, daily screen budget completion, or expired game timer.
 * Never displays local PIN unlock UI; lets child complete and submit pre-approved offline habits.
 */

import React, { useState } from 'react';
import { Check, CheckCircle2, Clock, Lock, Moon, RefreshCw, Sparkles } from 'lucide-react';
import { SignedPolicyBundle } from '../../types/childPolicy';
import { Button } from '../ui/Primitives';

export type ShieldReason =
  | 'parent_locked'
  | 'quiet_hours'
  | 'daily_budget_exhausted'
  | 'game_timer_expired';

interface ChildHabitShieldOverlayProps {
  policy: SignedPolicyBundle | null;
  reason: ShieldReason;
  expiredGameLabel?: string;
  bedtimeFallback?: string;
  onRefreshStatus: () => void;
  onClaimHabit: (checkpointId: string) => Promise<void>;
  onDismissGameShield?: () => void;
}

export const ChildHabitShieldOverlay: React.FC<ChildHabitShieldOverlayProps> = ({
  policy,
  reason,
  expiredGameLabel,
  bedtimeFallback = '9:00 PM',
  onRefreshStatus,
  onClaimHabit,
  onDismissGameShield,
}) => {
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const headline =
    reason === 'game_timer_expired'
      ? `${expiredGameLabel || 'Game'} Time Finished`
      : reason === 'daily_budget_exhausted'
      ? 'Daily Screen Budget Complete'
      : reason === 'quiet_hours'
      ? 'Quiet Hours Active'
      : 'Time for a Break';

  const description =
    reason === 'game_timer_expired'
      ? `Today's allowance for ${
          expiredGameLabel || 'this game'
        } reached 0m. Unused minutes on other apps stay preserved until tomorrow.`
      : reason === 'daily_budget_exhausted'
      ? `You reached today's ${
          policy?.effectiveDailyLimitMinutes ?? 120
        }m allowance. Complete an approved offline habit below to earn bonus minutes.`
      : `Screen access pauses right now. Schedule resumes at ${
          policy?.quietHoursEnd || '7:00 AM'
        } (Quiet hours: ${policy?.bedtimeStart || bedtimeFallback}).`;

  const checkpoints = policy?.habitCheckpoints || [];

  const handleRefresh = async () => {
    setChecking(true);
    try {
      await Promise.resolve(onRefreshStatus());
    } finally {
      setTimeout(() => setChecking(false), 350);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#132E22] text-[#F4F1E8] flex flex-col items-center justify-center p-5 sm:p-8">
      <div className="max-w-md w-full bg-[#20392E] border border-white/15 rounded-[24px] p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-[18px] bg-[#132E22] border border-[#A7D129]/40 text-[#A7D129] flex items-center justify-center mx-auto">
            {reason === 'game_timer_expired' ? (
              <Clock size={30} />
            ) : reason === 'quiet_hours' ? (
              <Moon size={30} />
            ) : (
              <Lock size={30} />
            )}
          </div>

          {policy?.nickname && (
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#A7D129]">
              {policy.nickname} · {policy.provisioningTier === 'device_owner' ? 'Managed Device' : 'Standard Tier'}
            </p>
          )}

          <h1 className="text-[24px] font-extrabold tracking-tight">{headline}</h1>
          <p className="text-[13.5px] text-[#C7D2B7] leading-relaxed">{description}</p>
        </div>

        {/* Habit Reward Checkpoints */}
        {checkpoints.length > 0 && (
          <div className="bg-[#132E22] border border-white/10 rounded-[16px] p-4 space-y-3">
            <div className="flex items-center justify-between text-[12px] font-bold">
              <span className="flex items-center gap-1.5 text-[#F4F1E8]">
                <Sparkles size={14} className="text-[#A7D129]" />
                <span>Offline Habit Check-ins</span>
              </span>
              <span className="font-mono text-[#A7D129] tabular-nums">
                +{policy?.earnedBonusMinutesToday ?? 0}m earned
              </span>
            </div>

            <div className="divide-y divide-white/10">
              {checkpoints.map((cp) => (
                <div
                  key={cp.id}
                  className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#F4F1E8] leading-snug">
                      {cp.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#C7D2B7] tabular-nums">
                      +{cp.bonusMinutes}m bonus on parent approval
                    </p>
                  </div>

                  {cp.approvedToday ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A7D129] shrink-0">
                      <CheckCircle2 size={14} />
                      <span>Approved</span>
                    </span>
                  ) : cp.completedToday ? (
                    <span className="text-[11px] font-mono text-[#C7D2B7] shrink-0">
                      Pending Parent
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={claimingId === cp.id}
                      onClick={async () => {
                        setClaimingId(cp.id);
                        try {
                          await onClaimHabit(cp.id);
                        } finally {
                          setClaimingId(null);
                        }
                      }}
                      className="px-3 py-1.5 rounded-[8px] bg-[#A7D129] text-[#132E22] text-[11px] font-bold hover:bg-[#97bf23] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 inline-flex items-center gap-1"
                    >
                      <Check size={12} />
                      <span>{claimingId === cp.id ? 'Saving...' : 'Mark Done'}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <Button
            size="lg"
            variant="primary"
            onClick={() => void handleRefresh()}
            className="w-full h-12 rounded-[12px] bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold"
          >
            <RefreshCw size={16} className={checking ? 'animate-spin' : ''} />
            <span>Check Parent Status</span>
          </Button>

          {reason === 'game_timer_expired' && onDismissGameShield && (
            <button
              type="button"
              onClick={onDismissGameShield}
              className="w-full h-11 rounded-[12px] bg-white/10 hover:bg-white/15 text-[#F4F1E8] text-[13px] font-semibold cursor-pointer transition-colors"
            >
              Return to Bramble Home
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
