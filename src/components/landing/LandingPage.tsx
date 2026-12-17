/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Explanatory Simple-Hero Landing Page
 * - Single-hero showcase clearly explaining the two-app Bramble Parent + Bramble Child architecture
 * - Plain-language explanations of age-adaptive YouTube curation, per-game timers, bedtime Habit Shield, and Safe DNS
 * - Live interactive dual-phone preview + unified "Sign Up / Sign In" action
 */

import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Clock,
  Gamepad2,
  ShieldCheck,
  Tv,
} from 'lucide-react';
import { BrambleLogo } from '../brand/BrambleLogos';
import {
  DemoTargetMode,
  HeroInteractiveLockStage,
  KidsFeedTab,
} from './InteractiveAppCaptures';

interface LandingPageProps {
  parentAuthenticated: boolean;
  developerAuthenticated: boolean;
  onOpenAuthModal: () => void;
}

const EXPLANATORY_POINTS = [
  {
    icon: Tv,
    title: 'Age-adaptive YouTube & Safe Browsing',
    detail:
      'Younger kids only watch parent-approved channels with zero rabbit holes. Older teens keep full YouTube while Always-On family DNS still blocks adult sites and unsafe APKs.',
  },
  {
    icon: Gamepad2,
    title: 'Exact per-game budgets that save unused minutes',
    detail:
      'Set individual daily limits on games like Roblox or Minecraft. When your child exits early, the timer pauses so unused minutes stay banked for later.',
  },
  {
    icon: Clock,
    title: 'Calm bedtime switch-offs with a Habit Shield',
    detail:
      'When quiet hours begin or daily limits run out, the phone locks cleanly to a calm Bramble screen showing when access returns—no harsh hardware shutdowns.',
  },
  {
    icon: Award,
    title: 'Monitored withdrawal & earned bonus time',
    detail:
      'Step down screen time gradually and let kids check off offline reading, homework, or chores to request extra minutes approved from your phone.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  parentAuthenticated,
  developerAuthenticated,
  onOpenAuthModal,
}) => {
  const [targetMode, setTargetMode] = useState<DemoTargetMode>('kids');
  const [demoLocked, setDemoLocked] = useState(false);
  const [bedtime, setBedtime] = useState('9:30 PM');
  const [bonusGranted, setBonusGranted] = useState(false);
  const [kidsTab, setKidsTab] = useState<KidsFeedTab>('home');
  const [signalPulseId, setSignalPulseId] = useState(1);

  const primaryCtaLabel = parentAuthenticated
    ? 'Open Parent Hub'
    : developerAuthenticated
    ? 'Open Developer Preview'
    : 'Sign Up / Sign In';

  const triggerSignal = () => setSignalPulseId((n) => n + 1);

  return (
    <div className="min-h-screen bg-[#F4F1E8] text-[#242824] flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-[#DCDDD3] px-4 sm:px-8 shrink-0">
        <div className="max-w-[1220px] mx-auto h-full flex items-center justify-between gap-8">
          <a href="#top" className="flex items-center whitespace-nowrap shrink-0">
            <BrambleLogo variant="horizontal" className="h-7 w-auto" />
          </a>

          <button
            type="button"
            onClick={onOpenAuthModal}
            className="min-h-[40px] px-4 py-2 rounded-[10px] bg-[#20392E] text-[#F4F1E8] text-[13px] font-bold hover:bg-[#132E22] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {primaryCtaLabel}
          </button>
        </div>
      </header>

      {/* Explanatory Single Hero */}
      <main id="top" className="flex-1 flex items-center">
        <section className="w-full py-10 sm:py-14">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Clear Explanation & Action */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <p className="text-[13px] font-medium text-[#536B5E]">
                  Two Paired Android Apps · All Ages Under 18
                </p>

                <h1
                  className="font-extrabold tracking-tight leading-[1.06] text-[#20392E] text-balance"
                  style={{ fontSize: 'clamp(2.4rem, 4.1vw, 3.5rem)' }}
                >
                  A safer space to grow.
                </h1>

                <p className="text-[15.5px] sm:text-[16px] text-[#242824]/85 leading-relaxed max-w-xl">
                  Instead of putting settings where kids can turn them off, Bramble separates
                  supervision into two paired Android apps: <strong>Bramble Parent</strong> on your
                  phone to set rules and approve bonus time, and <strong>Bramble Child</strong> on
                  your child&apos;s or teen&apos;s phone to enforce limits calmly.
                </p>
              </div>

              {/* 4 Concise Product Explanations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-2 border-t border-[#DCDDD3]">
                {EXPLANATORY_POINTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="space-y-1 pt-2">
                      <div className="flex items-center gap-2 text-[14px] font-bold text-[#20392E]">
                        <Icon size={15} className="text-[#20392E] shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-[13px] text-[#536B5E] leading-relaxed">{item.detail}</p>
                    </div>
                  );
                })}
              </div>

              {/* Primary Action + Setup Explanation */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="min-h-[48px] px-6 py-3 rounded-[12px] bg-[#20392E] text-[#F4F1E8] text-[15px] font-bold inline-flex items-center justify-center gap-2.5 hover:bg-[#132E22] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck size={17} className="text-[#A7D129]" />
                  <span>{primaryCtaLabel}</span>
                  <ArrowRight size={15} />
                </button>

                <p className="text-[12.5px] text-[#536B5E] leading-snug max-w-xs">
                  Create or sign in to a parent account to generate a QR pairing code and download
                  both Android apps.
                </p>
              </div>
            </div>

            {/* Right Column: Live Interactive Dual-App Preview */}
            <div className="lg:col-span-6 space-y-3">
              <div className="text-center lg:text-left space-y-0.5">
                <div className="text-[13px] font-bold text-[#20392E]">
                  Try how Bramble Parent controls Bramble Child live
                </div>
                <p className="text-[12.5px] text-[#536B5E]">
                  Switch between Maya (9 yrs, Curated YouTube) and Sam (15 yrs, Teen Mode), test
                  bedtime cutoffs, or lock the child screen below.
                </p>
              </div>

              <HeroInteractiveLockStage
                targetMode={targetMode}
                locked={demoLocked}
                bedtime={bedtime}
                bonusGranted={bonusGranted}
                kidsTab={kidsTab}
                signalPulseId={signalPulseId}
                onSelectTargetMode={(mode) => {
                  setTargetMode(mode);
                  triggerSignal();
                }}
                onToggleLock={() => {
                  setDemoLocked((prev) => !prev);
                  triggerSignal();
                }}
                onSelectBedtime={(time) => {
                  setBedtime(time);
                  triggerSignal();
                }}
                onToggleBonus={() => {
                  setBonusGranted((prev) => !prev);
                  triggerSignal();
                }}
                onSelectKidsTab={setKidsTab}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#DCDDD3] py-6 px-4 sm:px-8 shrink-0">
        <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-[#536B5E]">
          <div className="flex items-center gap-3">
            <BrambleLogo variant="horizontal" className="h-5 w-auto" />
            <span aria-hidden="true">·</span>
            <span>A safer space to grow.</span>
          </div>

          <button
            type="button"
            onClick={onOpenAuthModal}
            className="font-semibold text-[#20392E] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
          >
            {primaryCtaLabel}
          </button>
        </div>
      </footer>
    </div>
  );
};
