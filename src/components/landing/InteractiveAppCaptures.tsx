/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Interactive Dual-App Phone Screen Captures & Parent-to-Child Remote Lock Animation
 * Demonstrates the unified Two-App Architecture:
 * 1. Bramble Parent (com.bramble.parent) — QR pairing, per-game timers, habit rewards & remote locks
 * 2. Bramble Child (com.bramble.kidsafe) — All ages under 18 (Curated Kids mode vs Unfiltered Teen mode + Habit Shield)
 */

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Check,
  Clock,
  ExternalLink,
  Gamepad2,
  Home,
  Lock,
  Moon,
  Play,
  Radio,
  Shield,
  ShieldCheck,
  Tv,
  Unlock,
  Zap,
} from 'lucide-react';
import { BrambleEmblem, BrambleLogo } from '../brand/BrambleLogos';

export type ShowcaseAppId = 'parent' | 'child';
export type DemoTargetMode = 'kids' | 'teen';
export type KidsFeedTab = 'home' | 'shorts' | 'channels';

export const BEDTIME_CHOICES = ['8:30 PM', '9:30 PM', '10:30 PM'] as const;

interface PhoneBezelProps {
  children: React.ReactNode;
  className?: string;
}

export const PhoneBezel: React.FC<PhoneBezelProps> = ({ children, className = '' }) => {
  return (
    <div
      className={`relative rounded-[32px] bg-[#132E22] p-[8px] shadow-[0_24px_48px_-16px_rgba(19,46,34,0.28)] border border-[#20392E] select-none ${className}`}
    >
      <div className="relative rounded-[25px] overflow-hidden bg-[#FAF8F2] flex flex-col h-full">
        {/* Android Status Strip */}
        <div className="h-6 px-4 bg-[#132E22] text-[#F4F1E8]/80 flex items-center justify-between text-[9px] font-mono shrink-0">
          <span className="tabular-nums">9:41</span>
          <div className="w-12 h-2.5 rounded-full bg-black/55" aria-hidden="true" />
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="w-2.5 h-1.5 rounded-[1px] bg-[#A7D129]" />
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[#F4F1E8]/70" />
          </div>
        </div>

        {/* Interactive App Screen */}
        <div className="relative flex-1 overflow-hidden flex flex-col">{children}</div>

        {/* Bottom Gesture Handle */}
        <div className="h-3.5 bg-black/5 flex items-center justify-center shrink-0">
          <div className="w-16 h-1 rounded-full bg-[#20392E]/25" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
};

interface ParentMiniCaptureProps {
  targetMode: DemoTargetMode;
  locked: boolean;
  bedtime: string;
  bonusGranted: boolean;
  onSelectTargetMode: (mode: DemoTargetMode) => void;
  onToggleLock: () => void;
  onSelectBedtime: (time: string) => void;
  onToggleBonus: () => void;
}

export const ParentMiniCapture: React.FC<ParentMiniCaptureProps> = ({
  targetMode,
  locked,
  bedtime,
  bonusGranted,
  onSelectTargetMode,
  onToggleLock,
  onSelectBedtime,
  onToggleBonus,
}) => {
  return (
    <div className="flex-1 bg-[#132E22] text-[#F4F1E8] p-3.5 flex flex-col justify-between gap-2.5 min-h-[382px]">
      {/* Parent Top Strip */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <BrambleEmblem size={20} variant="darkSurface" />
          <span className="text-[12px] font-bold tracking-tight">Bramble Parent</span>
        </div>
        <span className="font-mono text-[10px] text-[#A7D129]">Signed Policy</span>
      </div>

      {/* Paired Under-18 Profile Switcher */}
      <div className="space-y-1.5">
        <div className="text-[10px] text-[#C7D2B7] font-medium">Paired Child Profile</div>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[10px] bg-black/25">
          <button
            type="button"
            onClick={() => onSelectTargetMode('kids')}
            className={`py-1.5 px-2 rounded-[7px] text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              targetMode === 'kids'
                ? 'bg-[#A7D129] text-[#132E22]'
                : 'text-[#C7D2B7] hover:text-white'
            }`}
          >
            Maya · 9 yrs
          </button>
          <button
            type="button"
            onClick={() => onSelectTargetMode('teen')}
            className={`py-1.5 px-2 rounded-[7px] text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              targetMode === 'teen'
                ? 'bg-[#A7D129] text-[#132E22]'
                : 'text-[#C7D2B7] hover:text-white'
            }`}
          >
            Sam · 15 yrs
          </button>
        </div>
      </div>

      {/* Primary Remote Lock & Habit Bonus Control */}
      <div className="rounded-[14px] bg-[#20392E] border border-white/10 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] text-[#C7D2B7]">
              {targetMode === 'kids' ? 'Standard · Curated Mode' : 'Device Owner · Teen Mode'}
            </div>
            <div className="text-[13px] font-bold text-white">
              {locked ? 'Habit Shield Locked' : 'Game & Screen Timers Active'}
            </div>
          </div>
          {locked ? (
            <Lock size={16} className="text-[#A7D129] shrink-0" />
          ) : (
            <Unlock size={16} className="text-[#C7D2B7] shrink-0" />
          )}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onToggleLock}
          className={`w-full py-2 px-3 rounded-[9px] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            locked
              ? 'bg-[#F4F1E8] text-[#132E22] hover:bg-white'
              : 'bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23]'
          }`}
        >
          {locked ? <Unlock size={13} /> : <Lock size={13} />}
          <span>{locked ? 'Unlock Device Now' : 'Lock & Show Habit Shield'}</span>
        </motion.button>

        <button
          type="button"
          onClick={onToggleBonus}
          className={`w-full py-1.5 px-2.5 rounded-[8px] text-[10.5px] font-semibold flex items-center justify-between transition-colors cursor-pointer border ${
            bonusGranted
              ? 'bg-[#A7D129]/15 border-[#A7D129]/50 text-[#A7D129]'
              : 'bg-black/20 border-white/10 text-[#C7D2B7] hover:text-white'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Award size={12} />
            <span>30m Reading Check-in</span>
          </span>
          <span className="font-mono">{bonusGranted ? '+15m Granted' : 'Approve +15m'}</span>
        </button>
      </div>

      {/* Quiet Hours Strip */}
      <div className="rounded-[12px] bg-black/20 border border-white/10 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] text-[#C7D2B7]">
          <span className="flex items-center gap-1">
            <Moon size={11} className="text-[#A7D129]" />
            <span>AlarmManager Cutoff</span>
          </span>
          <span className="font-mono text-[#F4F1E8] tabular-nums">{bedtime}</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {BEDTIME_CHOICES.map((time) => (
            <button
              key={time}
              type="button"
              onClick={() => onSelectBedtime(time)}
              className={`py-1 rounded-[6px] font-mono text-[9.5px] tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                bedtime === time
                  ? 'bg-[#20392E] text-[#A7D129] border border-[#A7D129]/45'
                  : 'text-[#C7D2B7] hover:bg-white/5'
              }`}
            >
              {time.replace(' PM', 'p')}
            </button>
          ))}
        </div>
      </div>

      {/* Footer Rule Summary */}
      <div className="flex items-center justify-between text-[10px] text-[#C7D2B7] pt-1 border-t border-white/10">
        <span>{targetMode === 'kids' ? 'YouTube Curated · DNS Safe' : 'YouTube Full · Game Timers'}</span>
        <span className="font-mono text-[#A7D129] tabular-nums">
          {bonusGranted ? '135m/day' : '120m/day'}
        </span>
      </div>
    </div>
  );
};

interface KidsMiniCaptureProps {
  locked: boolean;
  bedtime: string;
  bonusGranted: boolean;
  activeTab: KidsFeedTab;
  onSelectTab: (tab: KidsFeedTab) => void;
}

export const KidsMiniCapture: React.FC<KidsMiniCaptureProps> = ({
  locked,
  bedtime,
  bonusGranted,
  activeTab,
  onSelectTab,
}) => {
  return (
    <div className="relative flex-1 bg-[#F4F1E8] text-[#242824] flex flex-col justify-between min-h-[382px]">
      {/* Pure Bramble Child Header — Zero Parent Settings */}
      <div className="px-3 py-2.5 bg-[#FAF8F2] border-b border-[#DCDDD3] flex items-center justify-between shrink-0">
        <BrambleLogo variant="horizontal" className="h-4 w-auto" />
        <span className="font-mono text-[9.5px] text-[#536B5E] whitespace-nowrap tabular-nums">
          {bonusGranted ? '+15m Bonus' : 'Under-13 Curated'}
        </span>
      </div>

      {/* Game Timer Bar */}
      <div className="px-3 py-1.5 bg-[#20392E] text-[#F4F1E8] flex items-center justify-between text-[10px] shrink-0">
        <span className="flex items-center gap-1.5">
          <Gamepad2 size={11} className="text-[#A7D129]" />
          <span>Minecraft Timer</span>
        </span>
        <span className="font-mono text-[#A7D129] tabular-nums">32m / 60m left</span>
      </div>

      {/* Animated Feed Content */}
      <div className="flex-1 p-2.5 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="kids-home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-2.5"
            >
              <div className="rounded-[12px] overflow-hidden border border-[#DCDDD3] bg-white">
                <div className="relative aspect-[16/9] bg-[#20392E]">
                  <img
                    src="/src/assets/images/thumb_space_cosmos_1796394321491.jpg"
                    alt="Exploring Jupiter Moons kids video preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end p-2">
                    <span className="text-[10px] font-mono text-white tabular-nums">9:14</span>
                  </div>
                  <div className="absolute right-2 bottom-2 w-6 h-6 rounded-full bg-[#A7D129] text-[#132E22] flex items-center justify-center">
                    <Play size={11} fill="currentColor" />
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[11px] font-bold text-[#20392E] leading-tight line-clamp-1">
                    Inside Europa&apos;s Hidden Ocean
                  </div>
                  <div className="text-[9.5px] text-[#536B5E] mt-0.5">Kurzgesagt · Approved</div>
                </div>
              </div>

              <div className="rounded-[12px] overflow-hidden border border-[#DCDDD3] bg-white">
                <div className="flex items-center gap-2 p-2">
                  <div className="w-16 h-11 rounded-[8px] overflow-hidden bg-[#20392E] shrink-0">
                    <img
                      src="/src/assets/images/thumb_science_course_1796394321426.jpg"
                      alt="Paper bridge engineering challenge thumbnail"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#20392E] truncate">
                      Backyard Squirrel Physics
                    </div>
                    <div className="text-[9.5px] text-[#536B5E] mt-0.5">Mark Rober · 14m</div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'shorts' && (
            <motion.div
              key="kids-shorts"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              <div className="relative h-[228px] rounded-[14px] overflow-hidden bg-[#132E22] border border-[#20392E]/20">
                <img
                  src="/src/assets/images/thumb_wildlife_cheetah_1796394323254.jpg"
                  alt="Fastest land sprint wildlife short"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex flex-col justify-end p-3 text-white">
                  <div className="text-[10px] font-mono text-[#A7D129]">Shorts · Curated</div>
                  <div className="text-[12px] font-bold leading-snug mt-0.5">
                    How Cheetahs Turn at 60 mph
                  </div>
                  <div className="text-[10px] text-white/80 mt-0.5">Nat Geo Kids</div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'channels' && (
            <motion.div
              key="kids-channels"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-2"
            >
              <div className="text-[10px] font-semibold text-[#536B5E]">
                Parent-Approved Channels
              </div>
              <div className="flex items-center gap-2.5 p-2 rounded-[10px] bg-white border border-[#DCDDD3]">
                <img
                  src="/src/assets/images/thumb_aviation_lift_1796394322254.jpg"
                  alt="Aviation aerodynamics channel"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#20392E] truncate">Mark Rober</div>
                  <div className="text-[9.5px] text-[#536B5E]">Science &amp; Builds</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-2 rounded-[10px] bg-white border border-[#DCDDD3]">
                <img
                  src="/src/assets/images/thumb_creative_craft_1796394323249.jpg"
                  alt="Hands-on crafts channel"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#20392E] truncate">SciShow Kids</div>
                  <div className="text-[9.5px] text-[#536B5E]">Crafts &amp; Nature</div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Tab Bar */}
      <div className="h-11 bg-[#FAF8F2] border-t border-[#DCDDD3] grid grid-cols-3 text-[10px] font-semibold shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeTab === 'home' ? 'text-[#20392E]' : 'text-[#536B5E]'
          }`}
        >
          <Home size={13} />
          <span>Home</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('shorts')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeTab === 'shorts' ? 'text-[#20392E]' : 'text-[#536B5E]'
          }`}
        >
          <Zap size={13} />
          <span>Shorts</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('channels')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeTab === 'channels' ? 'text-[#20392E]' : 'text-[#536B5E]'
          }`}
        >
          <Radio size={13} />
          <span>Channels</span>
        </button>
      </div>

      {/* Animated Habit Shield Lock Curtain */}
      <AnimatePresence>
        {locked && (
          <motion.div
            key="kids-lock-curtain"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 z-20 bg-[#132E22] text-[#F4F1E8] p-4 flex flex-col items-center justify-center text-center gap-3"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.22, delay: 0.05 }}
              className="w-12 h-12 rounded-[14px] bg-[#20392E] border border-[#A7D129]/40 flex items-center justify-center text-[#A7D129]"
            >
              <Lock size={22} />
            </motion.div>
            <div className="space-y-1">
              <div className="text-[14px] font-bold">Habit Shield Active</div>
              <p className="text-[11px] text-[#C7D2B7] leading-relaxed">
                Screen locked via DevicePolicyManager. Complete 30m reading to request bonus minutes.
              </p>
            </div>
            <div className="text-[10px] font-mono text-[#A7D129] tabular-nums">
              Quiet Hours · {bedtime}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface TeenMiniCaptureProps {
  locked: boolean;
  bedtime: string;
  bonusGranted: boolean;
}

export const TeenMiniCapture: React.FC<TeenMiniCaptureProps> = ({
  locked,
  bedtime,
  bonusGranted,
}) => {
  return (
    <div className="relative flex-1 bg-[#F4F1E8] text-[#242824] flex flex-col justify-between min-h-[382px]">
      {/* Unified Bramble Child Top Strip (13-17 Unfiltered Configuration) */}
      <div className="px-3 py-2.5 bg-[#FAF8F2] border-b border-[#DCDDD3] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <BrambleEmblem size={18} variant="color" />
          <span className="text-[11px] font-bold text-[#20392E]">Bramble Child</span>
        </div>
        <span className="font-mono text-[9.5px] text-[#536B5E]">13–17 · Unfiltered</span>
      </div>

      <div className="flex-1 p-3 flex flex-col justify-between gap-2">
        {/* Daily Balance + Bonus */}
        <div className="rounded-[14px] bg-[#20392E] text-[#F4F1E8] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[#C7D2B7]">Sam · Device Owner Tier</div>
              <div className="text-[14px] font-bold">Screen Balance</div>
            </div>
            <Shield size={16} className="text-[#A7D129]" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="text-[#C7D2B7] flex items-center gap-1">
                <Clock size={11} className="text-[#A7D129]" />
                <span>{bonusGranted ? '+15m habit reward' : 'Today'}</span>
              </span>
              <span className="font-mono font-bold tabular-nums">
                {bonusGranted ? '93m left of 135m' : '78m left of 120m'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div className="h-full w-[38%] rounded-full bg-[#A7D129]" />
            </div>
          </div>
        </div>

        {/* Per-Game Timer Cards */}
        <div className="space-y-1.5">
          <div className="rounded-[11px] bg-white border border-[#DCDDD3] p-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#20392E]">
              <span className="flex items-center gap-1.5">
                <Gamepad2 size={12} />
                <span>Roblox · Alarm Timer</span>
              </span>
              <span className="font-mono text-[10px] text-[#20392E] tabular-nums">28m left</span>
            </div>
            <p className="text-[10px] text-[#536B5E] mt-0.5 leading-snug">
              Unused minutes pause cleanly when you exit early.
            </p>
          </div>

          <div className="rounded-[11px] bg-white border border-[#DCDDD3] p-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#20392E]">
              <span className="flex items-center gap-1.5">
                <Tv size={12} />
                <span>YouTube Filtering</span>
              </span>
              <span className="font-mono text-[10px] text-[#536B5E]">Off (13+)</span>
            </div>
            <p className="text-[10px] text-[#536B5E] mt-0.5 leading-snug">
              Quiet hours begin at <span className="font-mono">{bedtime}</span>.
            </p>
          </div>
        </div>

        <div className="rounded-[10px] bg-[#20392E] text-[#F4F1E8] py-2 px-3 flex items-center justify-between text-[11px] font-semibold">
          <span>Open YouTube (Unfiltered)</span>
          <ExternalLink size={12} className="text-[#A7D129]" />
        </div>
      </div>

      {/* Animated Habit Shield Curtain */}
      <AnimatePresence>
        {locked && (
          <motion.div
            key="teen-lock-curtain"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 z-20 bg-[#132E22] text-[#F4F1E8] p-4 flex flex-col items-center justify-center text-center gap-3"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.22, delay: 0.05 }}
              className="w-12 h-12 rounded-[14px] bg-[#20392E] border border-[#A7D129]/40 flex items-center justify-center text-[#A7D129]"
            >
              <Lock size={22} />
            </motion.div>
            <div className="space-y-1">
              <div className="text-[14px] font-bold">Time&apos;s Up · Habit Shield</div>
              <p className="text-[11px] text-[#C7D2B7] leading-relaxed">
                Package suspended &amp; screen locked via Parent Console. Quiet hours begin at {bedtime}.
              </p>
            </div>
            <div className="text-[10px] font-mono text-[#A7D129]">Synced with Bramble Parent</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface HeroInteractiveLockStageProps {
  targetMode: DemoTargetMode;
  locked: boolean;
  bedtime: string;
  bonusGranted: boolean;
  kidsTab: KidsFeedTab;
  signalPulseId: number;
  onSelectTargetMode: (mode: DemoTargetMode) => void;
  onToggleLock: () => void;
  onSelectBedtime: (time: string) => void;
  onToggleBonus: () => void;
  onSelectKidsTab: (tab: KidsFeedTab) => void;
}

export const HeroInteractiveLockStage: React.FC<HeroInteractiveLockStageProps> = ({
  targetMode,
  locked,
  bedtime,
  bonusGranted,
  kidsTab,
  signalPulseId,
  onSelectTargetMode,
  onToggleLock,
  onSelectBedtime,
  onToggleBonus,
  onSelectKidsTab,
}) => {
  return (
    <div className="relative flex flex-col items-center">
      {/* Live Dual-Phone Stage */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-11 gap-4 sm:gap-2 items-center justify-items-center">
        {/* Left Bezel: Bramble Parent */}
        <div className="sm:col-span-5 w-full max-w-[264px] flex flex-col items-center gap-2">
          <PhoneBezel className="w-full">
            <ParentMiniCapture
              targetMode={targetMode}
              locked={locked}
              bedtime={bedtime}
              bonusGranted={bonusGranted}
              onSelectTargetMode={onSelectTargetMode}
              onToggleLock={onToggleLock}
              onSelectBedtime={onSelectBedtime}
              onToggleBonus={onToggleBonus}
            />
          </PhoneBezel>
          <span className="text-[11px] font-mono text-[#536B5E]">
            Bramble Parent · Rule &amp; Habit Console
          </span>
        </div>

        {/* Center Animated Signed Policy Sync Bridge */}
        <div className="sm:col-span-1 flex sm:flex-col items-center justify-center gap-1.5 py-1">
          <div className="relative w-12 h-0.5 sm:w-full sm:h-[2px] bg-[#DCDDD3] rounded-full overflow-hidden">
            <motion.div
              key={signalPulseId}
              initial={{ x: '-100%', opacity: 0.9 }}
              animate={{ x: '200%', opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-y-0 w-6 bg-[#A7D129] rounded-full"
            />
          </div>
          <span className="text-[10px] font-mono text-[#536B5E] whitespace-nowrap">
            {locked ? 'Shield' : 'Synced'}
          </span>
        </div>

        {/* Right Bezel: Unified Bramble Child (Curated Kids vs Unfiltered Teen view) */}
        <div className="sm:col-span-5 w-full max-w-[264px] flex flex-col items-center gap-2">
          <PhoneBezel className="w-full">
            <AnimatePresence mode="wait">
              {targetMode === 'kids' ? (
                <motion.div
                  key="stage-child-curated"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="flex-1 flex flex-col"
                >
                  <KidsMiniCapture
                    locked={locked}
                    bedtime={bedtime}
                    bonusGranted={bonusGranted}
                    activeTab={kidsTab}
                    onSelectTab={onSelectKidsTab}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="stage-child-teen"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="flex-1 flex flex-col"
                >
                  <TeenMiniCapture
                    locked={locked}
                    bedtime={bedtime}
                    bonusGranted={bonusGranted}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </PhoneBezel>
          <span className="text-[11px] font-mono text-[#536B5E]">
            Bramble Child · Under-18 Client
          </span>
        </div>
      </div>

      {/* Direct Interactive Guidance Caption */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[12px] text-[#536B5E]">
        <span>Tap either phone screen above or</span>
        <button
          type="button"
          onClick={onToggleLock}
          className="text-[12px] font-semibold text-[#20392E] underline underline-offset-4 hover:text-[#132E22] cursor-pointer whitespace-nowrap"
        >
          {locked ? 'Unlock Habit Shield' : 'Test remote lock'}
        </button>
      </div>
    </div>
  );
};

export const APP_CAPTURE_SPECS: Record<
  ShowcaseAppId,
  {
    packageId: string;
    audience: string;
    title: string;
    description: string;
    bullets: string[];
  }
> = {
  parent: {
    packageId: 'com.bramble.parent',
    audience: 'Parent phone',
    title: 'Bramble Parent Console',
    description:
      'Installed on your device to pair any under-18 Android phone via QR code or pairing code. Set daily screen-time step-downs, per-game timers, quiet hours, DNS blocked domains, and approve healthy habit bonuses.',
    bullets: [
      'Generate signed QR pairing codes (bramble://pair) and pre-paired APKs',
      'Inspect live Android OS health across UsageStats, AlarmManager, VPN & Accessibility',
      'Assign per-game budgets and approve offline habit bonus rewards in one tap',
    ],
  },
  child: {
    packageId: 'com.bramble.kidsafe',
    audience: 'Under-18 Android phone',
    title: 'Bramble Child (Standard & Device Owner)',
    description:
      'One tamper-resistant client for children and teenagers under 18. Switches automatically between curated YouTube filtering (for younger kids) and transparent game/schedule enforcement (for teens) with offline signed policy caching.',
    bullets: [
      'UsageStatsManager.queryEvents() pauses active game counters on screen lock',
      'Exact AlarmManager cutoffs + AccessibilityService kick-out preserve unused minutes',
      'Full-screen setShowWhenLocked(true) Habit Shield replaces cold-turkey cutoffs',
    ],
  },
};

export const ShowcaseCheckItem: React.FC<{ text: string }> = ({ text }) => (
  <div className="flex items-start gap-2.5 text-[14px] text-[#536B5E]">
    <Check size={16} className="text-[#20392E] shrink-0 mt-0.5" />
    <span>{text}</span>
  </div>
);

export const ShowcaseShieldNote: React.FC<{ locked: boolean }> = ({ locked }) => (
  <div className="flex items-center gap-2 text-[12px] font-mono text-[#536B5E]">
    <ShieldCheck size={14} className="text-[#20392E] shrink-0" />
    <span>{locked ? 'Habit Shield active on screen' : 'Live interactive app preview'}</span>
  </div>
);
