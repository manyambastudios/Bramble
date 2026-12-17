/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Layer 2: Strict Developer Authentication Gate
 * Exclusively permits andrewmanyamba21@gmail.com (case-insensitive trim check).
 * Holds ephemeral bearer session token in memory only.
 */

import React, { useState } from 'react';
import { AlertTriangle, Code2, Loader2, Mail, ShieldCheck, X } from 'lucide-react';
import { Button } from '../ui/Primitives';

export interface DeveloperSession {
  email: string;
  sessionToken: string;
  expiresAt: string;
}

interface DeveloperAuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (session: DeveloperSession) => void;
}

const ALLOWED_DEV_EMAIL = 'andrewmanyamba21@gmail.com';

export const DeveloperAuthModal: React.FC<DeveloperAuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
}) => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deniedMessage, setDeniedMessage] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setDeniedMessage('Enter your authorized developer email address.');
      return;
    }

    if (normalized !== ALLOWED_DEV_EMAIL) {
      setDeniedMessage(
        `Access Denied: Developer Studio access is restricted exclusively to ${ALLOWED_DEV_EMAIL}.`
      );
      return;
    }

    setSubmitting(true);
    setDeniedMessage('');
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
        setDeniedMessage(
          data.error ||
            `Access Denied: Developer Studio access is restricted exclusively to ${ALLOWED_DEV_EMAIL}.`
        );
        return;
      }
      onAuthenticated({
        email: data.email || normalized,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt || '',
      });
    } catch {
      setDeniedMessage('Could not verify developer session with backend.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#132E22]/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Developer Authentication"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[22px] bg-[#132E22] text-[#F4F1E8] border border-white/15 shadow-2xl p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[11px] bg-[#A7D129] text-[#132E22] flex items-center justify-center shrink-0">
              <Code2 size={20} />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-white">Developer Studio Login</h2>
              <p className="text-[12px] text-[#C7D2B7]">
                Restricted internal build &amp; OS enforcement tester
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close developer login"
            className="w-9 h-9 rounded-[10px] hover:bg-white/10 text-[#C7D2B7] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="dev-email-input" className="block text-[12px] font-bold text-[#C7D2B7]">
              Authorized Developer Email
            </label>
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C7D2B7]"
              />
              <input
                id="dev-email-input"
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (deniedMessage) setDeniedMessage('');
                }}
                placeholder="Enter authorized developer email"
                className="w-full h-11 pl-10 pr-3.5 rounded-[10px] bg-[#20392E] border border-white/20 text-[14px] text-[#F4F1E8] placeholder:text-[#C7D2B7]/50 focus:outline-none focus:border-[#A7D129]"
              />
            </div>
          </div>

          {deniedMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-[12px] bg-red-950/80 border border-red-400/50 text-red-100 flex items-start gap-2.5 text-[12.5px] leading-snug"
            >
              <AlertTriangle size={16} className="text-red-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-red-200">Access Denied</div>
                <div>{deniedMessage}</div>
              </div>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            variant="primary"
            disabled={submitting}
            className="w-full bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold"
          >
            {submitting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <ShieldCheck size={16} />
            )}
            <span>{submitting ? 'Verifying Authorization...' : 'Unlock Developer Studio'}</span>
          </Button>
        </form>
      </div>
    </div>
  );
};
