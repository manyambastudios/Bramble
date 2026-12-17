/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Domain Components (PRD v2.0 + Visual & UI System Guide v1.0)
 */

import React, { useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  CloudOff,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Check,
  X,
  Pause,
  Play,
  QrCode,
  Sparkles,
  Clock,
} from 'lucide-react';
import {
  ChildProfile,
  ManagedDevice,
  PolicySyncState,
  DeviceMode,
  ApprovalRequest,
  ApprovedChannel,
  AppRule,
  WebsiteRule,
  CachedVideo,
  RuleEnforcementStatus,
} from '../../data/types';
import { Avatar, Badge, Button, Card, Slider, Switch, IconButton } from '../ui/Primitives';
import { BrambleEmblem } from '../brand/BrambleLogos';

// --- PolicyStatus (Honest non-deceptive states per PRD §4 & Guide §6) ---
export const PolicyStatus: React.FC<{ state: PolicySyncState }> = ({ state }) => {
  switch (state) {
    case 'MANAGED':
      return (
        <Badge tone="forest">
          <ShieldCheck size={13} strokeWidth={2} className="text-[#A7D129]" />
          <span>Managed</span>
        </Badge>
      );
    case 'SYNCED':
      return (
        <Badge tone="moss">
          <CheckCircle2 size={13} strokeWidth={2} className="text-[#20392E]" />
          <span>Synced</span>
        </Badge>
      );
    case 'PENDING_SYNC':
      return (
        <Badge tone="amber">
          <RefreshCw size={13} strokeWidth={2} />
          <span>Pending sync</span>
        </Badge>
      );
    case 'PARTIALLY_APPLIED':
      return (
        <Badge tone="amber">
          <AlertTriangle size={13} strokeWidth={2} />
          <span>Partially applied</span>
        </Badge>
      );
    case 'PERMISSION_NEEDED':
      return (
        <Badge tone="red">
          <ShieldAlert size={13} strokeWidth={2} />
          <span>Permission needed</span>
        </Badge>
      );
    case 'OFFLINE':
      return (
        <Badge tone="neutral">
          <CloudOff size={13} strokeWidth={2} />
          <span>Offline</span>
        </Badge>
      );
    case 'UNSUPPORTED':
    default:
      return (
        <Badge tone="neutral">
          <HelpCircle size={13} strokeWidth={2} />
          <span>Unsupported</span>
        </Badge>
      );
  }
};

// --- SyncStatusBanner ---
export const SyncStatusBanner: React.FC<{
  device: ManagedDevice;
  onSyncNow: () => void;
  onReviewPermissions?: () => void;
}> = ({ device, onSyncNow, onReviewPermissions }) => {
  if (device.sync_state === 'SYNCED' || device.sync_state === 'MANAGED') return null;

  const isPerm = device.sync_state === 'PERMISSION_NEEDED';
  const isOffline = device.sync_state === 'OFFLINE';
  const isPartial = device.sync_state === 'PARTIALLY_APPLIED';

  return (
    <div
      className={`rounded-[14px] border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isPerm
          ? 'bg-red-50/80 border-red-200 text-red-950'
          : isOffline
          ? 'bg-[#F4F1E8] border-[#DCDDD3] text-[#242824]'
          : 'bg-amber-50/80 border-amber-200 text-amber-950'
      }`}
    >
      <div className="flex items-start gap-3">
        {isOffline ? (
          <CloudOff size={18} strokeWidth={1.75} className="mt-0.5 text-[#536B5E] shrink-0" />
        ) : (
          <AlertTriangle
            size={18}
            strokeWidth={1.75}
            className={`mt-0.5 shrink-0 ${isPerm ? 'text-red-700' : 'text-amber-700'}`}
          />
        )}
        <div className="space-y-0.5">
          <p className="text-[14px] font-semibold">
            {isPerm
              ? `${device.device_name} needs local VPN filter permission`
              : isOffline
              ? `${device.device_name} is offline (last valid policy v${device.applied_policy_version} active locally)`
              : isPartial
              ? `${device.device_name} is running in Standard mode (policy v${device.applied_policy_version} partially applied)`
              : `${device.device_name} has policy v${device.desired_policy_version} waiting to sync`}
          </p>
          <p className="text-[12px] opacity-85">
            {isPerm
              ? 'Content rules enforce fully once device permissions are enabled on Android.'
              : isOffline
              ? 'Changes are queued and will reconcile automatically when connectivity resumes.'
              : isPartial
              ? 'Restricted third-party apps show guidance overlays in Standard mode; hard package suspension requires Fully Managed (Device Owner) enrollment.'
              : 'Sending updated policies to the device for acknowledgement.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {(isPerm || isPartial) && onReviewPermissions && (
          <Button size="sm" variant="outline" onClick={onReviewPermissions}>
            {isPerm ? 'Review permissions' : 'Inspect capabilities'}
          </Button>
        )}
        <Button size="sm" variant="primary" onClick={onSyncNow}>
          <RefreshCw size={14} strokeWidth={1.75} />
          <span>Sync now</span>
        </Button>
      </div>
    </div>
  );
};

