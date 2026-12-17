/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Layer 1: Parent Authentication Modal
 * Supports Email + Password, One-Click Demo Parent Sign-In, or Firebase Google Sign-In.
 * Transitions user into Post-Sign-In Onboarding Form & Android APK Downloads.
 */

import React, { useState } from 'react';
import { Loader2, Lock, Mail, ShieldCheck, UserCheck, X } from 'lucide-react';
import { BrambleEmblem } from '../brand/BrambleLogos';
import { signInParentWithGoogle } from '../../firebase';
import { Button, useToast } from '../ui/Primitives';

export interface ParentSessionInfo {
  name: string;
  email: string;
  provider: 'google' | 'email' | 'demo';
}

interface ParentAuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (session: ParentSessionInfo) => void;
}

export const ParentAuthModal: React.FC<ParentAuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
}) => {
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  if (!open) return null;

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Enter a valid parent email address.');
      return;
    }
    if (password.trim().length < 6) {
      setErrorMsg('Enter a password of at least 6 characters.');
      return;
    }
    setErrorMsg('');
    const derivedName =
      name.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    pushToast(`Signed in as ${derivedName}`, 'success');
    onAuthenticated({
      name: derivedName,
      email: cleanEmail,
      provider: 'email',
    });
  };

  const handleDemoSignIn = () => {
    setErrorMsg('');
    pushToast('Signed in with Demo Parent account', 'success');
    onAuthenticated({
      name: 'Claire Morgan',
      email: 'parent.demo@bramble.family',
      provider: 'demo',
    });
  };

  const handleGoogleLogin = async () => {
    if (loadingGoogle) return;
    setLoadingGoogle(true);
    setErrorMsg('');
    try {
      const user = await signInParentWithGoogle();
      pushToast('Signed in with Google Family account', 'success');
      onAuthenticated({
        name: user.displayName || user.email?.split('@')[0] || 'Parent',
        email: user.email || '',
        provider: 'google',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(msg);
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#132E22]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Parent Sign In"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[22px] bg-[#FAF8F2] border border-[#DCDDD3] shadow-2xl p-6 sm:p-7 space-y-5 text-[#242824] my-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[11px] bg-[#20392E] flex items-center justify-center shrink-0">
              <BrambleEmblem size={24} variant="darkSurface" />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-[#20392E]">Parent Sign In</h2>
              <p className="text-[12.5px] text-[#536B5E]">
                Unlock family setup &amp; Android APK downloads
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

        {/* One-Click Demo Parent Sign-In + Google Cloud Sign-In */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDemoSignIn}
            className="min-h-[44px] px-3.5 rounded-[11px] bg-[#A7D129] text-[#132E22] text-[13px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#97bf23] transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserCheck size={15} />
            <span>Demo Parent Sign-In</span>
          </button>

          <button
            type="button"
            disabled={loadingGoogle}
            onClick={() => void handleGoogleLogin()}
            className="min-h-[44px] px-3.5 rounded-[11px] bg-[#20392E] text-[#F4F1E8] text-[13px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#132E22] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {loadingGoogle ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <ShieldCheck size={15} className="text-[#A7D129]" />
            )}
            <span>{loadingGoogle ? 'Connecting...' : 'Google Sign-In'}</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-[#536B5E]">
          <div className="flex-1 h-px bg-[#DCDDD3]" />
          <span>or sign in with email</span>
          <div className="flex-1 h-px bg-[#DCDDD3]" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="parent-name-input" className="block text-[12px] font-bold text-[#20392E]">
              Parent Name (Optional)
            </label>
            <input
              id="parent-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jordan Rivera"
              className="w-full h-11 px-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="parent-email-input" className="block text-[12px] font-bold text-[#20392E]">
              Email Address
            </label>
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536B5E]"
              />
              <input
                id="parent-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="parent@example.com"
                className="w-full h-11 pl-10 pr-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="parent-password-input"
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
                id="parent-password-input"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full h-11 pl-10 pr-3.5 rounded-[10px] bg-white border border-[#DCDDD3] text-[14px] text-[#242824] focus:outline-none focus:border-[#20392E]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-[10px] bg-red-50 border border-red-200 text-[12.5px] text-red-800">
              {errorMsg}
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            variant="primary"
            className="w-full bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22] font-bold"
          >
            Continue to Onboarding &amp; Downloads
          </Button>
        </form>
      </div>
    </div>
  );
};
