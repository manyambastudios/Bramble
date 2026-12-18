/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble App Shell
 * - Native Android APK WebViews (?app=child / ?app=kids / ?app=teen / ?app=parent)
 * - Browser App: Direct interactive app experience with clean mode switcher:
 *   * Bramble Kids (Curated kid-safe YouTube media player, shorts, channels, search & player)
 *   * Bramble Teen (Teen companion, screen-time balance, game timers & habit check-in)
 *   * Bramble Parent (Parent command center: device management, per-game limits, quiet hours, YouTube channels)
 *   * Developer Studio (Strictly gated to andrewmanyamba21@gmail.com)
 *   * Android APKs & source export modal
 */

import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Code2, Download, ShieldCheck, Smartphone, Tv } from 'lucide-react';
import { BrambleEmblem } from './components/brand/BrambleLogos';
import { DeveloperAuthModal, DeveloperSession } from './components/developer/DeveloperAuthModal';
import { DeveloperStudio } from './components/developer/DeveloperStudio';
import { BrambleVideoApp } from './components/kids/BrambleVideoApp';
import { ParentDashboard } from './components/parent/ParentDashboard';
import { ApkDownloadModal } from './components/pwa/ApkDownloadModal';
import { OfflineIndicator } from './components/pwa/PWAInstallControls';
import { TeenCompanionApp } from './components/teen/TeenCompanionApp';
import { FirebaseErrorBoundary } from './components/ui/FirebaseErrorBoundary';
import { ToastProvider } from './components/ui/Primitives';
import { signOutParent, subscribeAuthState, testFirestoreConnection } from './firebase';
import { loadCachedChildPolicy } from './types/childPolicy';

export type AppSurface = 'kids' | 'teen' | 'parent' | 'dev_studio';

const ALLOWED_DEV_EMAIL = 'andrewmanyamba21@gmail.com';

function detectInitialSurface(): { surface: AppSurface; isStandalone: boolean } {
  if (typeof window === 'undefined') return { surface: 'kids', isStandalone: false };
  const params = new URLSearchParams(window.location.search);
  const appParam = params.get('app')?.toLowerCase();
  const modeParam = params.get('mode')?.toLowerCase();
  const ua = navigator.userAgent || '';

  const isStandalone =
    appParam === 'teen' ||
    appParam === 'child' ||
    appParam === 'kids' ||
    appParam === 'parent' ||
    ua.includes('BrambleKidsApp') ||
    ua.includes('BrambleTeenApp') ||
    ua.includes('BrambleParentApp') ||
    ua.includes('BrambleNativeApp') ||
    ua.includes('BrambleParentNativeApp');

  if (appParam === 'teen' || ua.includes('BrambleTeenApp')) {
    return { surface: 'teen', isStandalone };
  }
  if (appParam === 'child') {
    if (modeParam === 'teen') return { surface: 'teen', isStandalone };
    const cached = loadCachedChildPolicy();
    if (cached && cached.filterYouTube === false) return { surface: 'teen', isStandalone };
    return { surface: 'kids', isStandalone };
  }
  if (appParam === 'kids' || ua.includes('BrambleKidsApp') || ua.includes('BrambleNativeApp')) {
    return { surface: 'kids', isStandalone };
  }
  if (
    appParam === 'parent' ||
    modeParam === 'parent' ||
    ua.includes('BrambleParentApp') ||
    ua.includes('BrambleParentNativeApp')
  ) {
    return { surface: 'parent', isStandalone };
  }

  // Stored preference in browser
  try {
    const saved = localStorage.getItem('bramble_active_app') as AppSurface | null;
    if (saved && (saved === 'kids' || saved === 'teen' || saved === 'parent')) {
      return { surface: saved, isStandalone: false };
    }
  } catch {
    // ignore storage error
  }

  return { surface: 'kids', isStandalone: false };
}

