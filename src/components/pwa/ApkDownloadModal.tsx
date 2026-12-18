/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Android APK Download Modal
 * Provides direct downloads and SHA-256 checksums for both client APKs.
 */

import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FolderArchive,
  Loader2,
  Shield,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { Button, useToast } from '../ui/Primitives';

interface ApkDownloadModalProps {
  open: boolean;
  onClose: () => void;
}

const FALLBACK_APK_META = {
  parent: {
    filename: 'BrambleParent-android.apk',
    packageId: 'com.bramble.parent',
    version: '2.4.0',
    sha256: '5a12922ff1927b2e62f857ff3d94c4c9c143cf89afff09d3634bebe84e7ab383',
    bytes: 33421,
  },
  child: {
    filename: 'BrambleChild-android.apk',
    packageId: 'com.bramble.kidsafe',
    version: '2.4.0',
    sha256: 'aed05a7f77656f16d6deaf58b3abeed395fd98702bd6035be7de6a7c81aed503',
    bytes: 33421,
  },
};

export const ApkDownloadModal: React.FC<ApkDownloadModalProps> = ({ open, onClose }) => {
  const { pushToast } = useToast();
  const [downloading, setDownloading] = useState<'parent' | 'child' | 'zip' | null>(null);
  const [copiedSha, setCopiedSha] = useState<'parent' | 'child' | null>(null);
  const [apkMeta, setApkMeta] = useState(FALLBACK_APK_META);

  useEffect(() => {
    if (!open) return;
    fetch('/api/apk-metadata', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.parent?.sha256 && data?.child?.sha256) {
          setApkMeta(data);
        }
      })
      .catch(() => {
        // retain fallback
      });
  }, [open]);

  if (!open) return null;

  const handleDownload = async (kind: 'parent' | 'child') => {
    if (downloading) return;
    setDownloading(kind);
    try {
      const url = kind === 'parent' ? '/api/bramble-parent.apk' : '/api/bramble-child.apk';
      const filename = kind === 'parent' ? 'BrambleParent-android.apk' : 'BrambleChild-android.apk';

      const resp = await fetch(url, {
        headers: { Accept: 'application/vnd.android.package-archive, application/octet-stream' },
      });
      if (!resp.ok) throw new Error(`Download failed with status ${resp.status}`);

      const buffer = await resp.arrayBuffer();
      const blobUrl = URL.createObjectURL(
        new Blob([buffer], { type: 'application/vnd.android.package-archive' })
      );
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      pushToast(`Downloaded ${filename}`, 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'APK download failed', 'warning');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadZip = async () => {
    if (downloading) return;
    setDownloading('zip');
    try {
      const resp = await fetch('/api/android-project.zip');
      if (!resp.ok) throw new Error(`Export failed (${resp.status})`);
      const buffer = await resp.arrayBuffer();
      const blobUrl = URL.createObjectURL(
        new Blob([buffer], { type: 'application/zip' })
      );
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = 'bramble-android-studio.zip';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      pushToast('Downloaded Android Studio Project (.zip)', 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'ZIP export failed', 'warning');
    } finally {
      setDownloading(null);
    }
  };

  const handleCopySha = async (sha: string, kind: 'parent' | 'child') => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(kind);
      pushToast('Copied SHA-256 hash', 'info');
      setTimeout(() => setCopiedSha(null), 2000);
    } catch {
      pushToast(sha, 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#132E22]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Download Android APKs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-[24px] bg-[#FAF8F2] border border-[#DCDDD3] shadow-2xl p-6 sm:p-7 space-y-6 text-[#242824] my-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-[8px] bg-[#20392E] text-[#A7D129] flex items-center justify-center shrink-0">
                <Download size={16} />
              </span>
              <h2 className="text-[20px] font-bold text-[#20392E]">Download Signed Android Apps</h2>
            </div>
            <p className="text-[13px] text-[#536B5E]">
              Native Android packages for API 26–35 (Android 8.0 through Android 15).
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-[10px] hover:bg-[#F4F1E8] text-[#536B5E] hover:text-[#20392E] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Bramble Parent APK */}
          <div className="p-5 rounded-[18px] bg-[#20392E] text-[#F4F1E8] flex flex-col justify-between gap-4 border border-[#132E22]">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#A7D129]">Parent Device</span>
                <ShieldCheck size={18} className="text-[#A7D129]" />
              </div>
              <div>
                <h3 className="text-[17px] font-bold text-white">Bramble Parent APK</h3>
                <div className="font-mono text-[11.5px] text-[#C7D2B7]">
                  {apkMeta.parent.filename} · v{apkMeta.parent.version}
                </div>
              </div>
              <p className="text-[12px] text-[#C7D2B7] leading-relaxed">
                Rules console for parents: QR device pairing, per-game limits, quiet hours, YouTube channel allowlist &amp; habit rewards.
              </p>

              <div className="p-2.5 rounded-[8px] bg-[#132E22] border border-white/10 space-y-1">
                <div className="flex items-center justify-between text-[10.5px] text-[#C7D2B7]">
                  <span>SHA-256</span>
                  <button
                    type="button"
                    onClick={() => void handleCopySha(apkMeta.parent.sha256, 'parent')}
                    className="inline-flex items-center gap-1 text-[#A7D129] hover:underline cursor-pointer"
                  >
                    {copiedSha === 'parent' ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedSha === 'parent' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="font-mono text-[10px] text-[#F4F1E8] break-all">
                  {apkMeta.parent.sha256}
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              disabled={downloading !== null}
              onClick={() => void handleDownload('parent')}
              className="w-full bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23] font-bold"
            >
              {downloading === 'parent' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Download size={15} />
              )}
              <span>Download Bramble Parent APK</span>
            </Button>
          </div>

          {/* Bramble Child APK */}
          <div className="p-5 rounded-[18px] bg-white text-[#242824] flex flex-col justify-between gap-4 border border-[#DCDDD3]">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#20392E]">Child &amp; Teen Phone</span>
                <Smartphone size={18} className="text-[#20392E]" />
              </div>
              <div>
                <h3 className="text-[17px] font-bold text-[#20392E]">Bramble Child APK</h3>
                <div className="font-mono text-[11.5px] text-[#536B5E]">
                  {apkMeta.child.filename} · v{apkMeta.child.version}
                </div>
              </div>
              <p className="text-[12px] text-[#536B5E] leading-relaxed">
                Client app for children &amp; teens: curated YouTube player, pause-on-exit game timers, Always-On VPN SafeSearch, and Habit Shield.
              </p>

              <div className="p-2.5 rounded-[8px] bg-[#FAF8F2] border border-[#DCDDD3] space-y-1">
                <div className="flex items-center justify-between text-[10.5px] text-[#536B5E]">
                  <span>SHA-256</span>
                  <button
                    type="button"
                    onClick={() => void handleCopySha(apkMeta.child.sha256, 'child')}
                    className="inline-flex items-center gap-1 text-[#20392E] font-semibold hover:underline cursor-pointer"
                  >
                    {copiedSha === 'child' ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedSha === 'child' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="font-mono text-[10px] text-[#242824] break-all">
                  {apkMeta.child.sha256}
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              disabled={downloading !== null}
              onClick={() => void handleDownload('child')}
              className="w-full bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22] font-bold"
            >
              {downloading === 'child' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Download size={15} />
              )}
              <span>Download Bramble Child APK</span>
            </Button>
          </div>
        </div>

        {/* Android Studio Zip & Setup Instructions */}
        <div className="p-4 rounded-[14px] bg-[#EFECE1] border border-[#DCDDD3] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12.5px]">
          <div className="space-y-0.5">
            <div className="font-bold text-[#20392E]">Need the full Android Studio project source?</div>
            <div className="text-[#536B5E]">
              Includes Kotlin services for UsageStats, AlarmManager, VpnService &amp; Device Owner.
            </div>
          </div>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => void handleDownloadZip()}
            className="min-h-[36px] px-3.5 rounded-[9px] bg-[#20392E] text-[#F4F1E8] text-[12px] font-bold inline-flex items-center gap-1.5 hover:bg-[#132E22] cursor-pointer whitespace-nowrap shrink-0"
          >
            {downloading === 'zip' ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <FolderArchive size={13} />
            )}
            <span>Export Android Studio (.zip)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
