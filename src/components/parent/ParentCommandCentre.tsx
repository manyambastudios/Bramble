/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Parent Command Centre (PRD v2.0 + Visual & UI System Guide v1.0)
 * Structured, analytical, calm desktop-first console with responsive mobile drawer/nav.
 */

import React, { useState } from 'react';
import {
  Home,
  PlaySquare,
  Globe,
  LayoutGrid,
  Timer,
  Smartphone,
  Settings,
  Plus,
  ShieldCheck,
  Code2,
  Menu,
  X,
  ArrowUpRight,
  Lock,
  Bell,
  Eye,
  RotateCcw,
  ScanSearch,
  Info,
} from 'lucide-react';
import {
  ParentSection,
  ApprovedChannel,
  BlockedKeyword,
  AppRule,
  SearchProviderOption,
} from '../../data/types';
import { DatabaseState, roomDb } from '../../data/roomDatabase';
import { BrambleLogo } from '../brand/BrambleLogos';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  SearchField,
  Separator,
  Switch,
  Tabs,
  TextField,
  useToast,
} from '../ui/Primitives';
import {
  AppPermissionRow,
  ApprovalRequestCard,
  ChildProfileCard,
  ContentApprovalRow,
  CreatorCard,
  DeviceStatusCard,
  EnrollmentCapabilityMatrix,
  PairingCodePanel,
  PolicyStatus,
  ScreenTimeRing,
  SyncStatusBanner,
  TimeLimitEditor,
  UsageBarChart,
  WebsiteRuleRow,
} from '../domain/BrambleDomain';

interface ParentCommandCentreProps {
  db: DatabaseState;
  onSwitchToKids: () => void;
  onOpenCodeInspector: () => void;
}