function BrambleAppShell() {
  const initial = useMemo(() => detectInitialSurface(), []);
  const [surface, setSurface] = useState<AppSurface>(initial.surface);
  const isStandalone = initial.isStandalone;

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [devSession, setDevSession] = useState<DeveloperSession | null>(null);
  const [showDevAuthModal, setShowDevAuthModal] = useState(false);
  const [showApkModal, setShowApkModal] = useState(false);

  useEffect(() => {
    if (surface === 'kids' || surface === 'teen') {
      setAuthLoading(false);
      return;
    }
    void testFirestoreConnection();
    const unsub = subscribeAuthState((u) => {
      setFirebaseUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, [surface]);

  const handleSelectApp = (target: AppSurface) => {
    setSurface(target);
    try {
      if (target !== 'dev_studio') {
        localStorage.setItem('bramble_active_app', target);
      }
    } catch {
      // ignore storage error
    }
  };

  const handleOpenDeveloper = () => {
    if (devSession && devSession.email.trim().toLowerCase() === ALLOWED_DEV_EMAIL) {
      setSurface('dev_studio');
    } else {
      setShowDevAuthModal(true);
    }
  };

  const handleDeveloperSignOut = () => {
    const token = devSession?.sessionToken;
    setDevSession(null);
    setSurface('kids');
    if (token) {
      void fetch('/api/dev/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#132E22] text-[#F4F1E8] flex flex-col">
      {/* Web App Switcher Bar (Hidden when running inside standalone Android APKs) */}
      {!isStandalone && (
        <header className="h-14 bg-[#132E22] border-b border-white/10 px-3 sm:px-5 flex items-center justify-between gap-3 text-white select-none shrink-0 z-40">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <BrambleEmblem size={22} variant="darkSurface" />
            <span className="font-extrabold text-[15px] tracking-tight font-sans text-[#F4F1E8]">
              bramble
            </span>
          </div>

          {/* Segmented Mode Switcher */}
          <nav
            aria-label="App Navigation"
            className="inline-flex p-1 rounded-[10px] bg-[#20392E] border border-white/10"
          >
            <button
              type="button"
              onClick={() => handleSelectApp('kids')}
              className={`px-3 py-1.5 rounded-[7px] text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                surface === 'kids'
                  ? 'bg-[#A7D129] text-[#132E22] shadow-xs'
                  : 'text-[#C7D2B7] hover:text-white'
              }`}
            >
              <Tv size={14} />
              <span>Kids App</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectApp('teen')}
              className={`px-3 py-1.5 rounded-[7px] text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                surface === 'teen'
                  ? 'bg-[#A7D129] text-[#132E22] shadow-xs'
                  : 'text-[#C7D2B7] hover:text-white'
              }`}
            >
              <Smartphone size={14} />
              <span>Teen Mode</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectApp('parent')}
              className={`px-3 py-1.5 rounded-[7px] text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                surface === 'parent'
                  ? 'bg-[#A7D129] text-[#132E22] shadow-xs'
                  : 'text-[#C7D2B7] hover:text-white'
              }`}
            >
              <ShieldCheck size={14} />
              <span>Parent Console</span>
            </button>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowApkModal(true)}
              className="h-8 px-2.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-[#A7D129] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Get APKs</span>
            </button>

            <button
              type="button"
              onClick={handleOpenDeveloper}
              className={`h-8 px-2.5 rounded-[8px] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                surface === 'dev_studio'
                  ? 'bg-white text-[#132E22]'
                  : 'bg-white/10 hover:bg-white/20 text-[#C7D2B7] hover:text-white'
              }`}
            >
              <Code2 size={13} />
              <span className="hidden sm:inline">Developer</span>
            </button>
          </div>
        </header>
      )}

      {/* Main App Content Viewport */}
      <main className="flex-1 flex flex-col">
        {surface === 'kids' && <BrambleVideoApp />}
        {surface === 'teen' && <TeenCompanionApp />}
        {surface === 'parent' && (
          <ParentDashboard
            user={firebaseUser}
            authLoading={authLoading}
            standalone={isStandalone}
          />
        )}
        {surface === 'dev_studio' &&
          devSession &&
          devSession.email.trim().toLowerCase() === ALLOWED_DEV_EMAIL && (
            <DeveloperStudio
              session={devSession}
              firebaseUser={firebaseUser}
              authLoading={authLoading}
              onSignOut={handleDeveloperSignOut}
              onBackToLanding={() => setSurface('kids')}
            />
          )}
      </main>

      {/* Developer Studio Auth Modal Gate */}
      <DeveloperAuthModal
        open={showDevAuthModal}
        onClose={() => setShowDevAuthModal(false)}
        onAuthenticated={(session) => {
          if (session.email.trim().toLowerCase() === ALLOWED_DEV_EMAIL) {
            setDevSession(session);
            setShowDevAuthModal(false);
            setSurface('dev_studio');
          }
        }}
      />

      {/* Direct Android APKs Download Modal */}
      <ApkDownloadModal open={showApkModal} onClose={() => setShowApkModal(false)} />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <ToastProvider>
        <BrambleAppShell />
      </ToastProvider>
    </FirebaseErrorBoundary>
  );
}
