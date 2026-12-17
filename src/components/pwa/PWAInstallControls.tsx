/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * PWA Install Prompt, Standalone App Detection, Paired APK Downloads & Offline Connectivity Indicator
 */

import React, { useEffect, useState } from 'react';
import {
  Download,
  Smartphone,
  X,
  WifiOff,
  Share2,
  FolderArchive,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  Shield,
} from 'lucide-react';
import { BrambleEmblem } from '../brand/BrambleLogos';
import { Button, useToast } from '../ui/Primitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

async function triggerApkDownload(url: string, filename: string): Promise<void> {
  const resp = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/vnd.android.package-archive, application/octet-stream',
    },
  });

  if (!resp.ok) {
    throw new Error(`Server returned status ${resp.status}`);
  }

  const buffer = await resp.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (bytes.length < 100 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error('Downloaded file was not a valid APK package.');
  }

  const apkBlob = new Blob([bytes], {
    type: 'application/vnd.android.package-archive',
  });
  const blobUrl = URL.createObjectURL(apkBlob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
}

export const AndroidProjectDownloadButton: React.FC<{
  label?: string;
  className?: string;
}> = ({ label = 'Download Android Studio Source (.zip)', className = '' }) => {
  const { pushToast } = useToast();
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const resp = await fetch('/api/android-project.zip', {
        method: 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/zip, application/octet-stream',
        },
      });

      if (!resp.ok) {
        throw new Error(`Server returned status ${resp.status}`);
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      const buffer = await resp.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      const isValidZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
      if (!isValidZip || contentType.includes('text/html')) {
        throw new Error(
          'Download was intercepted as an HTML page. Open Bramble directly in Chrome and try again.'
        );
      }

      const zipBlob = new Blob([bytes], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(zipBlob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = 'Bramble-AndroidStudio.zip';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

      pushToast('Downloaded Bramble-AndroidStudio.zip (Kotlin source)');
    } catch (err: unknown) {
      pushToast(
        err instanceof Error ? err.message : 'Could not download Android project ZIP',
        'warning'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={downloading}
      className={
        className ||
        'min-h-[44px] px-4 rounded-[10px] bg-[#A7D129] text-[#132E22] font-bold text-[13px] inline-flex items-center justify-center gap-2 hover:bg-[#97bf23] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60'
      }
    >
      {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
      <span>{downloading ? 'Preparing ZIP...' : label}</span>
    </button>
  );
};

export const AndroidChildApkDownloadButton: React.FC<{
  label?: string;
  className?: string;
  pairingToken?: string;
  deviceNickname?: string;
}> = ({
  label = 'Download BrambleChild.apk',
  className = '',
  pairingToken,
  deviceNickname,
}) => {
  const { pushToast } = useToast();
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const qs = pairingToken ? `?pair=${encodeURIComponent(pairingToken)}` : '';
      const safeName = deviceNickname
        ? `BrambleChild-${deviceNickname.replace(/[^a-zA-Z0-9_-]/g, '')}.apk`
        : 'BrambleChild.apk';
      await triggerApkDownload(`/api/bramble-child.apk${qs}`, safeName);
      pushToast(
        pairingToken
          ? `Downloaded pre-paired ${safeName} for child device`
          : 'Downloaded BrambleChild.apk — install on child or teen phone'
      );
    } catch (err: unknown) {
      pushToast(
        err instanceof Error ? err.message : 'Could not download BrambleChild.apk',
        'warning'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={downloading}
      className={
        className ||
        'min-h-[44px] px-4 rounded-[10px] bg-[#A7D129] text-[#132E22] font-bold text-[13px] inline-flex items-center justify-center gap-2 hover:bg-[#97bf23] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-sm'
      }
    >
      {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
      <span>{downloading ? 'Building Child APK...' : label}</span>
    </button>
  );
};

export const AndroidApkDownloadButton = AndroidChildApkDownloadButton;

export const AndroidTeenApkDownloadButton: React.FC<{
  label?: string;
  className?: string;
  pairingToken?: string;
  deviceNickname?: string;
}> = ({
  label = 'Download BrambleTeen.apk (Legacy Unfiltered)',
  className = '',
  pairingToken,
  deviceNickname,
}) => {
  const { pushToast } = useToast();
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const qs = pairingToken ? `?pair=${encodeURIComponent(pairingToken)}` : '';
      const safeName = deviceNickname
        ? `BrambleTeen-${deviceNickname.replace(/[^a-zA-Z0-9_-]/g, '')}.apk`
        : 'BrambleTeen.apk';
      await triggerApkDownload(`/api/bramble-teen.apk${qs}`, safeName);
      pushToast(
        pairingToken
          ? `Downloaded pre-paired ${safeName}`
          : 'Downloaded BrambleTeen.apk'
      );
    } catch (err: unknown) {
      pushToast(
        err instanceof Error ? err.message : 'Could not download BrambleTeen.apk',
        'warning'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={downloading}
      className={
        className ||
        'min-h-[44px] px-4 rounded-[10px] bg-[#C7D2B7] text-[#132E22] font-bold text-[13px] inline-flex items-center justify-center gap-2 hover:bg-[#b5c3a2] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-sm'
      }
    >
      {downloading ? <Loader2 size={15} className="animate-spin" /> : <Shield size={15} />}
      <span>{downloading ? 'Building APK...' : label}</span>
    </button>
  );
};

export const AndroidParentApkDownloadButton: React.FC<{
  label?: string;
  className?: string;
}> = ({ label = 'Download BrambleParent.apk', className = '' }) => {
  const { pushToast } = useToast();
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await triggerApkDownload('/api/bramble-parent.apk', 'BrambleParent.apk');
      pushToast('Downloaded BrambleParent.apk — install on parent phone');
    } catch (err: unknown) {
      pushToast(
        err instanceof Error ? err.message : 'Could not download BrambleParent.apk',
        'warning'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={downloading}
      className={
        className ||
        'min-h-[44px] px-4 rounded-[10px] bg-[#20392E] text-[#F4F1E8] font-bold text-[13px] inline-flex items-center justify-center gap-2 hover:bg-[#132E22] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-sm'
      }
    >
      {downloading ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={16} />}
      <span>{downloading ? 'Downloading Parent APK...' : label}</span>
    </button>
  );
};

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { pushToast } = useToast();
  const [showAppModal, setShowAppModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowAppModal(true);
    } else {
      setShowAppModal(true);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      pushToast('App link copied — open it in Android Chrome to install');
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      pushToast('Copy the URL from your browser bar to install in Chrome');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className={`inline-flex items-center gap-1.5 rounded-[10px] border border-[#20392E]/25 bg-[#A7D129] text-[#132E22] font-bold hover:bg-[#96be22] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'h-9 px-2.5 text-[12px]' : 'min-h-[44px] px-3.5 text-[13px]'
        }`}
      >
        <Download size={14} strokeWidth={2.2} />
        <span>{isInstallable ? 'Install App' : 'Get Apps / APK'}</span>
      </button>

      {showAppModal && (
        <div
          className="fixed inset-0 z-[80] bg-[#132E22]/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Download Bramble Apps"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-[24px] sm:rounded-[20px] bg-[#FAF8F2] border border-[#DCDDD3] shadow-2xl p-5 sm:p-6 space-y-4 text-[#242824]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#20392E] flex items-center justify-center shrink-0">
                  <BrambleEmblem size={28} variant="darkSurface" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-[#20392E]">
                    Bramble Android Downloads
                  </h2>
                  <p className="text-[12px] text-[#536B5E]">
                    Two separated apps for Parents and Under-18 Devices
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowAppModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#536B5E] hover:text-[#20392E] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-[14px] bg-[#20392E] border border-[#132E22] text-[#F4F1E8] space-y-2.5">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#A7D129]">
                  <ShieldCheck size={16} />
                  <span>1. Bramble Parent (BrambleParent.apk)</span>
                </div>
                <p className="text-[12px] text-[#C7D2B7] leading-relaxed">
                  Control &amp; Habit Console for the parent&apos;s phone — generate pairing QR codes, set per-game timers, quiet hours, and approve habit rewards.
                </p>
                <AndroidParentApkDownloadButton className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#A7D129] text-[#132E22] text-[13px] font-bold hover:bg-[#97bf23] transition-colors cursor-pointer disabled:opacity-60" />
              </div>

              <div className="p-4 rounded-[14px] bg-white border border-[#DCDDD3] space-y-2.5">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#20392E]">
                  <Smartphone size={16} />
                  <span>2. Bramble Child (BrambleChild.apk)</span>
                </div>
                <p className="text-[12px] text-[#536B5E] leading-relaxed">
                  Unified enforcement client for all ages under 18 (Standard &amp; Device Owner tiers). Dynamically adapts between curated YouTube filtering and unfiltered teen timers.
                </p>
                <AndroidChildApkDownloadButton className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#20392E] text-[#F4F1E8] text-[13px] font-bold hover:bg-[#132E22] transition-colors cursor-pointer disabled:opacity-60" />
              </div>

              <div className="p-4 rounded-[14px] bg-white border border-[#DCDDD3] space-y-2.5">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#20392E]">
                  <Share2 size={16} />
                  <span>{isIOS ? 'Add to Home Screen (iOS)' : 'Copy Web App Link'}</span>
                </div>
                {isIOS ? (
                  <p className="text-[12px] text-[#536B5E]">
                    Tap Share in Safari, then choose Add to Home Screen.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#F4F1E8] border border-[#DCDDD3] text-[#20392E] text-[13px] font-bold hover:bg-[#DCDDD3]/50 transition-colors cursor-pointer"
                  >
                    {copiedUrl ? <Check size={15} /> : <Copy size={15} />}
                    <span>{copiedUrl ? 'Link Copied' : 'Copy Bramble URL'}</span>
                  </button>
                )}
              </div>

              <div className="p-4 rounded-[14px] bg-white border border-[#DCDDD3] space-y-2.5">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#20392E]">
                  <FolderArchive size={16} />
                  <span>Native Kotlin Android Studio Source (.zip)</span>
                </div>
                <AndroidProjectDownloadButton
                  label="Download Source Project (.zip)"
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#F4F1E8] border border-[#DCDDD3] text-[#20392E] text-[13px] font-bold hover:bg-[#DCDDD3]/50 transition-colors cursor-pointer disabled:opacity-60"
                />
              </div>
            </div>

            <Button variant="outline" className="w-full" onClick={() => setShowAppModal(false)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-[12px] bg-[#92580A] px-3.5 py-2 text-[12px] font-semibold text-white shadow-lg">
      <WifiOff size={14} strokeWidth={2} />
      <span>Offline mode — signed policy cache active</span>
    </div>
  );
};