const NAV_ITEMS: { id: ParentSection; label: string; icon: React.ComponentType<any> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'videos', label: 'Videos', icon: PlaySquare },
  { id: 'browser', label: 'Browser', icon: Globe },
  { id: 'apps', label: 'Apps', icon: LayoutGrid },
  { id: 'screentime', label: 'Screen time', icon: Timer },
  { id: 'devices', label: 'Devices', icon: Smartphone },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const ParentCommandCentre: React.FC<ParentCommandCentreProps> = ({
  db,
  onSwitchToKids,
  onOpenCodeInspector,
}) => {
  const { pushToast } = useToast();
  const [section, setSection] = useState<ParentSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Videos state
  const [videoSearch, setVideoSearch] = useState('');
  const [showAddCreatorModal, setShowAddCreatorModal] = useState(false);
  const [creatorTitle, setCreatorTitle] = useState('');
  const [creatorHandle, setCreatorHandle] = useState('');
  const [creatorSource, setCreatorSource] = useState<ApprovedChannel['source']>('YouTube');
  const [creatorCategory, setCreatorCategory] =
    useState<ApprovedChannel['category']>('Science');

  // Browser state
  const [newDomain, setNewDomain] = useState('');
  const [newDomainRule, setNewDomainRule] = useState<'ALLOW' | 'BLOCK'>('ALLOW');
  const [newKeyword, setNewKeyword] = useState('');
  const [newKeywordCat, setNewKeywordCat] =
    useState<BlockedKeyword['category']>('Custom');

  // Apps inventory search, filter & sort
  const [appFilter, setAppFilter] = useState<'ALL' | AppRule['access']>('ALL');
  const [appSearch, setAppSearch] = useState('');
  const [appSort, setAppSort] = useState<'RECENT' | 'NAME' | 'USAGE'>('RECENT');

  // PIN update
  const [pinDraft, setPinDraft] = useState(db.settings.master_pin);

  const activeChild =
    db.children.find((c) => c.id === db.activeChildId) || db.children[0];
  const activeDevice =
    db.devices.find((d) => d.child_id === activeChild.id) || db.devices[0];

  const pendingRequests = db.requests.filter((r) => r.status === 'PENDING');
  const childChannels = db.channels;
  const totalBudget = activeChild.daily_limit_minutes + activeChild.bonus_minutes_today;

  const sectionMeta: Record<ParentSection, { title: string; subtitle: string }> = {
    home: {
      title: `Good day, ${db.settings.guardian_name.split(' ')[0]}`,
      subtitle: `Overview for ${db.settings.family_name} · ${activeChild.name} selected`,
    },
    videos: {
      title: 'Videos & multi-provider feeds',
      subtitle: 'Manage provider integrations, approved creators, and item-level rules.',
    },
    browser: {
      title: 'Browser & web safety',
      subtitle: 'Configure search provider, allow/block lists, SafeSearch, and keyword rules.',
    },
    apps: {
      title: 'Installed-app inventory & control',
      subtitle: `Inventory completeness: ${
        activeDevice.inventory_completeness === 'COMPLETE' ? 'Complete (Managed)' : 'Best-effort (Standard)'
      } · Shows actual per-rule enforcement status.`,
    },
    screentime: {
      title: 'Screen time & schedules',
      subtitle: `Set daily allowances, school focus hours, bedtime, and 10m/2m advance warnings for ${activeChild.name}.`,
    },
    devices: {
      title: 'Paired devices & enrollment',
      subtitle: 'Compare Standard vs. Fully Managed capabilities, inspect versioned policy sync, and pair devices.',
    },
    settings: {
      title: 'Family settings & privacy',
      subtitle: 'Manage Guardian PIN, notifications, child transparency notices, and recovery.',
    },
  };

  const handleAddCreator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorTitle.trim()) return;
    roomDb.addApprovedChannel({
      child_id: activeChild.id,
      youtube_channel_id: `uc_${Date.now().toString(36)}`,
      title: creatorTitle.trim(),
      handle:
        creatorHandle.trim() ||
        `@${creatorTitle.trim().replace(/\s+/g, '')}`,
      subscriber_count: 'Curated',
      source: creatorSource,
      category: creatorCategory,
    });
    setCreatorTitle('');
    setCreatorHandle('');
    setShowAddCreatorModal(false);
    pushToast(`Added ${creatorTitle.trim()} to approved creators`);
  };

  const handleAddSiteRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim()) return;
    roomDb.addWebsiteRule(newDomain, newDomainRule);
    pushToast(
      `${newDomainRule === 'ALLOW' ? 'Allowed' : 'Blocked'} ${newDomain.trim()}`
    );
    setNewDomain('');
  };

  const handleAddKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    roomDb.addBlockedKeyword(newKeyword, newKeywordCat);
    pushToast(`Added keyword filter "${newKeyword.trim()}"`);
    setNewKeyword('');
  };

  const handleCycleSyncState = (deviceId: string, current: typeof activeDevice.sync_state) => {
    const order: typeof activeDevice.sync_state[] = [
      'SYNCED',
      'MANAGED',
      'PENDING_SYNC',
      'PARTIALLY_APPLIED',
      'PERMISSION_NEEDED',
      'OFFLINE',
    ];
    const next = order[(order.indexOf(current) + 1) % order.length];
    roomDb.setDeviceSyncState(deviceId, next);
    pushToast(`Device status set to ${next.toLowerCase().replace('_', ' ')}`, 'info');
  };

  const filteredApps = db.appRules
    .filter((a) => appFilter === 'ALL' || a.access === appFilter)
    .filter((a) => {
      const q = appSearch.toLowerCase().trim();
      if (!q) return true;
      return (
        a.app_label.toLowerCase().includes(q) ||
        a.package_name.toLowerCase().includes(q) ||
        a.developer.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (appSort === 'NAME') return a.app_label.localeCompare(b.app_label);
      if (appSort === 'USAGE') return b.minutes_used_today - a.minutes_used_today;
      return new Date(b.observed_at).getTime() - new Date(a.observed_at).getTime();
    });

  return (
    <div className="min-h-screen bg-[#F4F1E8] text-[#242824] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[264px] bg-[#FAF8F2] border-r border-[#DCDDD3] shrink-0 sticky top-0 h-screen">
        <div className="px-6 pt-6 pb-5">
          <BrambleLogo variant="horizontal" className="h-8 w-auto" />
        </div>

        {/* Family Child Switcher */}
        <div className="px-4 pb-4">
          <label className="block text-[12px] font-semibold text-[#536B5E] px-2 mb-2">
            Active child profile
          </label>
          <div className="space-y-1.5">
            {db.children.map((child) => {
              const selected = child.id === activeChild.id;
              const dev = db.devices.find((d) => d.child_id === child.id) || db.devices[0];
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => roomDb.setActiveChild(child.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[12px] text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#20392E] text-[#F4F1E8]'
                      : 'bg-white border border-[#DCDDD3] text-[#242824] hover:bg-[#F4F1E8]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      initials={child.avatar_initials}
                      tone={selected ? 'lime' : child.accent_tone}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold truncate">{child.name}</p>
                      <p
                        className={`text-[11px] truncate ${
                          selected ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                        }`}
                      >
                        {dev.device_name}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      dev.sync_state === 'SYNCED' || dev.sync_state === 'MANAGED'
                        ? 'bg-[#A7D129]'
                        : dev.sync_state === 'OFFLINE'
                        ? 'bg-[#9EAF91]'
                        : 'bg-amber-400'
                    }`}
                    title={dev.sync_state}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <Separator />

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Parent sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const badgeCount =
              item.id === 'home' && pendingRequests.length > 0
                ? pendingRequests.length
                : item.id === 'apps' && db.appRules.some((a) => a.newly_observed)
                ? db.appRules.filter((a) => a.newly_observed).length
                : undefined;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C7D2B7]/65 text-[#132E22]'
                    : 'text-[#536B5E] hover:text-[#20392E] hover:bg-[#F4F1E8]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={19} strokeWidth={active ? 2.1 : 1.75} />
                  <span>{item.label}</span>
                </span>
                {badgeCount !== undefined && (
                  <span className="px-2 py-0.5 rounded-full bg-[#20392E] text-[#F4F1E8] text-[11px] tabular-nums">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DCDDD3] space-y-2">
          <Button
            variant="primary"
            className="w-full justify-between"
            onClick={onSwitchToKids}
          >
            <span>Open Bramble Kids</span>
            <ArrowUpRight size={16} strokeWidth={1.75} />
          </Button>
          <button
            type="button"
            onClick={onOpenCodeInspector}
            className="w-full flex items-center justify-center gap-1.5 py-2 text-[12px] font-semibold text-[#536B5E] hover:text-[#20392E] cursor-pointer"
          >
            <Code2 size={14} strokeWidth={1.75} />
            <span>Kotlin & Supabase v2.0 specs</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-10">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FAF8F2]/95 backdrop-blur-sm border-b border-[#DCDDD3] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-[10px] text-[#20392E] hover:bg-[#C7D2B7]/35 cursor-pointer"
            >
              <Menu size={20} strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <p className="text-[12px] text-[#536B5E] truncate">
                Parent Command Centre <span className="mx-1">/</span>{' '}
                <span className="text-[#20392E] font-semibold">
                  {NAV_ITEMS.find((n) => n.id === section)?.label}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PolicyStatus state={activeDevice.sync_state} />
            <Button
              size="sm"
              variant="outline"
              onClick={onSwitchToKids}
              className="hidden sm:inline-flex"
            >
              <span>Bramble Kids</span>
              <ArrowUpRight size={14} strokeWidth={1.75} />
            </Button>
          </div>
        </header>

        {/* Main Viewport Container */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-[28px] sm:text-[32px] font-bold text-[#20392E] tracking-tight leading-tight">
                {sectionMeta[section].title}
              </h1>
              <p className="text-[14px] text-[#536B5E] mt-1">
                {sectionMeta[section].subtitle}
              </p>
            </div>

            {section === 'videos' && (
              <Button onClick={() => setShowAddCreatorModal(true)}>
                <Plus size={16} strokeWidth={2} />
                <span>Approve creator</span>
              </Button>
            )}

            {section === 'apps' && (
              <Button
                variant="outline"
                onClick={() => {
                  const obs = roomDb.simulateNewAppObserved(activeChild.id);
                  pushToast(`Observed new app: ${obs.app_label}`, 'info');
                }}
              >
                <ScanSearch size={16} strokeWidth={1.75} />
                <span>Simulate new app install</span>
              </Button>
            )}
          </div>

          <SyncStatusBanner
            device={activeDevice}
            onSyncNow={() => {
              roomDb.syncDeviceNow(activeDevice.id);
              pushToast(`Sync check completed for ${activeDevice.device_name}`);
            }}
            onReviewPermissions={() => setSection('devices')}
          />

          {/* ==================== SECTION 1: HOME ==================== */}
          {section === 'home' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {db.children.map((child) => {
                  const dev =
                    db.devices.find((d) => d.child_id === child.id) || db.devices[0];
                  return (
                    <ChildProfileCard
                      key={child.id}
                      child={child}
                      device={dev}
                      selected={child.id === activeChild.id}
                      onSelect={() => roomDb.setActiveChild(child.id)}
                      onToggleRest={() => {
                        roomDb.toggleChildRest(child.id);
                        pushToast(
                          child.is_resting
                            ? `Resumed access for ${child.name}`
                            : `Paused ${child.name}’s device`
                        );
                      }}
                    />
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-[18px] font-bold text-[#20392E]">
                        {activeChild.name}’s screen time
                      </h2>
                      <p className="text-[13px] text-[#536B5E]">
                        Daily budget & 7-day trend
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSection('screentime')}
                    >
                      Edit limits
                    </Button>
                  </div>

                  <div className="flex items-center gap-5 p-4 rounded-[14px] bg-[#F4F1E8]">
                    <ScreenTimeRing
                      usedMinutes={activeChild.minutes_used_today}
                      limitMinutes={totalBudget}
                    />
                    <div className="space-y-1.5">
                      <p className="text-[14px] font-semibold text-[#242824] tabular-nums">
                        {activeChild.minutes_used_today} min used today
                      </p>
                      <p className="text-[13px] text-[#536B5E] tabular-nums">
                        Daily limit {totalBudget} min · Warnings at {activeChild.warning_first_minutes}m & {activeChild.warning_final_minutes}m
                      </p>
                      <div className="pt-1 flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            roomDb.grantBonusMinutes(activeChild.id, 15);
                            pushToast(`Added +15 min for ${activeChild.name}`);
                          }}
                        >
                          +15m today
                        </Button>
                      </div>
                    </div>
                  </div>

                  <UsageBarChart
                    data={activeChild.weekly_usage_minutes}
                    limitMinutes={activeChild.daily_limit_minutes}
                  />
                </Card>

                <div className="lg:col-span-7 space-y-6">
                  <div className="space-y-3">
                    <h2 className="text-[18px] font-bold text-[#20392E]">
                      Pending requests ({pendingRequests.length})
                    </h2>

                    {pendingRequests.length === 0 ? (
                      <EmptyState
                        title="No pending requests"
                        description="When Leo or Maya asks for a creator, website, app, or extra minutes, their request will appear here."
                      />
                    ) : (
                      <div className="space-y-3">
                        {pendingRequests.map((req) => (
                          <ApprovalRequestCard
                            key={req.id}
                            request={req}
                            onApprove={(reason) => {
                              roomDb.resolveRequest(req.id, 'APPROVED', reason);
                              pushToast(`Approved "${req.title}"`);
                            }}
                            onDecline={(reason) => {
                              roomDb.resolveRequest(req.id, 'DECLINED', reason);
                              pushToast(`Declined "${req.title}"`, 'info');
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <Card className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[16px] font-bold text-[#20392E]">
                        Audit & activity log
                      </h2>
                      <span className="text-[12px] text-[#536B5E]">Latest device events</span>
                    </div>
                    <div className="divide-y divide-[#DCDDD3]">
                      {db.logs.slice(0, 6).map((log) => (
                        <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[#242824] truncate">
                              {log.title}
                            </p>
                            <p className="text-[12px] text-[#536B5E]">{log.detail_text}</p>
                          </div>
                          <span className="text-[11px] text-[#536B5E] tabular-nums shrink-0">
                            {new Date(log.logged_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* ==================== SECTION 2: VIDEOS ==================== */}
          {section === 'videos' && (
            <div className="space-y-6">
              {/* Multi-provider adapters & release-gate status (PRD §8) */}
              <div className="space-y-3">
                <h2 className="text-[18px] font-bold text-[#20392E]">
                  Video providers & integrations
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                  {db.videoProviders.map((prov) => (
                    <Card key={prov.id} className="flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[15px] font-bold text-[#20392E]">{prov.name}</h3>
                          <Badge
                            tone={
                              prov.status === 'CONNECTED'
                                ? 'moss'
                                : prov.status === 'UNAVAILABLE'
                                ? 'amber'
                                : 'neutral'
                            }
                          >
                            {prov.status === 'CONNECTED'
                              ? 'Connected'
                              : prov.status === 'UNAVAILABLE'
                              ? 'Paused'
                              : 'Unsupported'}
                          </Badge>
                        </div>
                        <p className="text-[12px] font-medium text-[#536B5E]">
                          {prov.attribution_label}
                        </p>
                        <p className="text-[12px] text-[#536B5E] leading-relaxed">
                          {prov.constraint_note}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#DCDDD3] flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-[#242824]">
                          {prov.status === 'UNSUPPORTED'
                            ? 'Gated on official API'
                            : prov.enabled
                            ? 'Active in Kids feed'
                            : 'Disabled'}
                        </span>
                        <Switch
                          checked={prov.enabled}
                          disabled={prov.status === 'UNSUPPORTED'}
                          onChange={() => {
                            roomDb.toggleVideoProvider(prov.id);
                            pushToast(`Updated ${prov.name} provider status`);
                          }}
                        />
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Approved Creators Grid */}
              <div className="space-y-3">
                <h2 className="text-[18px] font-bold text-[#20392E]">
                  Approved creators ({childChannels.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {childChannels.map((chan) => (
                    <CreatorCard
                      key={chan.id}
                      channel={chan}
                      videoCount={
                        db.videos.filter((v) => v.approved_channel_id === chan.id).length
                      }
                      onTogglePause={() => {
                        roomDb.toggleChannelPause(chan.id);
                        pushToast(
                          chan.is_paused ? `Resumed ${chan.title}` : `Paused ${chan.title}`
                        );
                      }}
                      onRemove={() => {
                        roomDb.removeApprovedChannel(chan.id);
                        pushToast(`Removed ${chan.title}`, 'info');
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Video Review Queue / Item Catalogue */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-[18px] font-bold text-[#20392E]">
                    Video item controls ({db.videos.length})
                  </h2>
                  <SearchField
                    value={videoSearch}
                    onChange={setVideoSearch}
                    placeholder="Filter curated videos..."
                    className="sm:w-72"
                  />
                </div>

                <Card padding="none" className="overflow-hidden">
                  {db.videos
                    .filter((v) => {
                      const q = videoSearch.toLowerCase().trim();
                      if (!q) return true;
                      return (
                        v.title.toLowerCase().includes(q) ||
                        v.channel_title.toLowerCase().includes(q)
                      );
                    })
                    .map((video) => (
                      <ContentApprovalRow
                        key={video.id}
                        video={video}
                        onToggleBlock={() => {
                          roomDb.toggleBlockVideo(video.id);
                          pushToast(
                            video.is_blocked
                              ? `Restored "${video.title}"`
                              : `Hidden "${video.title}"`
                          );
                        }}
                      />
                    ))}
                </Card>
              </div>
            </div>
          )}

          {/* ==================== SECTION 3: BROWSER ==================== */}
          {section === 'browser' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="space-y-2">
                  <label className="block text-[14px] font-semibold text-[#242824]">
                    Default search provider
                  </label>
                  <select
                    value={db.settings.search_provider}
                    onChange={(e) => {
                      roomDb.updateSettings({
                        search_provider: e.target.value as SearchProviderOption,
                      });
                      pushToast(`Search provider set to ${e.target.value}`);
                    }}
                    className="w-full h-10 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[13px] font-semibold text-[#20392E]"
                  >
                    <option value="DuckDuckGo Safe">DuckDuckGo Safe (Strict)</option>
                    <option value="Google SafeSearch">Google SafeSearch</option>
                    <option value="Kiddle">Kiddle Visual Safe Search</option>
                  </select>
                  <p className="text-[12px] text-[#536B5E]">
                    Used by Bramble Browser’s address bar and search tabs.
                  </p>
                </Card>

                <Card>
                  <Switch
                    checked={db.settings.safe_search_strict}
                    onChange={(val) => {
                      roomDb.updateSettings({ safe_search_strict: val });
                      pushToast(val ? 'SafeSearch Strict enabled' : 'SafeSearch relaxed');
                    }}
                    label="SafeSearch Strict mode"
                    description="Enforces SafeSearch parameters where supported by the chosen provider."
                  />
                </Card>

                <Card>
                  <Switch
                    checked={db.settings.pause_web_during_bedtime}
                    onChange={(val) => {
                      roomDb.updateSettings({ pause_web_during_bedtime: val });
                      pushToast('Updated bedtime browser schedule');
                    }}
                    label="Pause web during bedtime"
                    description={`Browser rests between ${activeChild.bedtime_start} and ${activeChild.bedtime_end}.`}
                  />
                </Card>
              </div>

              {/* Filtering Boundaries Disclosure (PRD §7) */}
              <Card tone="soft" className="flex items-start gap-3">
                <Info size={18} strokeWidth={1.75} className="text-[#20392E] mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <h3 className="text-[14px] font-bold text-[#20392E]">
                    Browser & DNS filtering boundaries
                  </h3>
                  <p className="text-[13px] text-[#536B5E] leading-relaxed">
                    Domain filtering blocks specified domains across browsers, while Bramble Browser applies keyword and SafeSearch filters locally. DNS filtering cannot inspect encrypted HTTPS page contents or individual third-party video streams inside external apps.
                  </p>
                </div>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <Card className="space-y-3">
                    <h3 className="text-[16px] font-bold text-[#20392E]">
                      Add website allow or block rule
                    </h3>
                    <form onSubmit={handleAddSiteRule} className="flex flex-col sm:flex-row gap-2.5">
                      <TextField
                        placeholder="e.g. wikipedia.org or example-site.com"
                        value={newDomain}
                        onChange={(e) => setNewDomain(e.target.value)}
                      />
                      <select
                        value={newDomainRule}
                        onChange={(e) =>
                          setNewDomainRule(e.target.value as 'ALLOW' | 'BLOCK')
                        }
                        className="h-10 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[13px] font-semibold"
                      >
                        <option value="ALLOW">Allow</option>
                        <option value="BLOCK">Block</option>
                      </select>
                      <Button type="submit">Add rule</Button>
                    </form>
                  </Card>

                  <Card padding="none" className="overflow-hidden">
                    <div className="px-4 py-3 bg-[#F4F1E8] border-b border-[#DCDDD3] flex items-center justify-between">
                      <h3 className="text-[14px] font-bold text-[#20392E]">
                        Website rules ({db.websiteRules.length})
                      </h3>
                      <span className="text-[12px] text-[#536B5E]">Click badge to toggle</span>
                    </div>
                    {db.websiteRules.map((rule) => (
                      <WebsiteRuleRow
                        key={rule.id}
                        rule={rule}
                        onToggleRule={() => {
                          roomDb.toggleWebsiteRuleType(rule.id);
                          pushToast(`Updated rule for ${rule.domain}`);
                        }}
                        onRemove={() => {
                          roomDb.removeWebsiteRule(rule.id);
                          pushToast(`Removed rule for ${rule.domain}`, 'info');
                        }}
                      />
                    ))}
                  </Card>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <Card className="space-y-4">
                    <div>
                      <h3 className="text-[16px] font-bold text-[#20392E]">
                        Filtered search keywords
                      </h3>
                      <p className="text-[12px] text-[#536B5E] mt-0.5">
                        Coarse metadata/query signal applied in Bramble Browser and Bramble Videos.
                      </p>
                    </div>

                    <form onSubmit={handleAddKeyword} className="flex gap-2">
                      <TextField
                        placeholder="Add keyword to pause..."
                        value={newKeyword}
                        onChange={(e) => setNewKeyword(e.target.value)}
                      />
                      <select
                        value={newKeywordCat}
                        onChange={(e) =>
                          setNewKeywordCat(e.target.value as BlockedKeyword['category'])
                        }
                        className="h-10 px-2.5 rounded-[10px] border border-[#DCDDD3] bg-white text-[12px] font-semibold"
                      >
                        <option value="Custom">Custom</option>
                        <option value="Clickbait">Clickbait</option>
                        <option value="Violence">Violence</option>
                        <option value="Explicit">Explicit</option>
                      </select>
                      <Button type="submit">Add</Button>
                    </form>

                    <div className="flex flex-wrap gap-2">
                      {db.keywords.map((kw) => (
                        <span
                          key={kw.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F1E8] border border-[#DCDDD3] text-[12px] font-semibold text-[#20392E]"
                        >
                          <span>{kw.keyword}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${kw.keyword}`}
                            onClick={() => roomDb.removeBlockedKeyword(kw.id)}
                            className="text-[#536B5E] hover:text-[#20392E] cursor-pointer"
                          >
                            <X size={13} strokeWidth={2} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </Card>

                  {db.requests.filter((r) => r.type === 'WEBSITE_URL').length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-[15px] font-bold text-[#20392E]">Website requests</h3>
                      {db.requests
                        .filter((r) => r.type === 'WEBSITE_URL')
                        .map((req) => (
                          <ApprovalRequestCard
                            key={req.id}
                            request={req}
                            onApprove={(reason) => {
                              roomDb.resolveRequest(req.id, 'APPROVED', reason);
                              pushToast(`Allowed ${req.target_value}`);
                            }}
                            onDecline={(reason) => {
                              roomDb.resolveRequest(req.id, 'DECLINED', reason);
                              pushToast(`Declined ${req.target_value}`, 'info');
                            }}
                          />
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== SECTION 4: INSTALLED-APP INVENTORY ==================== */}
          {section === 'apps' && (
            <div className="space-y-5">
              {/* Inventory Completeness & Enrollment Context */}
              <Card tone="soft" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck size={19} strokeWidth={1.75} className="text-[#20392E] mt-0.5 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-[14px] font-bold text-[#20392E]">
                      {activeDevice.device_mode === 'DEVICE_OWNER'
                        ? 'Fully Managed Inventory · System package suspension available'
                        : 'Standard Mode Inventory · Best-effort package visibility'}
                    </p>
                    <p className="text-[13px] text-[#536B5E]">
                      {activeDevice.device_mode === 'DEVICE_OWNER'
                        ? 'Blocked and Always-ask apps are suspended at the system level via DevicePolicyManager.'
                        : 'Standard installs show guidance overlays rather than hard package suspension, and cannot silently quarantine new installs.'}
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => setSection('devices')}>
                  Manage mode
                </Button>
              </Card>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <SearchField
                  value={appSearch}
                  onChange={setAppSearch}
                  placeholder="Search installed packages, names, developers..."
                  className="md:w-80"
                />
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold text-[#536B5E]">Sort:</span>
                  <select
                    value={appSort}
                    onChange={(e) => setAppSort(e.target.value as typeof appSort)}
                    className="h-9 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[13px] font-semibold"
                  >
                    <option value="RECENT">Recently observed</option>
                    <option value="NAME">App name (A–Z)</option>
                    <option value="USAGE">Most used today</option>
                  </select>
                </div>
              </div>

              <Tabs
                items={[
                  { id: 'ALL', label: 'All installed', count: db.appRules.length },
                  {
                    id: 'ALLOWED',
                    label: 'Allowed',
                    count: db.appRules.filter((a) => a.access === 'ALLOWED').length,
                  },
                  {
                    id: 'LIMITED',
                    label: 'Time limit',
                    count: db.appRules.filter((a) => a.access === 'LIMITED').length,
                  },
                  {
                    id: 'SCHEDULE',
                    label: 'Schedule',
                    count: db.appRules.filter((a) => a.access === 'SCHEDULE').length,
                  },
                  {
                    id: 'ALWAYS_ASK',
                    label: 'Always ask',
                    count: db.appRules.filter((a) => a.access === 'ALWAYS_ASK').length,
                  },
                  {
                    id: 'BLOCKED',
                    label: 'Blocked',
                    count: db.appRules.filter((a) => a.access === 'BLOCKED').length,
                  },
                ]}
                activeId={appFilter}
                onChange={(id) => setAppFilter(id as typeof appFilter)}
              />

              <Card padding="none" className="overflow-hidden">
                {filteredApps.length === 0 ? (
                  <div className="p-8 text-center text-[13px] text-[#536B5E]">
                    No installed apps match this filter.
                  </div>
                ) : (
                  filteredApps.map((app) => (
                    <AppPermissionRow
                      key={app.id}
                      app={app}
                      onUpdate={(patch) => {
                        roomDb.updateAppRule(app.id, patch);
                        pushToast(`Updated rule for ${app.app_label}`);
                      }}
                    />
                  ))
                )}
              </Card>
            </div>
          )}

          {/* ==================== SECTION 5: SCREEN TIME ==================== */}
          {section === 'screentime' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <TimeLimitEditor
                  child={activeChild}
                  onChange={(patch) => {
                    roomDb.updateChild(activeChild.id, patch);
                  }}
                />
              </div>

              <div className="lg:col-span-5 space-y-5">
                <Card className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-bold text-[#20392E]">
                      Today’s balance — {activeChild.name}
                    </h3>
                    <Badge tone={activeChild.is_resting ? 'amber' : 'moss'}>
                      {activeChild.is_resting ? 'Resting' : 'Active'}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-5">
                    <ScreenTimeRing
                      usedMinutes={activeChild.minutes_used_today}
                      limitMinutes={totalBudget}
                    />
                    <div className="space-y-2">
                      <p className="text-[14px] text-[#242824] tabular-nums">
                        <strong>{activeChild.minutes_used_today} min</strong> used of{' '}
                        <strong>{totalBudget} min</strong>
                      </p>
                      <p className="text-[12px] text-[#536B5E]">
                        Reporting: {activeDevice.capabilities.usage_access ? 'Usage Access active' : 'Usage Access disabled'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            roomDb.grantBonusMinutes(activeChild.id, 15);
                            pushToast(`Granted +15 min to ${activeChild.name}`);
                          }}
                        >
                          +15 minutes
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            roomDb.toggleChildRest(activeChild.id);
                            pushToast(
                              activeChild.is_resting
                                ? `Resumed ${activeChild.name}’s device`
                                : `Paused ${activeChild.name}’s device`
                            );
                          }}
                        >
                          {activeChild.is_resting ? 'End rest' : 'Start rest now'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card>
                  <h3 className="text-[16px] font-bold text-[#20392E] mb-2">
                    7-day screen-time pattern
                  </h3>
                  <UsageBarChart
                    data={activeChild.weekly_usage_minutes}
                    limitMinutes={activeChild.daily_limit_minutes}
                  />
                </Card>
              </div>
            </div>
          )}

          {/* ==================== SECTION 6: DEVICES & CAPABILITY MATRIX ==================== */}
          {section === 'devices' && (
            <div className="space-y-6">
              <PairingCodePanel
                pairingCode={activeDevice.pairing_code}
                deviceName={activeDevice.device_name}
                deviceMode={activeDevice.device_mode}
                expiresAt={activeDevice.pairing_expires_at}
                onRegenerate={() => {
                  const code = roomDb.regeneratePairingCode(activeDevice.id);
                  pushToast(`Generated one-time code ${code} (valid 15m)`);
                }}
              />

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                {db.devices.map((dev) => {
                  const owner =
                    db.children.find((c) => c.id === dev.child_id) || db.children[0];
                  return (
                    <DeviceStatusCard
                      key={dev.id}
                      device={dev}
                      childName={owner.name}
                      onSyncNow={() => {
                        roomDb.syncDeviceNow(dev.id);
                        pushToast(`Sync check finished for ${dev.device_name}`);
                      }}
                      onToggleCapability={(cap) => {
                        roomDb.toggleDeviceCapability(dev.id, cap);
                      }}
                      onSwitchEnrollmentMode={(mode) => {
                        roomDb.switchDeviceEnrollmentMode(dev.id, mode);
                        pushToast(
                          `${dev.device_name} set to ${
                            mode === 'DEVICE_OWNER' ? 'Fully Managed' : 'Standard'
                          }`
                        );
                      }}
                      onCycleSyncDemo={() =>
                        handleCycleSyncState(dev.id, dev.sync_state)
                      }
                    />
                  );
                })}
              </div>

              <EnrollmentCapabilityMatrix />
            </div>
          )}

          {/* ==================== SECTION 7: SETTINGS ==================== */}
          {section === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-5">
                <Card className="space-y-4">
                  <div className="flex items-center gap-2 text-[#20392E]">
                    <Lock size={18} strokeWidth={1.75} />
                    <h3 className="text-[16px] font-bold">Account & Guardian PIN</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <TextField
                      label="Family name"
                      value={db.settings.family_name}
                      onChange={(e) =>
                        roomDb.updateSettings({ family_name: e.target.value })
                      }
                    />
                    <TextField
                      label="Guardian email"
                      value={db.settings.guardian_email}
                      onChange={(e) =>
                        roomDb.updateSettings({ guardian_email: e.target.value })
                      }
                    />
                  </div>

                  <div className="flex items-end gap-3 max-w-xs">
                    <TextField
                      label="4-digit Parent PIN"
                      maxLength={4}
                      value={pinDraft}
                      onChange={(e) =>
                        setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                    />
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (pinDraft.length === 4) {
                          roomDb.updateSettings({ master_pin: pinDraft });
                          pushToast('Updated 4-digit Parent PIN');
                        }
                      }}
                    >
                      Save PIN
                    </Button>
                  </div>
                </Card>

                <Card className="space-y-4">
                  <div className="flex items-center gap-2 text-[#20392E]">
                    <Bell size={18} strokeWidth={1.75} />
                    <h3 className="text-[16px] font-bold">Notifications</h3>
                  </div>
                  <Switch
                    checked={db.settings.notify_on_request}
                    onChange={(val) =>
                      roomDb.updateSettings({ notify_on_request: val })
                    }
                    label="Approval request alerts"
                    description="Notify immediately when a child requests a creator, website, app, or time extension."
                  />
                  <Separator />
                  <Switch
                    checked={db.settings.notify_on_new_app}
                    onChange={(val) =>
                      roomDb.updateSettings({ notify_on_new_app: val })
                    }
                    label="New app observation alerts"
                    description="Create a review event whenever Bramble Kids observes a newly installed package."
                  />
                  <Separator />
                  <Switch
                    checked={db.settings.notify_on_blocked_search}
                    onChange={(val) =>
                      roomDb.updateSettings({ notify_on_blocked_search: val })
                    }
                    label="Paused search & filter alerts"
                    description="Log when a blocked keyword or restricted website is encountered."
                  />
                  <Separator />
                  <Switch
                    checked={db.settings.notify_daily_digest}
                    onChange={(val) =>
                      roomDb.updateSettings({ notify_daily_digest: val })
                    }
                    label="Evening family summary"
                    description="Send a calm daily screen-time summary at 20:00."
                  />
                </Card>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <Card className="space-y-4">
                  <div className="flex items-center gap-2 text-[#20392E]">
                    <Eye size={18} strokeWidth={1.75} />
                    <h3 className="text-[16px] font-bold">Privacy, transparency & least privilege</h3>
                  </div>
                  <p className="text-[13px] text-[#536B5E] leading-relaxed">
                    {db.settings.transparency_note}
                  </p>
                  <p className="text-[12px] text-[#536B5E] leading-relaxed">
                    Bramble never uses AccessibilityService shortcuts. Local VPN filtering requires explicit user disclosure and consent.
                  </p>
                  <Separator />
                  <Switch
                    checked={db.settings.share_watch_history_with_parent}
                    onChange={(val) =>
                      roomDb.updateSettings({ share_watch_history_with_parent: val })
                    }
                    label="Show watched creators in summary"
                  />
                  <Switch
                    checked={db.settings.share_search_history_with_parent}
                    onChange={(val) =>
                      roomDb.updateSettings({ share_search_history_with_parent: val })
                    }
                    label="Show browser searches in activity log"
                  />
                </Card>

                <Card tone="soft" className="space-y-3">
                  <h3 className="text-[15px] font-bold text-[#20392E]">
                    Native Android & Supabase v2.0 architecture
                  </h3>
                  <p className="text-[13px] text-[#536B5E]">
                    Inspect the Kotlin DeviceCapabilityAdapter, Room policy sync workers, and Supabase RLS v2.0 schema, or reset demo data.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={onOpenCodeInspector}>
                      <Code2 size={14} strokeWidth={1.75} />
                      <span>View v2.0 Kotlin & SQL specs</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        roomDb.resetToDefaults();
                        pushToast('Restored default v2.0 family data', 'info');
                      }}
                    >
                      <RotateCcw size={14} strokeWidth={1.75} />
                      <span>Reset demo data</span>
                    </Button>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#DCDDD3] grid grid-cols-5 h-16"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                active ? 'text-[#20392E]' : 'text-[#536B5E]'
              }`}
            >
              <Icon size={20} strokeWidth={active ? 2.2 : 1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#536B5E] cursor-pointer"
        >
          <Menu size={20} strokeWidth={1.75} />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex bg-[#132E22]/50">
          <div className="w-72 bg-[#FAF8F2] h-full flex flex-col border-r border-[#DCDDD3] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <BrambleLogo variant="horizontal" className="h-7 w-auto" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[#536B5E]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1 flex-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[14px] font-semibold ${
                      active ? 'bg-[#C7D2B7]/65 text-[#132E22]' : 'text-[#536B5E]'
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <Button
              className="w-full"
              onClick={() => {
                setMobileMenuOpen(false);
                onSwitchToKids();
              }}
            >
              Open Bramble Kids
            </Button>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Approve Creator Modal */}
      <Dialog
        open={showAddCreatorModal}
        onClose={() => setShowAddCreatorModal(false)}
        title="Approve video creator"
        description="Approved creators appear inside Bramble Kids Videos with clear source attribution."
      >
        <form onSubmit={handleAddCreator} className="space-y-4">
          <TextField
            label="Creator or channel name"
            placeholder="e.g. Veritasium"
            value={creatorTitle}
            onChange={(e) => setCreatorTitle(e.target.value)}
            required
          />
          <TextField
            label="Handle"
            placeholder="e.g. @veritasium"
            value={creatorHandle}
            onChange={(e) => setCreatorHandle(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-semibold text-[#242824] mb-1.5">
                Source
              </label>
              <select
                value={creatorSource}
                onChange={(e) =>
                  setCreatorSource(e.target.value as ApprovedChannel['source'])
                }
                className="w-full h-10 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[14px]"
              >
                <option value="YouTube">YouTube</option>
                <option value="Vimeo Curated">Vimeo Curated</option>
                <option value="Family Feed">Family Feed</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#242824] mb-1.5">
                Category
              </label>
              <select
                value={creatorCategory}
                onChange={(e) =>
                  setCreatorCategory(e.target.value as ApprovedChannel['category'])
                }
                className="w-full h-10 px-3 rounded-[10px] border border-[#DCDDD3] bg-white text-[14px]"
              >
                <option value="Science">Science</option>
                <option value="Making">Making</option>
                <option value="Space">Space</option>
                <option value="Animals">Animals</option>
                <option value="Literature">Literature</option>
                <option value="Arts & Crafts">Arts & Crafts</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddCreatorModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Approve creator</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
