/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Dual-App Entry Point
 * - Standalone APK WebViews (?app=child / ?app=kids / ?app=teen / ?app=parent)
 * - Public Product Landing Page -> Unified Split Sign Up / Sign In Modal:
 *   1. Parent Account (Create Account or Sign In) -> Parent Onboarding, APKs & Parent Hub
 *   2. Developer (andrewmanyamba21@gmail.com only) -> Live Interactive App Preview & Test Studio
 */

import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { signOutParent, subscribeAuthState, testFirestoreConnection } from './firebase';
import { loadCachedChildPolicy } from './types/childPolicy';
import { SplitAuthModal } from './components/auth/SplitAuthModal';
import { DeveloperSession } from './components/developer/DeveloperAuthModal';
import { DeveloperStudio } from './components/developer/DeveloperStudio';
import { BrambleVideoApp } from './components/kids/BrambleVideoApp';
import { LandingPage } from './components/landing/LandingPage';
import { ParentSessionInfo } from './components/parent/ParentAuthModal';
import { ParentDashboard } from './components/parent/ParentDashboard';
import { ParentOnboardingHub } from './components/parent/ParentOnboardingHub';
import { OfflineIndicator } from './components/pwa/PWAInstallControls';
import { TeenCompanionApp } from './components/teen/TeenCompanionApp';
import { FirebaseErrorBoundary } from './components/ui/FirebaseErrorBoundary';
import { ToastProvider } from './components/ui/Primitives';

type AppSurface =
  | 'landing'
  | 'parent_onboarding'
  | 'dev_studio'
  | 'kids'
  | 'teen'
  | 'parent';

const ALLOWED_DEV_EMAIL = 'andrewmanyamba21@gmail.com';

function detectInitialSurface(): AppSurface {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  const appParam = params.get('app')?.toLowerCase();
  const modeParam = params.get('mode')?.toLowerCase();
  const ua = navigator.userAgent || '';

  if (appParam === 'teen' || ua.includes('BrambleTeenApp')) {
    return 'teen';
  }
  if (appParam === 'child') {
    if (modeParam === 'teen') return 'teen';
    const cached = loadCachedChildPolicy();
    if (cached && cached.filterYouTube === false) return 'teen';
    return 'kids';
  }
  if (appParam === 'kids' || ua.includes('BrambleKidsApp') || ua.includes('BrambleNativeApp')) {
    return 'kids';
  }
  if (
    appParam === 'parent' ||
    modeParam === 'parent' ||
    ua.includes('BrambleParentApp') ||
    ua.includes('BrambleParentNativeApp')
  ) {
    return 'parent';
  }
  return 'landing';
}

function BrambleAppShell() {
  const [surface, setSurface] = useState<AppSurface>(() => detectInitialSurface());
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [parentSession, setParentSession] = useState<ParentSessionInfo | null>(null);
  const [devSession, setDevSession] = useState<DeveloperSession | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const isLockedApkSurface = useMemo(
    () => surface === 'kids' || surface === 'teen' || surface === 'parent',
    [surface]
  );

  useEffect(() => {
    if (surface === 'kids' || surface === 'teen') {
      setAuthLoading(false);
      return;
    }
    void testFirestoreConnection();
    const unsub = subscribeAuthState((u) => {
      setFirebaseUser(u);
      setAuthLoading(false);
      if (u) {
        setParentSession((prev) =>
          prev || {
            name: u.displayName || u.email?.split('@')[0] || 'Parent',
            email: u.email || '',
            provider: 'google',
          }
        );
      }
    });
    return () => unsub();
  }, [surface]);

  const handleOpenAuthModal = () => {
    if (parentSession) {
      setSurface('parent_onboarding');
    } else if (devSession && devSession.email.trim().toLowerCase() === ALLOWED_DEV_EMAIL) {
      setSurface('dev_studio');
    } else {
      setShowAuthModal(true);
    }
  };

  const handleParentSignOut = () => {
    void signOutParent();
    setParentSession(null);
    setSurface('landing');
  };

  const handleDeveloperSignOut = () => {
    const token = devSession?.sessionToken;
    setDevSession(null);
    setSurface('landing');
    if (token) {
      void fetch('/api/dev/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  };

  if (surface === 'kids') {
    return (
      <>
        <BrambleVideoApp />
        <OfflineIndicator />
      </>
    );
  }

  if (surface === 'teen') {
    return (
      <>
        <TeenCompanionApp />
        <OfflineIndicator />
      </>
    );
  }

  if (surface === 'parent') {
    return (
      <>
        <ParentDashboard
          user={firebaseUser}
          authLoading={authLoading}
          standalone={isLockedApkSurface}
          onBackToLanding={() => setSurface('landing')}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (surface === 'parent_onboarding' && parentSession) {
    return (
      <>
        <ParentOnboardingHub
          session={parentSession}
          firebaseUser={firebaseUser}
          authLoading={authLoading}
          onSignOut={handleParentSignOut}
          onBackToLanding={() => setSurface('landing')}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (
    surface === 'dev_studio' &&
    devSession &&
    devSession.email.trim().toLowerCase() === ALLOWED_DEV_EMAIL
  ) {
    return (
      <>
        <DeveloperStudio
          session={devSession}
          firebaseUser={firebaseUser}
          authLoading={authLoading}
          onSignOut={handleDeveloperSignOut}
          onBackToLanding={() => setSurface('landing')}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <>
      <LandingPage
        parentAuthenticated={Boolean(parentSession)}
        developerAuthenticated={Boolean(
          devSession && devSession.email.trim().toLowerCase() === ALLOWED_DEV_EMAIL
        )}
        onOpenAuthModal={handleOpenAuthModal}
      />

      {showAuthModal && (
        <SplitAuthModal
          open={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          onParentAuthenticated={(session) => {
            setParentSession(session);
            setShowAuthModal(false);
            setSurface('parent_onboarding');
          }}
          onDeveloperAuthenticated={(session) => {
            if (session.email.trim().toLowerCase() === ALLOWED_DEV_EMAIL) {
              setDevSession(session);
              setShowAuthModal(false);
              setSurface('dev_studio');
            }
          }}
        />
      )}

      <OfflineIndicator />
    </>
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
