/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * PIN-Gated Guardian Quick-Rules Drawer (Stage 1: Child-First Testing Controls)
 * Lets a guardian or tester verify Device Owner vs Standard capabilities, app blocks,
 * download locks, adult/keyword filters, and child approval requests without leaving Bramble Kids.
 */

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Code2,
  Check,
  Ban,
  Plus,
  Trash2,
  LayoutDashboard,
} from 'lucide-react';
import { AppRule, DeviceMode } from '../../data/types';
import { DatabaseState, roomDb } from '../../data/roomDatabase';
import { Badge, Button, Card, Switch, TextField, useToast } from '../ui/Primitives';

interface GuardianQuickRulesDrawerProps {
  db: DatabaseState;
  onClose: () => void;
  onOpenCodeInspector: () => void;
  onOpenParentPreview?: () => void;
}

export const GuardianQuickRulesDrawer: React.FC<GuardianQuickRulesDrawerProps> = ({
  db,
  onClose,
  onOpenCodeInspector,
  onOpenParentPreview,
}) => {
  const { pushToast } = useToast();
  const [newKeyword, setNewKeyword] = useState('');
  const [newDomain, setNewDomain] = useState('');

  const activeChild =
    db.children.find((c) => c.id === db.activeChildId) || db.children[0];
  const activeDevice =
    db.devices.find((d) => d.child_id === activeChild.id) || db.devices[0];

  const pendingRequests = db.requests.filter((r) => r.status === 'PENDING');
  const isManaged = activeDevice.device_mode === 'DEVICE_OWNER';

  const handleModeSwitch = (mode: DeviceMode) => {
    roomDb.switchDeviceEnrollmentMode(activeDevice.id, mode);
    pushToast(
      mode === 'DEVICE_OWNER'
        ? 'Switched to Fully Managed (Device Owner)'
        : 'Switched to Standard installation mode'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#132E22]/55 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Guardian Quick Rules"
    >
      <div className="w-full max-w-lg bg-[#F4F1E8] h-full shadow-2xl border-l border-[#DCDDD3] flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-[#20392E] text-[#F4F1E8] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#132E22] flex items-center justify-center text-[#A7D129]">
              <ShieldCheck size={19} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-[16px] font-bold">Guardian Quick Rules</h2>
              <p className="text-[12px] text-[#C7D2B7]">
                Test Android device locks for {activeChild.name} ({activeDevice.device_name})
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close quick rules"
            onClick={onClose}
            className="w-9 h-9 rounded-[10px] bg-[#132E22] hover:bg-white/10 flex items-center justify-center text-[#F4F1E8] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1. Android Control Mode */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-bold text-[#20392E]">
                  Android Enrollment Mode
                </h3>
                <p className="text-[12px] text-[#536B5E]">
                  Controls whether OS-level download & app locks apply
                </p>
              </div>
              <Badge tone={isManaged ? 'moss' : 'amber'}>
                {isManaged ? 'Device Owner' : 'Standard'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleModeSwitch('DEVICE_OWNER')}
                className={`min-h-[44px] px-3 rounded-[10px] border text-[12px] font-semibold cursor-pointer ${
                  isManaged
                    ? 'bg-[#20392E] text-[#F4F1E8] border-[#20392E]'
                    : 'bg-white text-[#242824] border-[#DCDDD3]'
                }`}
              >
                Fully Managed (DPM)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('STANDARD')}
                className={`min-h-[44px] px-3 rounded-[10px] border text-[12px] font-semibold cursor-pointer ${
                  !isManaged
                    ? 'bg-[#20392E] text-[#F4F1E8] border-[#20392E]'
                    : 'bg-white text-[#242824] border-[#DCDDD3]'
                }`}
              >
                Standard Install
              </button>
            </div>

            <div className="divide-y divide-[#DCDDD3] border border-[#DCDDD3] rounded-[12px] bg-[#FAF8F2]">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <div>
                  <p className="text-[13px] font-semibold text-[#242824]">
                    Block app installs & unknown APKs
                  </p>
                  <p className="text-[11px] font-mono text-[#536B5E]">
                    DISALLOW_INSTALL_APPS + UNKNOWN_SOURCES
                  </p>
                </div>
                <Switch
                  checked={activeDevice.capabilities.install_restriction}
                  onChange={() => {
                    roomDb.toggleDeviceCapability(activeDevice.id, 'install_restriction');
                    roomDb.toggleDeviceCapability(activeDevice.id, 'unknown_sources_blocked');
                  }}
                />
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5">
                <div>
                  <p className="text-[13px] font-semibold text-[#242824]">
                    Always-On VPN DNS (1.1.1.3 Adult Filter)
                  </p>
                  <p className="text-[11px] font-mono text-[#536B5E]">
                    BrambleVpnFilterService + SafeSearch VIP
                  </p>
                </div>
                <Switch
                  checked={activeDevice.capabilities.always_on_vpn}
                  onChange={() => {
                    roomDb.toggleDeviceCapability(activeDevice.id, 'always_on_vpn');
                    roomDb.toggleDeviceCapability(activeDevice.id, 'vpn_filter');
                  }}
                />
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5">
                <div>
                  <p className="text-[13px] font-semibold text-[#242824]">
                    Suspend blocked apps on device
                  </p>
                  <p className="text-[11px] font-mono text-[#536B5E]">
                    DevicePolicyManager.setPackagesSuspended
                  </p>
                </div>
                <Switch
                  checked={activeDevice.capabilities.package_suspension}
                  onChange={() =>
                    roomDb.toggleDeviceCapability(activeDevice.id, 'package_suspension')
                  }
                />
              </div>
            </div>
          </Card>

          {/* 2. Pending Child Requests */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-[#20392E]">
                Child requests ({pendingRequests.length} pending)
              </h3>
            </div>
            {pendingRequests.length === 0 ? (
              <p className="text-[12px] text-[#536B5E]">
                No pending requests. Tap “Ask parent” in Videos, Browser, or Apps to test live approvals.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3 rounded-[12px] bg-[#FAF8F2] border border-[#DCDDD3] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-bold text-[#20392E]">{req.title}</p>
                        <p className="text-[11px] font-mono text-[#536B5E]">{req.target_value}</p>
                      </div>
                      <Badge tone="amber">{req.type.replace('_', ' ')}</Badge>
                    </div>
                    {req.child_note && (
                      <p className="text-[12px] text-[#536B5E]">“{req.child_note}”</p>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => {
                          roomDb.resolveRequest(req.id, 'APPROVED', 'Approved in quick rules.');
                          pushToast(`Approved: ${req.title}`);
                        }}
                      >
                        <Check size={14} />
                        <span>Approve</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          roomDb.resolveRequest(req.id, 'DECLINED', 'Paused right now.');
                          pushToast(`Declined: ${req.title}`);
                        }}
                      >
                        <Ban size={14} />
                        <span>Decline</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 3. App Access Quick Controls */}
          <Card className="space-y-3">
            <h3 className="text-[14px] font-bold text-[#20392E]">
              Other apps & store locks ({db.appRules.length})
            </h3>
            <div className="divide-y divide-[#DCDDD3] border border-[#DCDDD3] rounded-[12px] bg-white overflow-hidden">
              {db.appRules.map((app) => (
                <div
                  key={app.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#242824] truncate">
                      {app.app_label}
                    </p>
                    <p className="text-[11px] font-mono text-[#536B5E] truncate">
                      {app.package_name}
                    </p>
                  </div>
                  <select
                    aria-label={`Access for ${app.app_label}`}
                    value={app.access}
                    onChange={(e) => {
                      const next = e.target.value as AppRule['access'];
                      roomDb.updateAppRule(app.id, { access: next });
                      pushToast(`${app.app_label} set to ${next}`);
                    }}
                    className="h-9 px-2.5 rounded-[8px] border border-[#DCDDD3] bg-[#FAF8F2] text-[12px] font-semibold text-[#20392E] cursor-pointer"
                  >
                    <option value="ALLOWED">Allowed</option>
                    <option value="LIMITED">Limited</option>
                    <option value="SCHEDULE">Scheduled</option>
                    <option value="ALWAYS_ASK">Always ask</option>
                    <option value="BLOCKED">Blocked</option>
                  </select>
                </div>
              ))}
            </div>
          </Card>

          {/* 4. Quick Blocked Keywords & Websites */}
          <Card className="space-y-3">
            <h3 className="text-[14px] font-bold text-[#20392E]">
              Blocked searches & adult/unsafe sites
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newKeyword.trim()) return;
                roomDb.addBlockedKeyword(newKeyword, 'Custom');
                pushToast(`Paused keyword “${newKeyword.trim()}”`);
                setNewKeyword('');
              }}
              className="flex gap-2"
            >
              <TextField
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="Block search word (e.g. horror)"
                className="min-h-[42px]"
              />
              <Button type="submit" size="sm" variant="outline">
                <Plus size={14} />
                <span>Add</span>
              </Button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {db.keywords.map((kw) => (
                <span
                  key={kw.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#FAF8F2] border border-[#DCDDD3] text-[12px] font-medium text-[#242824]"
                >
                  <span>{kw.keyword}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${kw.keyword}`}
                    onClick={() => roomDb.removeBlockedKeyword(kw.id)}
                    className="text-[#536B5E] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newDomain.trim()) return;
                roomDb.addWebsiteRule(newDomain, 'BLOCK');
                pushToast(`Blocked domain ${newDomain.trim()}`);
                setNewDomain('');
              }}
              className="flex gap-2 pt-2"
            >
              <TextField
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="Block domain (e.g. instagram.com)"
                className="min-h-[42px]"
              />
              <Button type="submit" size="sm" variant="outline">
                <Plus size={14} />
                <span>Block</span>
              </Button>
            </form>
          </Card>
        </div>

        {/* Drawer Footer */}
        <div className="p-4 bg-white border-t border-[#DCDDD3] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              onClose();
              onOpenCodeInspector();
            }}
          >
            <Code2 size={15} strokeWidth={1.75} />
            <span>Android Kotlin Specs</span>
          </Button>

          {onOpenParentPreview && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                onClose();
                onOpenParentPreview();
              }}
            >
              <LayoutDashboard size={15} strokeWidth={1.75} />
              <span>Stage 2 Parent View</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
