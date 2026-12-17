/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Persistent State & Policy Engine (Room / Supabase v2.0 Sync Simulation)
 */

import {
  ChildProfile,
  ManagedDevice,
  PolicySyncState,
  DeviceMode,
  FamilySettings,
  ApprovedChannel,
  CachedVideo,
  WebsiteRule,
  BlockedKeyword,
  AppRule,
  ApprovalRequest,
  ActivityLog,
  VideoProviderState,
  RuleEnforcementStatus,
} from './types';
import {
  INITIAL_FAMILY_SETTINGS,
  INITIAL_CHILDREN,
  INITIAL_DEVICES,
  INITIAL_VIDEO_PROVIDERS,
  INITIAL_APPROVED_CHANNELS,
  INITIAL_CACHED_VIDEOS,
  INITIAL_WEBSITE_RULES,
  INITIAL_BLOCKED_KEYWORDS,
  INITIAL_APP_RULES,
  INITIAL_APPROVAL_REQUESTS,
  INITIAL_ACTIVITY_LOGS,
  STREAM_PRIMARY,
  STREAM_SECONDARY,
  STREAM_TERTIARY,
  THUMBNAIL_BY_CATEGORY,
} from './seedData';

const STORAGE_KEY = 'bramble_kids_first_v12';

export interface DatabaseState {
  settings: FamilySettings;
  children: ChildProfile[];
  devices: ManagedDevice[];
  videoProviders: VideoProviderState[];
  channels: ApprovedChannel[];
  videos: CachedVideo[];
  websiteRules: WebsiteRule[];
  keywords: BlockedKeyword[];
  appRules: AppRule[];
  requests: ApprovalRequest[];
  logs: ActivityLog[];
  activeChildId: string;
}

function computeAppEnforcement(
  device: ManagedDevice,
  access: AppRule['access']
): { status: RuleEnforcementStatus; note: string } {
  if (device.sync_state === 'OFFLINE') {
    return {
      status: 'PENDING',
      note: 'Device offline; rule queued and cached locally when connectivity resumes.',
    };
  }

  if (access === 'ALLOWED') {
    return {
      status: 'ENFORCED',
      note: 'Permitted within overall daily screen-time budget.',
    };
  }

  if (device.device_mode === 'DEVICE_OWNER' && device.capabilities.package_suspension) {
    return {
      status: 'ENFORCED',
      note:
        access === 'BLOCKED' || access === 'ALWAYS_ASK'
          ? 'Managed mode: suspended via DevicePolicyManager.setPackagesSuspended.'
          : 'Managed mode: active time/schedule enforcement confirmed.',
    };
  }

  if (access === 'LIMITED' || access === 'SCHEDULE') {
    if (!device.capabilities.usage_access) {
      return {
        status: 'UNSUPPORTED',
        note: 'Usage Access permission is off; time limits cannot measure duration.',
      };
    }
    return {
      status: 'PARTIALLY_SUPPORTED',
      note: 'Standard mode: Usage Access tracks time; shows reminder overlay at limit.',
    };
  }

  // BLOCKED or ALWAYS_ASK in STANDARD mode
  if (!device.capabilities.overlay_permission) {
    return {
      status: 'UNSUPPORTED',
      note: 'Standard mode without overlay permission cannot present restriction screens.',
    };
  }
  return {
    status: 'PARTIALLY_SUPPORTED',
    note: 'Standard mode: guidance overlay only; hard package suspension requires Fully Managed mode.',
  };
}

function resolveDeviceSyncState(device: ManagedDevice, appRules: AppRule[]): PolicySyncState {
  if (device.sync_state === 'OFFLINE') return 'OFFLINE';

  const hasCorePerms =
    device.capabilities.usage_access &&
    device.capabilities.overlay_permission &&
    device.capabilities.vpn_filter;

  if (!hasCorePerms) {
    return 'PERMISSION_NEEDED';
  }

  if (device.device_mode === 'DEVICE_OWNER' && device.capabilities.package_suspension) {
    return 'MANAGED';
  }

  const hasRestrictedApps = appRules.some(
    (r) => r.access === 'BLOCKED' || r.access === 'ALWAYS_ASK' || r.access === 'SCHEDULE'
  );
  if (device.device_mode === 'STANDARD' && hasRestrictedApps) {
    return 'PARTIALLY_APPLIED';
  }

  return 'SYNCED';
}