// --- ScreenTimeRing ---
export const ScreenTimeRing: React.FC<{
  usedMinutes: number;
  limitMinutes: number;
  size?: number;
  label?: string;
}> = ({ usedMinutes, limitMinutes, size = 108, label = 'remaining' }) => {
  const safeLimit = Math.max(1, limitMinutes);
  const remaining = Math.max(0, safeLimit - usedMinutes);
  const progress = Math.min(1, usedMinutes / safeLimit);
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const ringColor =
    progress >= 1 ? '#B91C1C' : progress >= 0.85 ? '#D97706' : '#A7D129';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#DCDDD3"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[20px] font-bold text-[#20392E] tabular-nums leading-none">
          {remaining}m
        </span>
        <span className="text-[11px] font-medium text-[#536B5E] mt-1">{label}</span>
      </div>
    </div>
  );
};

// --- UsageBarChart ---
export const UsageBarChart: React.FC<{
  data: { day: string; minutes: number }[];
  limitMinutes: number;
}> = ({ data, limitMinutes }) => {
  const maxVal = Math.max(limitMinutes, ...data.map((d) => d.minutes), 60);
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2 h-36 pt-4">
        {data.map((entry, idx) => {
          const pct = Math.round((entry.minutes / maxVal) * 100);
          const isToday = idx === data.length - 1;
          return (
            <div key={entry.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] text-[#536B5E] tabular-nums font-medium">
                {entry.minutes}m
              </span>
              <div className="w-full max-w-[36px] bg-[#F4F1E8] rounded-t-[8px] h-full flex items-end overflow-hidden border border-[#DCDDD3]/60">
                <div
                  className={`w-full rounded-t-[6px] transition-all duration-300 ${
                    isToday ? 'bg-[#A7D129]' : 'bg-[#20392E]'
                  }`}
                  style={{ height: `${Math.max(8, pct)}%` }}
                />
              </div>
              <span
                className={`text-[12px] ${
                  isToday ? 'font-bold text-[#20392E]' : 'font-medium text-[#536B5E]'
                }`}
              >
                {entry.day}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[12px] text-[#536B5E] pt-1 border-t border-[#DCDDD3]">
        <span>Daily budget target: {limitMinutes} min</span>
        <span className="tabular-nums">
          7-day avg: {Math.round(data.reduce((a, b) => a + b.minutes, 0) / data.length)} min
        </span>
      </div>
    </div>
  );
};

// --- ChildProfileCard ---
export const ChildProfileCard: React.FC<{
  child: ChildProfile;
  device: ManagedDevice;
  selected?: boolean;
  onSelect?: () => void;
  onToggleRest?: () => void;
}> = ({ child, device, selected, onSelect, onToggleRest }) => {
  const totalBudget = child.daily_limit_minutes + child.bonus_minutes_today;
  return (
    <Card
      className={`transition-colors ${
        selected ? 'border-[#20392E] ring-1 ring-[#20392E]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={onSelect}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <Avatar initials={child.avatar_initials} tone={child.accent_tone} size="md" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-bold text-[#20392E]">{child.name}</h3>
              <span className="text-[12px] text-[#536B5E]">Age {child.age}</span>
            </div>
            <p className="text-[13px] text-[#536B5E] mt-0.5">
              {device.device_name} · {device.device_mode === 'DEVICE_OWNER' ? 'Fully Managed' : 'Standard'}
            </p>
          </div>
        </button>
        <PolicyStatus state={device.sync_state} />
      </div>

      <div className="mt-4 pt-4 border-t border-[#DCDDD3] flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[12px] text-[#536B5E]">Today’s screen time</p>
          <p className="text-[15px] font-bold text-[#242824] tabular-nums">
            {child.minutes_used_today} min{' '}
            <span className="font-normal text-[#536B5E]">/ {totalBudget} min</span>
          </p>
          <p className="text-[12px] text-[#536B5E] tabular-nums">
            Bedtime {child.bedtime_start} – {child.bedtime_end} · Policy v{device.applied_policy_version}
          </p>
        </div>

        {onToggleRest && (
          <Button
            size="sm"
            variant={child.is_resting ? 'secondary' : 'outline'}
            onClick={onToggleRest}
          >
            {child.is_resting ? (
              <>
                <Play size={14} strokeWidth={1.75} />
                <span>Resume access</span>
              </>
            ) : (
              <>
                <Pause size={14} strokeWidth={1.75} />
                <span>Pause apps</span>
              </>
            )}
          </Button>
        )}
      </div>
    </Card>
  );
};

// --- DeviceStatusCard (PRD §4 Dual Enrollment + Capability Matrix) ---
export const DeviceStatusCard: React.FC<{
  device: ManagedDevice;
  childName: string;
  onSyncNow: () => void;
  onToggleCapability: (cap: keyof ManagedDevice['capabilities']) => void;
  onSwitchEnrollmentMode: (mode: DeviceMode) => void;
  onCycleSyncDemo: () => void;
}> = ({
  device,
  childName,
  onSyncNow,
  onToggleCapability,
  onSwitchEnrollmentMode,
  onCycleSyncDemo,
}) => {
  const syncedAgo = Math.max(
    1,
    Math.round((Date.now() - new Date(device.last_synced_at).getTime()) / 60000)
  );

  const isManaged = device.device_mode === 'DEVICE_OWNER';

  const capabilityRows: {
    key: keyof ManagedDevice['capabilities'];
    label: string;
    detail: string;
    managedOnly?: boolean;
  }[] = [
    {
      key: 'usage_access',
      label: 'Usage Stats access (Reporting)',
      detail: 'Measures foreground app duration; reporting alone does not hard-suspend apps.',
    },
    {
      key: 'overlay_permission',
      label: 'Rest & guidance overlay',
      detail: 'Displays non-shaming break/limit screens where permitted by Android.',
    },
    {
      key: 'vpn_filter',
      label: 'Local VPN domain filter',
      detail: 'Applies domain allow/block lists (explicitly disclosed; cannot inspect HTTPS video streams).',
    },
    {
      key: 'package_suspension',
      label: 'Package suspension (DevicePolicyManager)',
      detail: isManaged
        ? 'Suspends blocked apps at system level via Android Enterprise APIs.'
        : 'Requires Fully Managed (Device Owner) provisioning — unavailable in Standard install.',
      managedOnly: true,
    },
    {
      key: 'install_restriction',
      label: 'Install & unknown-source restriction',
      detail: isManaged
        ? 'Enforces managed app-install policies.'
        : 'Standard mode observes new installs best-effort; cannot prevent sideloading.',
      managedOnly: true,
    },
  ];

  return (
    <Card>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCDDD3]">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-[12px] bg-[#F4F1E8] border border-[#DCDDD3] flex items-center justify-center text-[#20392E]">
            <Smartphone size={20} strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-[16px] font-bold text-[#20392E]">{device.device_name}</h3>
            <p className="text-[13px] text-[#536B5E] tabular-nums">
              {childName} · {device.model_label} · {device.os_version} · Battery {device.battery_percent}%
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PolicyStatus state={device.sync_state} />
          <Button size="sm" variant="outline" onClick={onSyncNow}>
            <RefreshCw size={14} strokeWidth={1.75} />
            <span>Sync</span>
          </Button>
        </div>
      </div>

      {/* Mode & Policy Version Bar */}
      <div className="py-3.5 border-b border-[#DCDDD3] flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="space-y-0.5">
          <p className="text-[#536B5E]">
            Enrollment:{' '}
            <strong className="text-[#20392E]">
              {isManaged ? 'Fully Managed (Device Owner)' : 'Standard installation'}
            </strong>{' '}
            · Inventory:{' '}
            <strong className="text-[#242824]">
              {device.inventory_completeness === 'COMPLETE' ? 'Complete' : 'Best-effort'}
            </strong>
          </p>
          <p className="text-[#536B5E] tabular-nums">
            Applied policy: <strong>v{device.applied_policy_version}</strong> (Desired{' '}
            <strong>v{device.desired_policy_version}</strong>) · Last ack {syncedAgo}m ago
          </p>
        </div>

        <div className="inline-flex rounded-[10px] border border-[#DCDDD3] bg-[#F4F1E8] p-0.5">
          <button
            type="button"
            onClick={() => onSwitchEnrollmentMode('STANDARD')}
            className={`px-2.5 py-1 rounded-[8px] font-semibold cursor-pointer ${
              !isManaged ? 'bg-[#20392E] text-[#F4F1E8]' : 'text-[#536B5E]'
            }`}
          >
            Standard
          </button>
          <button
            type="button"
            onClick={() => onSwitchEnrollmentMode('DEVICE_OWNER')}
            className={`px-2.5 py-1 rounded-[8px] font-semibold cursor-pointer ${
              isManaged ? 'bg-[#20392E] text-[#F4F1E8]' : 'text-[#536B5E]'
            }`}
          >
            Fully Managed
          </button>
        </div>
      </div>

      {/* Capability Adapter Checklist */}
      <div className="py-4 space-y-2.5">
        <span className="text-[13px] font-semibold text-[#242824] block">
          Device capability adapter status
        </span>

        <div className="divide-y divide-[#DCDDD3] border border-[#DCDDD3] rounded-[12px] overflow-hidden">
          {capabilityRows.map((row) => {
            const active = device.capabilities[row.key];
            const lockedByMode = Boolean(row.managedOnly && !isManaged);
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 px-4 py-3 bg-white"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-semibold text-[#242824]">{row.label}</p>
                    {lockedByMode && <Badge tone="neutral">Unsupported</Badge>}
                  </div>
                  <p className="text-[12px] text-[#536B5E]">{row.detail}</p>
                </div>
                <Switch
                  checked={active}
                  disabled={lockedByMode}
                  onChange={() => onToggleCapability(row.key)}
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-2 border-t border-[#DCDDD3] flex items-center justify-between gap-3 text-[12px] text-[#536B5E]">
        <span>
          Standard installs never claim Device Owner powers.
        </span>
        <button
          type="button"
          onClick={onCycleSyncDemo}
          className="text-[#20392E] font-semibold hover:underline cursor-pointer shrink-0"
        >
          Simulate connection state
        </button>
      </div>
    </Card>
  );
};

// --- EnrollmentCapabilityMatrix (PRD §4 Page 8 table) ---
export const EnrollmentCapabilityMatrix: React.FC = () => {
  const rows = [
    { cap: 'Pairing', standard: 'Yes (short-lived token)', managed: 'Yes (one-time credential)' },
    { cap: 'Usage reporting', standard: 'With Usage Access', managed: 'Yes, subject to API' },
    { cap: 'App inventory', standard: 'Best-effort / visibility-bound', managed: 'Broader managed inventory' },
    { cap: 'Suspend other apps', standard: 'Not guaranteed (overlay only)', managed: 'Supported packages' },
    { cap: 'Hide apps / kiosk', standard: 'No reliable guarantee', managed: 'Supported APIs / Lock Task' },
    { cap: 'Install restrictions', standard: 'Limited detection', managed: 'Stronger device policy' },
    { cap: 'Offline enforcement', standard: 'Cached, limited', managed: 'Cached, stronger' },
  ];

  return (
    <Card className="space-y-3">
      <div>
        <h3 className="text-[16px] font-bold text-[#20392E]">
          Standard vs. Fully Managed capability comparison
        </h3>
        <p className="text-[13px] text-[#536B5E]">
          Standard installation works on any existing phone without a factory reset; Fully Managed uses Android Enterprise Device Owner provisioning.
        </p>
      </div>

      <div className="overflow-x-auto border border-[#DCDDD3] rounded-[12px]">
        <table className="w-full text-left text-[13px] border-collapse">
          <thead>
            <tr className="bg-[#20392E] text-[#F4F1E8]">
              <th className="px-4 py-2.5 font-semibold">Capability</th>
              <th className="px-4 py-2.5 font-semibold">Mode A: Standard</th>
              <th className="px-4 py-2.5 font-semibold">Mode B: Fully Managed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCDDD3] bg-white">
            {rows.map((r) => (
              <tr key={r.cap}>
                <td className="px-4 py-2.5 font-semibold text-[#20392E]">{r.cap}</td>
                <td className="px-4 py-2.5 text-[#536B5E]">{r.standard}</td>
                <td className="px-4 py-2.5 text-[#242824] font-medium">{r.managed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

// --- TimeLimitEditor (PRD §6 Schedules & 10m / 2m Dual Warnings) ---
export const TimeLimitEditor: React.FC<{
  child: ChildProfile;
  onChange: (patch: Partial<ChildProfile>) => void;
}> = ({ child, onChange }) => (
  <Card className="space-y-5">
    <div>
      <h3 className="text-[16px] font-bold text-[#20392E]">Daily schedule, school hours & warnings</h3>
      <p className="text-[13px] text-[#536B5E] mt-0.5">
        Changes bump the versioned policy and sync to {child.name}’s device. Bramble restricts covered apps or shows a rest screen — it never claims to power off the phone.
      </p>
    </div>

    <Slider
      label="Daily screen-time allowance"
      valueLabel={`${child.daily_limit_minutes} min / day`}
      min={20}
      max={240}
      step={10}
      value={child.daily_limit_minutes}
      onChange={(val) => onChange({ daily_limit_minutes: val })}
    />

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label className="block text-[13px] font-semibold text-[#242824]">Bedtime begins</label>
        <input
          type="time"
          value={child.bedtime_start}
          onChange={(e) => onChange({ bedtime_start: e.target.value })}
          className="w-full h-10 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[14px] text-[#242824] tabular-nums"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-[13px] font-semibold text-[#242824]">Morning unlock</label>
        <input
          type="time"
          value={child.bedtime_end}
          onChange={(e) => onChange({ bedtime_end: e.target.value })}
          className="w-full h-10 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[14px] text-[#242824] tabular-nums"
        />
      </div>
    </div>

    {/* School Schedule */}
    <div className="p-4 rounded-[12px] bg-[#F4F1E8] border border-[#DCDDD3] space-y-3">
      <Switch
        checked={child.school_schedule_enabled}
        onChange={(val) => onChange({ school_schedule_enabled: val })}
        label="School hours focus schedule"
        description="Pauses entertainment apps during school hours while keeping learning tools available."
      />
      {child.school_schedule_enabled && (
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <label className="block text-[12px] font-semibold text-[#536B5E]">School starts</label>
            <input
              type="time"
              value={child.school_start}
              onChange={(e) => onChange({ school_start: e.target.value })}
              className="w-full h-9 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[13px] tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[12px] font-semibold text-[#536B5E]">School ends</label>
            <input
              type="time"
              value={child.school_end}
              onChange={(e) => onChange({ school_end: e.target.value })}
              className="w-full h-9 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[13px] tabular-nums"
            />
          </div>
        </div>
      )}
    </div>

    {/* Dual Advance Warnings (10m & 2m defaults per PRD §6) */}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
      <Slider
        label="First heads-up warning"
        valueLabel={`${child.warning_first_minutes} min before`}
        min={5}
        max={20}
        step={5}
        value={child.warning_first_minutes}
        onChange={(val) => onChange({ warning_first_minutes: val })}
      />
      <Slider
        label="Final calm wrap-up warning"
        valueLabel={`${child.warning_final_minutes} min before`}
        min={1}
        max={5}
        step={1}
        value={child.warning_final_minutes}
        onChange={(val) => onChange({ warning_final_minutes: val })}
      />
    </div>
  </Card>
);

// --- ApprovalRequestCard ---
export const ApprovalRequestCard: React.FC<{
  request: ApprovalRequest;
  onApprove: (reason?: string) => void;
  onDecline: (reason?: string) => void;
}> = ({ request, onApprove, onDecline }) => {
  const [reason, setReason] = useState('');
  const typeLabel: Record<ApprovalRequest['type'], string> = {
    VIDEO_CHANNEL: 'Video creator',
    WEBSITE_URL: 'Website access',
    APP_ACCESS: 'App access',
    TIME_EXTENSION: 'Extra screen time',
  };

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-[#536B5E]">
            {request.child_name} · {typeLabel[request.type]}
            {request.source_label ? ` · ${request.source_label}` : ''}
          </p>
          <h4 className="text-[15px] font-bold text-[#20392E] mt-0.5">{request.title}</h4>
          <p className="text-[12px] font-mono text-[#536B5E] mt-0.5">{request.target_value}</p>
        </div>
        {request.status === 'PENDING' ? (
          <Badge tone="amber">Pending</Badge>
        ) : request.status === 'APPROVED' ? (
          <Badge tone="moss">Approved</Badge>
        ) : (
          <Badge tone="neutral">Declined</Badge>
        )}
      </div>

      {request.child_note && (
        <p className="text-[13px] text-[#242824] bg-[#F4F1E8] px-3.5 py-2.5 rounded-[10px]">
          “{request.child_note}”
        </p>
      )}

      {request.status === 'PENDING' ? (
        <div className="space-y-2.5 pt-1">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional note for child (e.g. Approved for weekends)"
            className="w-full h-9 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[13px] text-[#242824] placeholder:text-[#536B5E]/65 focus:outline-none focus:border-[#20392E]"
          />
          <div className="flex items-center gap-2">
            <Button size="sm" variant="primary" onClick={() => onApprove(reason)}>
              <Check size={14} strokeWidth={2} />
              <span>Approve</span>
            </Button>
            <Button size="sm" variant="outline" onClick={() => onDecline(reason)}>
              <X size={14} strokeWidth={2} />
              <span>Decline</span>
            </Button>
          </div>
        </div>
      ) : (
        request.parent_reason && (
          <p className="text-[12px] text-[#536B5E]">Response: {request.parent_reason}</p>
        )
      )}
    </Card>
  );
};

// --- ContentApprovalRow ---
export const ContentApprovalRow: React.FC<{
  video: CachedVideo;
  onToggleBlock: () => void;
}> = ({ video, onToggleBlock }) => (
  <div className="flex items-center justify-between gap-4 py-3 px-4 bg-white border-b border-[#DCDDD3] last:border-b-0">
    <div className="flex items-center gap-3 min-w-0">
      {video.thumbnail_url ? (
        <img
          src={video.thumbnail_url}
          alt={video.title}
          className="w-20 h-12 rounded-[8px] object-cover bg-[#F4F1E8] shrink-0"
        />
      ) : (
        <div className="w-20 h-12 rounded-[8px] bg-[#F4F1E8] shrink-0" />
      )}
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-[#242824] truncate">{video.title}</p>
        <p className="text-[12px] text-[#536B5E] truncate">
          {video.channel_title} · Source: {video.source} · {video.duration_minutes}m
        </p>
      </div>
    </div>

    <div className="flex items-center gap-2 shrink-0">
      <Badge tone={video.is_blocked ? 'neutral' : 'moss'}>
        {video.is_blocked ? 'Hidden' : 'Allowed'}
      </Badge>
      <Button size="sm" variant="outline" onClick={onToggleBlock}>
        {video.is_blocked ? 'Restore' : 'Hide'}
      </Button>
    </div>
  </div>
);

// --- CreatorCard ---
export const CreatorCard: React.FC<{
  channel: ApprovedChannel;
  videoCount: number;
  onTogglePause: () => void;
  onRemove: () => void;
}> = ({ channel, videoCount, onTogglePause, onRemove }) => (
  <Card className="flex flex-col justify-between gap-4">
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar initials={channel.title.slice(0, 2)} tone="forest" size="md" />
        <div className="min-w-0">
          <h4 className="text-[15px] font-bold text-[#20392E] truncate">{channel.title}</h4>
          <p className="text-[12px] text-[#536B5E] truncate">
            {channel.handle} · Source: {channel.source}
          </p>
        </div>
      </div>
      <Badge tone={channel.is_paused ? 'amber' : 'moss'}>
        {channel.is_paused ? 'Paused' : 'Approved'}
      </Badge>
    </div>

    <div className="flex items-center justify-between pt-3 border-t border-[#DCDDD3] text-[12px] text-[#536B5E]">
      <span className="tabular-nums">
        {channel.category} · {videoCount} videos
      </span>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="outline" onClick={onTogglePause}>
          {channel.is_paused ? 'Resume' : 'Pause'}
        </Button>
        <IconButton label={`Remove ${channel.title}`} size="sm" onClick={onRemove}>
          <X size={15} strokeWidth={1.75} />
        </IconButton>
      </div>
    </div>
  </Card>
);

// --- AppPermissionRow (PRD §5 Installed-App Inventory & Enforcement Outcomes) ---
const ENFORCEMENT_BADGE: Record<
  RuleEnforcementStatus,
  { label: string; tone: 'moss' | 'amber' | 'red' | 'neutral' }
> = {
  ENFORCED: { label: 'Enforced', tone: 'moss' },
  PENDING: { label: 'Pending', tone: 'amber' },
  PARTIALLY_SUPPORTED: { label: 'Partially supported', tone: 'amber' },
  UNSUPPORTED: { label: 'Unsupported', tone: 'red' },
};

export const AppPermissionRow: React.FC<{
  app: AppRule;
  onUpdate: (patch: Partial<AppRule>) => void;
}> = ({ app, onUpdate }) => {
  const enf = ENFORCEMENT_BADGE[app.enforcement_status] || ENFORCEMENT_BADGE.PARTIALLY_SUPPORTED;

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-4 py-4 bg-white border-b border-[#DCDDD3] last:border-b-0">
      <div className="min-w-0 space-y-1 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[14px] font-bold text-[#20392E]">{app.app_label}</p>
          <Badge tone={enf.tone}>{enf.label}</Badge>
          {app.newly_observed && <Badge tone="blue">New app</Badge>}
          {app.is_external_unregulated && <Badge tone="neutral">External app</Badge>}
        </div>
        <p className="text-[12px] font-mono text-[#536B5E] tabular-nums">
          {app.package_name} · v{app.version} · {app.app_type} · {app.category} · Used today:{' '}
          {app.minutes_used_today}m
          {app.access === 'LIMITED' ? ` / ${app.daily_limit_minutes}m` : ''}
        </p>
        {app.enforcement_note && (
          <p className="text-[12px] text-[#536B5E]">{app.enforcement_note}</p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <select
          value={app.access}
          onChange={(e) => {
            const next = e.target.value as AppRule['access'];
            onUpdate({
              access: next,
              daily_limit_minutes:
                next === 'LIMITED' && app.daily_limit_minutes === 0 ? 30 : app.daily_limit_minutes,
            });
          }}
          className="h-9 px-2.5 rounded-[10px] border border-[#DCDDD3] bg-white text-[13px] font-semibold text-[#242824] cursor-pointer"
        >
          <option value="ALLOWED">Allowed</option>
          <option value="LIMITED">Time limit</option>
          <option value="SCHEDULE">Allowed schedule</option>
          <option value="ALWAYS_ASK">Always ask</option>
          <option value="BLOCKED">Blocked</option>
        </select>

        {app.access === 'LIMITED' && (
          <select
            value={app.daily_limit_minutes}
            onChange={(e) => onUpdate({ daily_limit_minutes: Number(e.target.value) })}
            className="h-9 px-2.5 rounded-[10px] border border-[#DCDDD3] bg-[#F4F1E8] text-[13px] font-semibold text-[#20392E] tabular-nums cursor-pointer"
          >
            {[15, 20, 30, 45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m}m
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
};

// --- WebsiteRuleRow ---
export const WebsiteRuleRow: React.FC<{
  rule: WebsiteRule;
  onToggleRule: () => void;
  onRemove: () => void;
}> = ({ rule, onToggleRule, onRemove }) => (
  <div className="flex items-center justify-between gap-3 px-4 py-3 bg-white border-b border-[#DCDDD3] last:border-b-0">
    <div className="min-w-0">
      <p className="text-[14px] font-semibold text-[#242824] truncate">{rule.label}</p>
      <p className="text-[12px] font-mono text-[#536B5E] truncate">
        {rule.domain} · {rule.category}
      </p>
    </div>

    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onToggleRule}
        className="cursor-pointer"
        title="Click to switch Allow/Block"
      >
        <Badge tone={rule.rule === 'ALLOW' ? 'moss' : 'red'}>
          {rule.rule === 'ALLOW' ? 'Allowed' : 'Blocked'}
        </Badge>
      </button>
      <IconButton label={`Delete rule for ${rule.domain}`} size="sm" onClick={onRemove}>
        <X size={15} strokeWidth={1.75} />
      </IconButton>
    </div>
  </div>
);

// --- PairingCodePanel (PRD §11 Short-lived one-time pairing + Dual Mode instructions) ---
export const PairingCodePanel: React.FC<{
  pairingCode: string;
  deviceName: string;
  deviceMode: DeviceMode;
  expiresAt: string;
  onRegenerate: () => void;
}> = ({ pairingCode, deviceName, deviceMode, expiresAt, onRegenerate }) => {
  const [selectedSetup, setSelectedSetup] = useState<DeviceMode>(deviceMode);
  const minsLeft = Math.max(
    1,
    Math.round((new Date(expiresAt).getTime() - Date.now()) / 60000)
  );

  return (
    <Card tone="soft" className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-[14px] bg-white border border-[#DCDDD3] flex items-center justify-center text-[#20392E] shrink-0">
            <QrCode size={48} strokeWidth={1.5} />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12px] font-semibold text-[#536B5E]">
                Short-lived one-time enrollment token
              </p>
              <Badge tone="amber">Expires in {minsLeft}m</Badge>
            </div>
            <p className="text-[22px] font-bold font-mono tracking-wider text-[#20392E] tabular-nums">
              {pairingCode}
            </p>
            <p className="text-[12px] text-[#536B5E]">
              Single-use credential for {deviceName}. Reusable auth tokens are never stored in QR codes.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onRegenerate}>
          <RefreshCw size={14} strokeWidth={1.75} />
          <span>New one-time code</span>
        </Button>
      </div>

      <div className="pt-3 border-t border-[#DCDDD3] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#20392E]">
            Setup mode instructions
          </span>
          <div className="inline-flex rounded-[10px] border border-[#DCDDD3] bg-white p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setSelectedSetup('STANDARD')}
              className={`px-3 py-1 rounded-[8px] font-semibold cursor-pointer ${
                selectedSetup === 'STANDARD' ? 'bg-[#20392E] text-[#F4F1E8]' : 'text-[#536B5E]'
              }`}
            >
              Mode A: Standard
            </button>
            <button
              type="button"
              onClick={() => setSelectedSetup('DEVICE_OWNER')}
              className={`px-3 py-1 rounded-[8px] font-semibold cursor-pointer ${
                selectedSetup === 'DEVICE_OWNER' ? 'bg-[#20392E] text-[#F4F1E8]' : 'text-[#536B5E]'
              }`}
            >
              Mode B: Fully Managed
            </button>
          </div>
        </div>

        <p className="text-[12px] text-[#536B5E] leading-relaxed bg-white p-3 rounded-[10px] border border-[#DCDDD3]">
          {selectedSetup === 'STANDARD'
            ? 'Standard installation: Install Bramble Kids on an existing phone -> enter one-time code -> grant Usage Access & optional VPN/overlay separately -> run capability check and review best-effort app inventory.'
            : 'Fully Managed (Device Owner): Provision during initial setup or after factory reset via Android Enterprise -> launch Bramble Kids as Device Policy Controller -> pair with one-time credential -> verify package suspension & parent-controlled recovery instructions.'}
        </p>
      </div>
    </Card>
  );
};

// --- RestScreen ---
export const RestScreen: React.FC<{
  child: ChildProfile;
  reason?: string;
  onRequestExtension: () => void;
  onParentUnlock?: () => void;
  requestSent?: boolean;
}> = ({ child, reason, onRequestExtension, onParentUnlock, requestSent }) => (
  <div className="h-full flex flex-col items-center justify-center text-center px-6 py-8 bg-[#20392E] text-[#F4F1E8]">
    <BrambleEmblem size={56} variant="darkSurface" />
    <h2 className="text-[24px] font-bold mt-5 text-[#F4F1E8]">
      Time for a calm break, {child.name}
    </h2>
    <p className="text-[14px] text-[#C7D2B7] max-w-xs mt-2 leading-relaxed">
      {reason ||
        `You’ve finished today’s ${child.daily_limit_minutes} minutes of screen time. Next unlock opens at ${child.bedtime_end}.`}
    </p>

    <div className="mt-6 w-full max-w-xs rounded-[16px] bg-[#132E22] border border-[#9EAF91]/25 p-4 text-left space-y-2">
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-[#C7D2B7] flex items-center gap-1.5">
          <Clock size={14} strokeWidth={1.75} />
          Next available window
        </span>
        <span className="font-semibold text-[#F4F1E8] tabular-nums">{child.bedtime_end}</span>
      </div>
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-[#C7D2B7] flex items-center gap-1.5">
          <Sparkles size={14} strokeWidth={1.75} className="text-[#A7D129]" />
          Idea while resting
        </span>
        <span className="font-medium text-[#F4F1E8]">Sketch or read outside</span>
      </div>
    </div>

    <div className="mt-6 flex flex-col gap-2.5 w-full max-w-xs">
      <button
        type="button"
        disabled={requestSent}
        onClick={onRequestExtension}
        className="w-full min-h-[48px] rounded-[12px] bg-[#A7D129] text-[#132E22] font-bold text-[14px] hover:bg-[#99C222] disabled:opacity-60 transition-colors cursor-pointer"
      >
        {requestSent ? 'Request sent to parent' : 'Ask parent for +15 minutes'}
      </button>
      {onParentUnlock && (
        <button
          type="button"
          onClick={onParentUnlock}
          className="w-full min-h-[44px] rounded-[12px] bg-transparent border border-[#9EAF91]/35 text-[#F4F1E8] text-[13px] font-semibold hover:bg-[#132E22] transition-colors cursor-pointer"
        >
          Parent unlock (PIN)
        </button>
      )}
    </div>
  </div>
);
