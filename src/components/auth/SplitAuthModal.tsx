/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Unified Split Sign Up / Sign In Modal
 * Splits cleanly into two account paths:
 * 1. Parent Account: Create Account (Sign Up) or Sign In -> Parent Onboarding & APKs
 * 2. Developer: Strict gate exclusively for andrewmanyamba21@gmail.com -> Interactive App Preview & Testing
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  Code2,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { BrambleEmblem } from '../brand/BrambleLogos';
import { signInParentWithGoogle } from '../../firebase';
import { DeveloperSession } from '../developer/DeveloperAuthModal';
import { ParentSessionInfo } from '../parent/ParentAuthModal';
import { Button, useToast } from '../ui/Primitives';

interface SplitAuthModalProps {
  open: boolean;
  initialRole?: 'parent' | 'developer';
  onClose: () => void;
  onParentAuthenticated: (session: ParentSessionInfo) => void;
  onDeveloperAuthenticated: (session: DeveloperSession) => void;
}

const ALLOWED_DEV_EMAIL = 'andrewmanyamba21@gmail.com';

export const SplitAuthModal: React.FC<SplitAuthModalProps> = ({
  open,
  initialRole = 'parent',
  onClose,
  onParentAuthenticated,
  onDeveloperAuthenticated,
}) => {
  const { pushToast } = useToast();
  const [role, setRole] = useState<'parent' | 'developer'>(initialRole);
  const [parentAction, setParentAction] = useState<'signin' | 'signup'>('signup');

  // Parent auth fields
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const [parentError, setParentError] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  // Developer auth fields
  const [devEmail, setDevEmail] = useState('');
  const [devSubmitting, setDevSubmitting] = useState(false);
  const [devDeniedMsg, setDevDeniedMsg] = useState('');

  if (!open) return null;

  const handleParentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = parentEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setParentError('Enter a valid email address.');
      return;
    }
    if (parentAction === 'signup' && parentName.trim().length < 2) {
      setParentError('Enter your name to create a parent account.');
      return;
    }
    if (parentPassword.trim().length < 6) {
      setParentError('Enter a password of at least 6 characters.');
      return;
    }
    setParentError('');
    const derivedName =
      parentName.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    pushToast(
      parentAction === 'signup'
        ? `Parent account created for ${derivedName}`
        : `Signed in as ${derivedName}`,
      'success'
    );
    onParentAuthenticated({
      name: derivedName,
      email: cleanEmail,
      provider: 'email',
    });
  };

  const handleDemoParent = () => {
    setParentError('');
    pushToast('Signed in with Demo Parent account', 'success');
    onParentAuthenticated({
      name: 'Claire Morgan',
      email: 'parent.demo@bramble.family',
      provider: 'demo',
    });
  };

  const handleGoogleParent = async () => {
    if (loadingGoogle) return;
    setLoadingGoogle(true);
    setParentError('');
    try {
      const user = await signInParentWithGoogle();
      pushToast('Signed in with Google account', 'success');
      onParentAuthenticated({
        name: user.displayName || user.email?.split('@')[0] || 'Parent',
        email: user.email || '',
        provider: 'google',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled';
      if (!msg.includes('popup-closed-by-user')) {
        setParentError(msg);
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleDevSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (devSubmitting) return;

    const normalized = devEmail.trim().toLowerCase();
    if (!normalized) {
      setDevDeniedMsg('Enter your authorized developer email address.');
      return;
    }

    if (normalized !== ALLOWED_DEV_EMAIL) {
      setDevDeniedMsg(
        `Access Denied: Developer Studio access is restricted exclusively to ${ALLOWED_DEV_EMAIL}.`
      );
      return;
    }

    setDevSubmitting(true);
    setDevDeniedMsg('');
    try {
      const resp = await fetch('/api/dev/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      });
      const data = (await resp.json()) as {
        allowed?: boolean;
        email?: string;
        sessionToken?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!resp.ok || !data.allowed || !data.sessionToken) {
        setDevDeniedMsg(
          data.error ||
            `Access Denied: Developer Studio access is restricted exclusively to ${ALLOWED_DEV_EMAIL}.`
        );
        return;
      }
      onDeveloperAuthenticated({
        email: data.email || normalized,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt || '',
      });
    } catch {
      setDevDeniedMsg('Could not verify developer session with backend.');
    } finally {
      setDevSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#132E22]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Sign Up or Sign In to Bramble"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[22px] bg-[#FAF8F2] border border-[#DCDDD3] shadow-2xl p-6 sm:p-7 space-y-5 text-[#242824] my-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[11px] bg-[#20392E] flex items-center justify-center shrink-0">
              <BrambleEmblem size={24} variant="darkSurface" />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-[#20392E]">Sign Up or Sign In</h2>
              <p className="text-[12.5px] text-[#536B5E]">
                Choose your account type to continue
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-9 h-9 rounded-[10px] hover:bg-[#F4F1E8] text-[#536B5E] hover:text-[#20392E] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Split Account Selector: Parent Account vs Developer */}
        <div className="grid grid-cols-2 gap-2.5 p-1.5 rounded-[14px] bg-[#EFECE1] border border-[#DCDDD3]">
          <button
            type="button"
            onClick={() => setRole('parent')}
            className={`p-3 rounded-[10px] text-left transition-colors cursor-pointer ${
              role === 'parent'
                ? 'bg-[#20392E] text-[#F4F1E8] shadow-xs'
                : 'text-[#20392E] hover:bg-white/60'
            }`}
          >
            <div className="flex items-center gap-2 text-[13.5px] font-bold">
              <Users size={15} className={role === 'parent' ? 'text-[#A7D129]' : ''} />
              <span>Parent Account</span>
            </div>
            <div
              className={`text-[11px] mt-0.5 ${
                role === 'parent' ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
              }`}
            >
              Create or sign in &amp; pair devices
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRole('developer')}
            className={`p-3 rounded-[10px] text-left transition-colors cursor-pointer ${
              role === 'developer'
                ? 'bg-[#132E22] text-[#F4F1E8] shadow-xs'
                : 'text-[#20392E] hover:bg-white/60'
            }`}
          >
            <div className="flex items-center gap-2 text-[13.5px] font-bold">
              <Code2 size={15} className={role === 'developer' ? 'text-[#A7D129]' : ''} />
              <span>Developer</span>
            </div>
            <div
              className={`text-[11px] mt-0.5 ${
                role === 'developer' ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
              }`}
            >
              Live app preview &amp; test suite
            </div>
          </button>
        </div>

        {/* BRANCH 1: PARENT ACCOUNT (CREATE OR SIGN IN) */}
        {role === 'parent' && (
          <div className="space-y-4">
            {/* Sign Up / Sign In Switch */}
            <div className="inline-flex w-full p-1 rounded-[10px] bg-white border border-[#DCDDD3]">
              <button
                type="button"
                onClick={() => {
                  setParentAction('signup');
                  setParentError('');
                }}
                className={`flex-1 py-2 rounded-[7px] text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  parentAction === 'signup'
                    ? 'bg-[#20392E] text-[#F4F1E8]'
                    : 'text-[#536B5E] hover:text-[#20392E]'
                }`}
              >
                Create Parent Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setParentAction('signin');
                  setParentError('');
                }}
                className={`flex-1 py-2 rounded-[7px] text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  parentAction === 'signin'
                    ? 'bg-[#20392E] text-[#F4F1E8]'
                    : 'text-[#536B5E] hover:text-[#20392E]'
                }`}
              >
                Sign In to Account
              </button>
            </div>

            {/* Quick Auth Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loadingGoogle}
                onClick={() => void handleGoogleParent()}
                className="min-h-[42px] px-3.5 rounded-[10px] bg-[#20392E] text-[#F4F1E8] text-[12.5px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#132E22] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {loadingGoogle ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <ShieldCheck size={14} className="text-[#A7D129]" />
                )}
                <span>{loadingGoogle ? 'Connecting...' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                onClick={handleDemoParent}
                className="min-h-[42px] px-3.5 rounded-[10px] bg-[#A7D129] text-[#132E22] text-[12.5px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#97bf23] transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserCheck size={14} />
                <span>Try Demo Parent</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-mono text-[#536B5E]">
              <div className="flex-1 h-px bg-[#DCDDD3]" />
              <span>or with email</span>
              <div className="flex-1 h-px bg-[#DCDDD3]" />
            </div>

            <form onSubmit={handleParentSubmit} className="space-y-3">
              {parentAction === 'signup' && (
                <div className="space-y-1">
                  <label
                    htmlFor="split-parent-name"
                    className="block text-[12px] font-bold text-[#20392E]"
                  >
                    Full Name
                  </label>
                  <input
                    id="split-parent-name"
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="e.g. Jordan Rivera"
                    className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E]"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="split-parent-email"
                  className="block text-[12px] font-bold text-[#20392E]"
                >
                  Parent Email
                </label>
                <div className="relative">
                  <Mail
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536B5E]"
                  />
                  <input
                    id="split-parent-email"
                    type="email"
                    required
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    placeholder="parent@example.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="split-parent-password"
                  className="block text-[12px] font-bold text-[#20392E]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536B5E]"
                  />
                  <input
                    id="split-parent-password"
                    type="password"
                    required
                    minLength={6}
                    value={parentPassword}
                    onChange={(e) => setParentPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-11 pl-10 pr-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E]"
                  />
                </div>
              </div>

              {parentError && (
                <div
                  role="alert"
                  className="p-3 rounded-[10px] bg-red-50 border border-red-200 text-[12.5px] text-red-800"
                >
                  {parentError}
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                variant="primary"
                className="w-full bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22] font-bold"
              >
                {parentAction === 'signup'
                  ? 'Create Parent Account & Set Up Devices'
                  : 'Sign In to Parent Hub'}
              </Button>
            </form>
          </div>
        )}

        {/* BRANCH 2: STRICT DEVELOPER GATE (andrewmanyamba21@gmail.com ONLY) */}
        {role === 'developer' && (
          <form onSubmit={(e) => void handleDevSubmit(e)} className="space-y-4">
            <div className="p-4 rounded-[14px] bg-[#132E22] text-[#F4F1E8] space-y-1.5">
              <div className="text-[13px] font-bold text-white">
                Developer App Preview &amp; Test Mode
              </div>
              <p className="text-[12.5px] text-[#C7D2B7] leading-relaxed">
                Sign in with the authorized developer email to preview Bramble Kids, Teen Mode,
                Parent Console, and run live timer/DNS/build tests.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="split-dev-email" className="block text-[12px] font-bold text-[#20392E]">
                Developer Email Address
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536B5E]"
                />
                <input
                  id="split-dev-email"
                  type="email"
                  required
                  autoFocus
                  value={devEmail}
                  onChange={(e) => {
                    setDevEmail(e.target.value);
                    if (devDeniedMsg) setDevDeniedMsg('');
                  }}
                  placeholder="Enter authorized developer email"
                  className="w-full h-11 pl-10 pr-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E]"
                />
              </div>
            </div>

            {devDeniedMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-[12px] bg-red-50 border border-red-300 text-red-900 flex items-start gap-2.5 text-[12.5px] leading-snug"
              >
                <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Access Denied</div>
                  <div>{devDeniedMsg}</div>
                </div>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              variant="primary"
              disabled={devSubmitting}
              className="w-full bg-[#132E22] text-[#F4F1E8] hover:bg-[#20392E] font-bold"
            >
              {devSubmitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Code2 size={16} className="text-[#A7D129]" />
              )}
              <span>
                {devSubmitting ? 'Verifying Developer Email...' : 'Open Developer App Preview'}
              </span>
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