class RoomDatabaseStore {
  private state: DatabaseState;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): DatabaseState {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          settings: { ...INITIAL_FAMILY_SETTINGS, ...parsed.settings },
          children:
            Array.isArray(parsed.children) && parsed.children.length > 0
              ? parsed.children
              : INITIAL_CHILDREN,
          devices:
            Array.isArray(parsed.devices) && parsed.devices.length > 0
              ? parsed.devices
              : INITIAL_DEVICES,
          videoProviders: Array.isArray(parsed.videoProviders)
            ? parsed.videoProviders
            : INITIAL_VIDEO_PROVIDERS,
          channels: Array.isArray(parsed.channels) ? parsed.channels : INITIAL_APPROVED_CHANNELS,
          videos: Array.isArray(parsed.videos) ? parsed.videos : INITIAL_CACHED_VIDEOS,
          websiteRules: Array.isArray(parsed.websiteRules)
            ? parsed.websiteRules
            : INITIAL_WEBSITE_RULES,
          keywords: Array.isArray(parsed.keywords) ? parsed.keywords : INITIAL_BLOCKED_KEYWORDS,
          appRules: Array.isArray(parsed.appRules) ? parsed.appRules : INITIAL_APP_RULES,
          requests: Array.isArray(parsed.requests) ? parsed.requests : INITIAL_APPROVAL_REQUESTS,
          logs: Array.isArray(parsed.logs) ? parsed.logs : INITIAL_ACTIVITY_LOGS,
          activeChildId: parsed.activeChildId || INITIAL_CHILDREN[0].id,
        };
      }
    } catch {
      // Fallback cleanly to initial seed data
    }
    return {
      settings: { ...INITIAL_FAMILY_SETTINGS },
      children: [...INITIAL_CHILDREN],
      devices: [...INITIAL_DEVICES],
      videoProviders: [...INITIAL_VIDEO_PROVIDERS],
      channels: [...INITIAL_APPROVED_CHANNELS],
      videos: [...INITIAL_CACHED_VIDEOS],
      websiteRules: [...INITIAL_WEBSITE_RULES],
      keywords: [...INITIAL_BLOCKED_KEYWORDS],
      appRules: [...INITIAL_APP_RULES],
      requests: [...INITIAL_APPROVAL_REQUESTS],
      logs: [...INITIAL_ACTIVITY_LOGS],
      activeChildId: INITIAL_CHILDREN[0].id,
    };
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota errors
    }
    this.notify();
  }

  private notify() {
    this.listeners.forEach((cb) => cb());
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // --- Selectors ---
  public getSnapshot(): DatabaseState {
    return {
      ...this.state,
      children: [...this.state.children],
      devices: [...this.state.devices],
      videoProviders: [...this.state.videoProviders],
      channels: [...this.state.channels],
      videos: [...this.state.videos],
      websiteRules: [...this.state.websiteRules],
      keywords: [...this.state.keywords],
      appRules: [...this.state.appRules],
      requests: [...this.state.requests],
      logs: [...this.state.logs].reverse(),
    };
  }

  public getActiveChild(): ChildProfile {
    return (
      this.state.children.find((c) => c.id === this.state.activeChildId) ||
      this.state.children[0]
    );
  }

  public setActiveChild(childId: string) {
    if (this.state.children.some((c) => c.id === childId)) {
      this.state.activeChildId = childId;
      this.persist();
    }
  }

  public getChildDevice(childId: string): ManagedDevice {
    return (
      this.state.devices.find((d) => d.child_id === childId) ||
      this.state.devices[0]
    );
  }

  public getSettings(): FamilySettings {
    return { ...this.state.settings };
  }

  public updateSettings(patch: Partial<FamilySettings>) {
    this.state.settings = { ...this.state.settings, ...patch };
    this.persist();
  }

  public verifyPin(pin: string): boolean {
    return this.state.settings.master_pin === pin;
  }

  // --- Video Providers (PRD §8) ---
  public toggleVideoProvider(providerId: string) {
    this.state.videoProviders = this.state.videoProviders.map((p) => {
      if (p.id !== providerId || p.status === 'UNSUPPORTED') return p;
      const nextEnabled = !p.enabled;
      return {
        ...p,
        enabled: nextEnabled,
        status: nextEnabled ? 'CONNECTED' : 'UNAVAILABLE',
      };
    });
    this.persist();
  }

  // --- Child Screen Time & Rest State ---
  public updateChild(childId: string, patch: Partial<ChildProfile>) {
    this.state.children = this.state.children.map((c) =>
      c.id === childId ? { ...c, ...patch } : c
    );
    this.markDevicePendingThenSync(childId, 'Updated schedule & time limits');
    this.persist();
  }

  public toggleChildRest(childId: string, reason = 'Time to take a mindful break') {
    const child = this.state.children.find((c) => c.id === childId);
    if (!child) return;
    const nextRest = !child.is_resting;
    child.is_resting = nextRest;
    child.rest_reason = nextRest ? reason : undefined;

    this.logActivity({
      child_id: childId,
      device_id: this.getChildDevice(childId).id,
      event_type: 'POLICY_SYNCED',
      title: nextRest
        ? `Rest mode enabled for ${child.name}`
        : `Rest mode lifted for ${child.name}`,
      detail_text: reason,
      severity: nextRest ? 'WARNING' : 'NORMAL',
    });
    this.persist();
  }

  public grantBonusMinutes(childId: string, minutes: number) {
    const child = this.state.children.find((c) => c.id === childId);
    if (!child) return;
    child.bonus_minutes_today += minutes;
    child.is_resting = false;
    child.rest_reason = undefined;
    this.logActivity({
      child_id: childId,
      device_id: this.getChildDevice(childId).id,
      event_type: 'POLICY_SYNCED',
      title: `Granted +${minutes} min to ${child.name}`,
      detail_text: 'Synced to device screen-time budget',
      severity: 'NORMAL',
    });
    this.persist();
  }

  public recordWatchMinute(childId: string, minutes = 1) {
    const child = this.state.children.find((c) => c.id === childId);
    if (!child) return;
    child.minutes_used_today += minutes;
    const totalAllowance = child.daily_limit_minutes + child.bonus_minutes_today;
    if (child.minutes_used_today >= totalAllowance) {
      child.is_resting = true;
      child.rest_reason = "Today's screen time is complete.";
    }
    this.persist();
  }

  // --- Devices, Enrollment Mode & Versioned Policy Sync (PRD §4, §9) ---
  public updateDevice(deviceId: string, patch: Partial<ManagedDevice>) {
    this.state.devices = this.state.devices.map((d) =>
      d.id === deviceId ? { ...d, ...patch } : d
    );
    this.persist();
  }

  public setDeviceSyncState(deviceId: string, syncState: PolicySyncState) {
    this.state.devices = this.state.devices.map((d) =>
      d.id === deviceId
        ? {
            ...d,
            sync_state: syncState,
            applied_policy_version:
              syncState === 'SYNCED' || syncState === 'MANAGED'
                ? d.desired_policy_version
                : d.applied_policy_version,
            last_synced_at:
              syncState === 'SYNCED' || syncState === 'MANAGED'
                ? new Date().toISOString()
                : d.last_synced_at,
          }
        : d
    );
    this.recomputeRulesForDevice(deviceId);
    this.persist();
  }

  public switchDeviceEnrollmentMode(deviceId: string, mode: DeviceMode) {
    const device = this.state.devices.find((d) => d.id === deviceId);
    if (!device) return;
    device.device_mode = mode;
    device.inventory_completeness = mode === 'DEVICE_OWNER' ? 'COMPLETE' : 'BEST_EFFORT';
    device.capabilities.device_admin = mode === 'DEVICE_OWNER';
    device.capabilities.package_suspension = mode === 'DEVICE_OWNER';
    device.capabilities.install_restriction = mode === 'DEVICE_OWNER';
    device.capabilities.unknown_sources_blocked = mode === 'DEVICE_OWNER';
    device.capabilities.always_on_vpn = mode === 'DEVICE_OWNER';
    device.capabilities.safe_search_vip_enforced = true;
    device.desired_policy_version += 1;
    device.applied_policy_version = device.desired_policy_version;
    device.sync_state = resolveDeviceSyncState(device, this.state.appRules);
    device.last_synced_at = new Date().toISOString();

    this.recomputeRulesForDevice(deviceId);

    this.logActivity({
      child_id: device.child_id,
      device_id: device.id,
      event_type: 'POLICY_SYNCED',
      title:
        mode === 'DEVICE_OWNER'
          ? `${device.device_name} enrolled as Fully Managed (Device Owner)`
          : `${device.device_name} switched to Standard mode`,
      detail_text: `Policy v${device.applied_policy_version} acknowledged`,
      severity: 'NORMAL',
    });
    this.persist();
  }

  public regeneratePairingCode(deviceId: string) {
    const code = `BRMB-${Math.floor(1000 + Math.random() * 9000)}`;
    const expires = new Date(Date.now() + 1000 * 60 * 15).toISOString();
    this.updateDevice(deviceId, { pairing_code: code, pairing_expires_at: expires });
    return code;
  }

  public syncDeviceNow(deviceId: string) {
    const device = this.state.devices.find((d) => d.id === deviceId);
    if (!device) return;
    if (device.sync_state === 'OFFLINE') {
      device.sync_state = 'PENDING_SYNC';
    }
    device.applied_policy_version = device.desired_policy_version;
    device.sync_state = resolveDeviceSyncState(device, this.state.appRules);
    device.last_synced_at = new Date().toISOString();
    this.recomputeRulesForDevice(deviceId);

    this.logActivity({
      child_id: device.child_id,
      device_id: device.id,
      event_type: 'POLICY_SYNCED',
      title: `Policy v${device.applied_policy_version} synced (${device.sync_state.replace('_', ' ')})`,
      detail_text: `${device.device_name} acknowledged policy rules`,
      severity: device.sync_state === 'PERMISSION_NEEDED' ? 'WARNING' : 'NORMAL',
    });
    this.persist();
  }

  public toggleDeviceCapability(
    deviceId: string,
    cap: keyof ManagedDevice['capabilities']
  ) {
    const device = this.state.devices.find((d) => d.id === deviceId);
    if (!device) return;
    device.capabilities[cap] = !device.capabilities[cap];
    device.desired_policy_version += 1;
    device.applied_policy_version = device.desired_policy_version;
    device.sync_state = resolveDeviceSyncState(device, this.state.appRules);
    device.last_synced_at = new Date().toISOString();
    this.recomputeRulesForDevice(deviceId);
    this.persist();
  }

  private recomputeRulesForDevice(deviceId: string) {
    const device = this.state.devices.find((d) => d.id === deviceId);
    if (!device) return;
    this.state.appRules = this.state.appRules.map((rule) => {
      const res = computeAppEnforcement(device, rule.access);
      return {
        ...rule,
        enforcement_status: res.status,
        enforcement_note: res.note,
      };
    });
  }

  private markDevicePendingThenSync(childId: string, actionLabel: string) {
    const dev = this.getChildDevice(childId);
    if (!dev) return;
    dev.desired_policy_version += 1;
    if (dev.sync_state !== 'OFFLINE') {
      dev.sync_state = 'PENDING_SYNC';
      setTimeout(() => {
        const target = this.state.devices.find((d) => d.id === dev.id);
        if (target && target.sync_state === 'PENDING_SYNC') {
          target.applied_policy_version = target.desired_policy_version;
          target.sync_state = resolveDeviceSyncState(target, this.state.appRules);
          target.last_synced_at = new Date().toISOString();
          this.recomputeRulesForDevice(target.id);
          this.persist();
        }
      }, 850);
    }
    this.logActivity({
      child_id: childId,
      device_id: dev.id,
      event_type: 'POLICY_SYNCED',
      title: `${actionLabel} (Policy v${dev.desired_policy_version})`,
      detail_text: dev.device_name,
      severity: 'NORMAL',
    });
  }

  // --- Channels & Videos ---
  public getApprovedChannels(): ApprovedChannel[] {
    return [...this.state.channels];
  }

  public addApprovedChannel(
    channel: Omit<ApprovedChannel, 'id' | 'created_at' | 'sync_state'>
  ): ApprovedChannel {
    const created: ApprovedChannel = {
      ...channel,
      id: `chan-${Date.now().toString(36)}`,
      sync_state: 'SYNCED',
      created_at: new Date().toISOString(),
    };
    this.state.channels.unshift(created);
    this.markDevicePendingThenSync(channel.child_id, `Approved creator: ${channel.title}`);
    this.persist();
    return created;
  }

  public toggleChannelPause(channelId: string) {
    this.state.channels = this.state.channels.map((c) =>
      c.id === channelId ? { ...c, is_paused: !c.is_paused } : c
    );
    this.persist();
  }

  public removeApprovedChannel(channelId: string) {
    const target = this.state.channels.find((c) => c.id === channelId);
    this.state.channels = this.state.channels.filter((c) => c.id !== channelId);
    this.state.videos = this.state.videos.filter((v) => v.approved_channel_id !== channelId);
    if (target) {
      this.markDevicePendingThenSync(target.child_id, `Removed creator: ${target.title}`);
    }
    this.persist();
  }

  public getAllVideos(): CachedVideo[] {
    return [...this.state.videos];
  }

  public getCachedVideos(channelId?: string): CachedVideo[] {
    const enabledSources = new Set(
      this.state.videoProviders.filter((p) => p.enabled).map((p) => p.name)
    );
    const activeChannels = new Set(
      this.state.channels.filter((c) => !c.is_paused).map((c) => c.id)
    );
    const blockedKeywords = this.state.keywords.map((k) => k.keyword.toLowerCase().trim());

    return this.state.videos
      .filter((v) => enabledSources.has(v.source))
      .filter((v) => !channelId || v.approved_channel_id === channelId)
      .filter((v) => activeChannels.has(v.approved_channel_id))
      .filter((v) => !v.is_blocked)
      .filter((v) => {
        const text = `${v.title} ${v.description}`.toLowerCase();
        return !blockedKeywords.some((bk) => bk && text.includes(bk));
      });
  }

  public toggleBlockVideo(id: string, reason = 'Paused by parent') {
    const video = this.state.videos.find((v) => v.id === id);
    if (!video) return;
    video.is_blocked = !video.is_blocked;
    video.blocked_reason = video.is_blocked ? reason : undefined;
    this.persist();
  }

  public toggleDownloadVideo(id: string): boolean {
    const video = this.state.videos.find((v) => v.id === id);
    if (!video) return false;
    video.is_downloaded = !video.is_downloaded;
    video.offline_size_mb =
      video.offline_size_mb || Math.max(12, Math.round(video.duration_minutes * 4));
    this.persist();
    return Boolean(video.is_downloaded);
  }

  public searchCachedVideos(query: string): {
    blocked: boolean;
    blockedKeyword?: string;
    results: CachedVideo[];
  } {
    const clean = query.toLowerCase().trim();
    if (!clean) {
      return { blocked: false, results: this.getCachedVideos() };
    }

    const hit = this.state.keywords.find((k) =>
      clean.includes(k.keyword.toLowerCase().trim())
    );
    if (hit) {
      return { blocked: true, blockedKeyword: hit.keyword, results: [] };
    }

    const adultTerms = ['porn', 'xxx', 'nsfw', 'nude', 'onlyfans', 'sex', 'erotic', 'adult video', '18+'];
    const adultHit = adultTerms.find((term) => clean.includes(term));
    if (adultHit) {
      return { blocked: true, blockedKeyword: adultHit, results: [] };
    }

    const terms = clean.split(/\s+/).filter(Boolean);
    let matches = this.getCachedVideos().filter((v) => {
      const hay = `${v.title} ${v.description} ${v.channel_title} ${v.category}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });

    if (matches.length === 0 && clean.length > 0) {
      const capitalized = query
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      const thumbMain =
        clean.includes('space') || clean.includes('star') || clean.includes('planet')
          ? THUMBNAIL_BY_CATEGORY.Space
          : clean.includes('animal') || clean.includes('lion') || clean.includes('ocean')
          ? THUMBNAIL_BY_CATEGORY.Animals
          : clean.includes('art') || clean.includes('draw') || clean.includes('origami')
          ? THUMBNAIL_BY_CATEGORY['Arts & Crafts']
          : clean.includes('church') || clean.includes('bible') || clean.includes('hymn') || clean.includes('sermon') || clean.includes('branham') || clean.includes('tabernacle')
          ? THUMBNAIL_BY_CATEGORY.Literature
          : THUMBNAIL_BY_CATEGORY.Making;

      const newVideo1: CachedVideo = {
        id: `dyn-${clean.replace(/[^a-z0-9]/g, '')}-1`,
        approved_channel_id: 'chan-01',
        youtube_video_id: 'hFZFjoX2cGg',
        channel_title: `${capitalized}`,
        title: `${capitalized}: Full Documentary & Explained Highlights`,
        description: `Watch curated coverage, walkthroughs, and visual lessons about ${capitalized} with Bramble SafeSearch and no algorithmic autoplay rabbit holes.`,
        thumbnail_url: thumbMain,
        duration_minutes: 14,
        published_at: new Date().toISOString(),
        category: 'Making',
        view_count: '1.8M',
        source: 'YouTube',
        video_url: STREAM_PRIMARY,
        likes_count: '112K',
        is_downloaded: false,
      };
      const newVideo2: CachedVideo = {
        id: `dyn-${clean.replace(/[^a-z0-9]/g, '')}-2`,
        approved_channel_id: 'chan-02',
        youtube_video_id: 'Rz804Z_rSTs',
        channel_title: 'Discovery & Learning',
        title: `${capitalized} Step-by-Step: Everything You Need to Know`,
        description: `Clear, family-friendly deep dive covering ${capitalized}, key history, and practical takeaways.`,
        thumbnail_url: THUMBNAIL_BY_CATEGORY.Science,
        duration_minutes: 10,
        published_at: new Date().toISOString(),
        category: 'Science',
        view_count: '840K',
        source: 'YouTube',
        video_url: STREAM_SECONDARY,
        likes_count: '64K',
        is_downloaded: true,
        offline_size_mb: 35,
      };
      const newVideo3: CachedVideo = {
        id: `dyn-${clean.replace(/[^a-z0-9]/g, '')}-3`,
        approved_channel_id: 'chan-03',
        youtube_video_id: 'xAUJYP8tnRE',
        channel_title: 'Studio Archive',
        title: `${capitalized} — Visual Overview & Study Notes`,
        description: `Saved offline-ready summary exploring ${capitalized}.`,
        thumbnail_url: THUMBNAIL_BY_CATEGORY.Space,
        duration_minutes: 8,
        published_at: new Date().toISOString(),
        category: 'Space',
        view_count: '410K',
        source: 'YouTube',
        video_url: STREAM_TERTIARY,
        likes_count: '31K',
        is_downloaded: false,
      };
      matches = [newVideo1, newVideo2, newVideo3];
    }

    return { blocked: false, results: matches };
  }

  // --- Website Rules & Keywords ---
  public getWebsiteRules(): WebsiteRule[] {
    return [...this.state.websiteRules];
  }

  public addWebsiteRule(
    domain: string,
    rule: 'ALLOW' | 'BLOCK',
    label?: string,
    category = 'Custom'
  ) {
    const cleanDomain = domain
      .toLowerCase()
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0];

    if (!cleanDomain) return;

    const existing = this.state.websiteRules.find((r) => r.domain === cleanDomain);
    if (existing) {
      existing.rule = rule;
      if (label) existing.label = label;
    } else {
      this.state.websiteRules.unshift({
        id: `web-${Date.now().toString(36)}`,
        domain: cleanDomain,
        label: label || cleanDomain,
        rule,
        category,
        created_at: new Date().toISOString(),
      });
    }
    this.markDevicePendingThenSync(
      this.state.activeChildId,
      `${rule === 'ALLOW' ? 'Allowed' : 'Blocked'} site: ${cleanDomain}`
    );
    this.persist();
  }

  public toggleWebsiteRuleType(id: string) {
    this.state.websiteRules = this.state.websiteRules.map((r) =>
      r.id === id ? { ...r, rule: r.rule === 'ALLOW' ? 'BLOCK' : 'ALLOW' } : r
    );
    this.persist();
  }

  public removeWebsiteRule(id: string) {
    this.state.websiteRules = this.state.websiteRules.filter((r) => r.id !== id);
    this.persist();
  }

  public getBlockedKeywords(): BlockedKeyword[] {
    return [...this.state.keywords];
  }

  public addBlockedKeyword(
    keyword: string,
    category: BlockedKeyword['category'] = 'Custom'
  ) {
    const clean = keyword.toLowerCase().trim();
    if (!clean || this.state.keywords.some((k) => k.keyword.toLowerCase() === clean)) {
      return;
    }
    this.state.keywords.unshift({
      id: `kw-${Date.now().toString(36)}`,
      keyword: clean,
      category,
      created_at: new Date().toISOString(),
    });
    this.persist();
  }

  public removeBlockedKeyword(id: string) {
    this.state.keywords = this.state.keywords.filter((k) => k.id !== id);
    this.persist();
  }

  // --- Installed App Inventory & Rules (PRD §5) ---
  public getAppRules(): AppRule[] {
    return [...this.state.appRules];
  }

  public updateAppRule(id: string, patch: Partial<AppRule>) {
    const device = this.getChildDevice(this.state.activeChildId);
    this.state.appRules = this.state.appRules.map((r) => {
      if (r.id !== id) return r;
      const merged = { ...r, ...patch, newly_observed: false };
      if (patch.access) {
        const res = computeAppEnforcement(device, patch.access);
        merged.enforcement_status = res.status;
        merged.enforcement_note = res.note;
      }
      return merged;
    });
    if (patch.access) {
      const target = this.state.appRules.find((r) => r.id === id);
      if (target) {
        this.markDevicePendingThenSync(
          this.state.activeChildId,
          `Updated ${target.app_label} -> ${patch.access}`
        );
      }
    }
    this.persist();
  }

  public simulateNewAppObserved(childId: string) {
    const dev = this.getChildDevice(childId);
    const sampleCatalog = [
      {
        pkg: 'com.chess.kids',
        label: 'ChessKid — Play & Learn',
        developer: 'Chess.com',
        version: '4.12.0',
        category: 'Games' as const,
      },
      {
        pkg: 'com.discord',
        label: 'Discord — Talk & Hang Out',
        developer: 'Discord Inc.',
        version: '254.15',
        category: 'Media' as const,
      },
      {
        pkg: 'com.procreate.pocket.demo',
        label: 'Sketchbook Drawing Studio',
        developer: 'Sketchbook Inc.',
        version: '6.0.8',
        category: 'Creative' as const,
      },
    ];
    const next =
      sampleCatalog.find((s) => !this.state.appRules.some((a) => a.package_name === s.pkg)) ||
      {
        pkg: `com.app.sample${Date.now().toString().slice(-3)}`,
        label: 'New Observed App',
        developer: 'Play Store Publisher',
        version: '1.0.2',
        category: 'Games' as const,
      };

    const enforcement = computeAppEnforcement(dev, 'ALWAYS_ASK');
    const newRule: AppRule = {
      id: `app-${Date.now().toString(36)}`,
      child_id: childId,
      package_name: next.pkg,
      app_label: next.label,
      developer: next.developer,
      version: next.version,
      app_type: 'Play Store',
      observed_at: new Date().toISOString(),
      newly_observed: true,
      category: next.category,
      access: 'ALWAYS_ASK',
      enforcement_status: enforcement.status,
      enforcement_note: enforcement.note,
      daily_limit_minutes: 0,
      minutes_used_today: 0,
    };
    this.state.appRules.unshift(newRule);

    this.logActivity({
      child_id: childId,
      device_id: dev.id,
      event_type: 'APP_OBSERVED',
      title: `New app observed: ${next.label} (${next.pkg})`,
      detail_text: `${dev.device_name} · Set to Always ask for parent review`,
      severity: 'WARNING',
    });
    this.persist();
    return newRule;
  }

  // --- Approval Requests (Live Shared Queue between Child & Parent) ---
  public submitRequest(
    input: Omit<ApprovalRequest, 'id' | 'status' | 'requested_at'>
  ): ApprovalRequest {
    const created: ApprovalRequest = {
      ...input,
      id: `req-${Date.now().toString(36)}`,
      status: 'PENDING',
      requested_at: new Date().toISOString(),
    };
    this.state.requests.unshift(created);
    this.logActivity({
      child_id: input.child_id,
      device_id: this.getChildDevice(input.child_id).id,
      event_type: 'REQUEST_SUBMITTED',
      title: `${input.child_name} requested: ${input.title}`,
      detail_text: input.child_note || 'Waiting for parent review',
      severity: 'NORMAL',
    });
    this.persist();
    return created;
  }

  public resolveRequest(
    requestId: string,
    decision: 'APPROVED' | 'DECLINED',
    parentReason?: string
  ) {
    const req = this.state.requests.find((r) => r.id === requestId);
    if (!req) return;
    req.status = decision;
    req.parent_reason =
      parentReason?.trim() ||
      (decision === 'APPROVED' ? 'Approved by parent.' : 'Not available right now.');
    req.resolved_at = new Date().toISOString();

    if (decision === 'APPROVED') {
      if (req.type === 'WEBSITE_URL') {
        this.addWebsiteRule(req.target_value, 'ALLOW', req.title, 'Parent Approved');
      } else if (req.type === 'VIDEO_CHANNEL') {
        const added = this.addApprovedChannel({
          child_id: req.child_id,
          youtube_channel_id: `uc_${Date.now().toString(36)}`,
          title: req.title.split('—')[0].trim(),
          handle: req.target_value.startsWith('@')
            ? req.target_value
            : `@${req.target_value.replace(/\s+/g, '')}`,
          subscriber_count: 'Curated',
          source: 'YouTube',
          category: 'Science',
        });
        this.state.videos.unshift({
          id: `vid-req-${Date.now().toString(36)}`,
          approved_channel_id: added.id,
          youtube_video_id: 'reqVideo01',
          channel_title: added.title,
          title: `${added.title} — Featured Family Episode`,
          description: `Approved from ${req.child_name}'s request queue.`,
          thumbnail_url: this.state.videos[0]?.thumbnail_url || '',
          duration_minutes: 12,
          published_at: new Date().toISOString(),
          category: 'Science',
          view_count: '1.8M',
          source: 'YouTube',
          video_url: STREAM_PRIMARY,
          likes_count: '94K',
          is_downloaded: false,
        });
      } else if (req.type === 'TIME_EXTENSION') {
        const mins = parseInt(req.target_value, 10) || 15;
        this.grantBonusMinutes(req.child_id, mins);
      } else if (req.type === 'APP_ACCESS') {
        const existingApp = this.state.appRules.find(
          (a) =>
            a.package_name === req.target_value ||
            a.app_label.toLowerCase() === req.title.toLowerCase()
        );
        if (existingApp) {
          this.updateAppRule(existingApp.id, {
            access: 'LIMITED',
            daily_limit_minutes: existingApp.daily_limit_minutes || 20,
          });
        }
      }
    }

    this.logActivity({
      child_id: req.child_id,
      device_id: this.getChildDevice(req.child_id).id,
      event_type: 'REQUEST_RESOLVED',
      title: `${decision === 'APPROVED' ? 'Approved' : 'Declined'}: ${req.title}`,
      detail_text: req.parent_reason,
      severity: 'NORMAL',
    });
    this.persist();
  }

  public logActivity(entry: Omit<ActivityLog, 'id' | 'logged_at'>) {
    const newLog: ActivityLog = {
      ...entry,
      id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      logged_at: new Date().toISOString(),
    };
    this.state.logs.push(newLog);
    if (this.state.logs.length > 80) {
      this.state.logs.shift();
    }
    this.persist();
  }

  public resetToDefaults() {
    this.state = {
      settings: { ...INITIAL_FAMILY_SETTINGS },
      children: [...INITIAL_CHILDREN],
      devices: [...INITIAL_DEVICES],
      videoProviders: [...INITIAL_VIDEO_PROVIDERS],
      channels: [...INITIAL_APPROVED_CHANNELS],
      videos: [...INITIAL_CACHED_VIDEOS],
      websiteRules: [...INITIAL_WEBSITE_RULES],
      keywords: [...INITIAL_BLOCKED_KEYWORDS],
      appRules: [...INITIAL_APP_RULES],
      requests: [...INITIAL_APPROVAL_REQUESTS],
      logs: [...INITIAL_ACTIVITY_LOGS],
      activeChildId: INITIAL_CHILDREN[0].id,
    };
    this.persist();
  }
}

export const roomDb = new RoomDatabaseStore();
