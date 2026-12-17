/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Unified Domain Models & Policy State Types (PRD v2.0 Baseline)
 */

export type DeviceMode = 'STANDARD' | 'DEVICE_OWNER';

export type PolicySyncState =
  | 'SYNCED'
  | 'PENDING_SYNC'
  | 'PARTIALLY_APPLIED'
  | 'PERMISSION_NEEDED'
  | 'OFFLINE'
  | 'UNSUPPORTED'
  | 'MANAGED';

export type RuleEnforcementStatus =
  | 'ENFORCED'
  | 'PENDING'
  | 'PARTIALLY_SUPPORTED'
  | 'UNSUPPORTED';

export type ExperienceMode = 'parent' | 'kid';

export type ParentSection =
  | 'home'
  | 'videos'
  | 'browser'
  | 'apps'
  | 'screentime'
  | 'devices'
  | 'settings';

export type KidSection = 'home' | 'videos' | 'browser' | 'apps' | 'requests' | 'rest';

export type MediaSource = 'YouTube' | 'Vimeo Curated' | 'Family Feed';

export type SearchProviderOption = 'DuckDuckGo Safe' | 'Google SafeSearch' | 'Kiddle';

export type ActivityEventType =
  | 'APP_USAGE'
  | 'APP_BLOCKED'
  | 'APP_OBSERVED'
  | 'DOWNLOAD_BLOCKED'
  | 'ADULT_BLOCKED'
  | 'SEARCH_ATTEMPT'
  | 'POLICY_SYNCED'
  | 'REQUEST_SUBMITTED'
  | 'REQUEST_RESOLVED'
  | 'KEYWORD_FILTER_TRIGGERED'
  | 'WEB_NAVIGATE';

export interface ChildProfile {
  id: string;
  name: string;
  age: number;
  avatar_initials: string;
  accent_tone: 'forest' | 'sage' | 'lime';
  daily_limit_minutes: number;
  minutes_used_today: number;
  bonus_minutes_today: number;
  bedtime_start: string; // HH:mm
  bedtime_end: string;   // HH:mm
  school_schedule_enabled: boolean;
  school_start: string;  // HH:mm
  school_end: string;    // HH:mm
  break_interval_minutes: number;
  warning_first_minutes: number; // default 10m
  warning_final_minutes: number; // default 2m
  is_resting: boolean;
  rest_reason?: string;
  weekly_usage_minutes: { day: string; minutes: number }[];
}

export interface DeviceCapabilities {
  usage_access: boolean;
  overlay_permission: boolean;
  vpn_filter: boolean;
  always_on_vpn: boolean;
  safe_search_vip_enforced: boolean;
  device_admin: boolean;
  package_suspension: boolean;
  install_restriction: boolean;
  unknown_sources_blocked: boolean;
}

export interface ManagedDevice {
  id: string;
  child_id: string;
  device_name: string;
  model_label: string;
  os_version: string;
  device_mode: DeviceMode;
  sync_state: PolicySyncState;
  pairing_code: string;
  pairing_expires_at: string;
  desired_policy_version: number;
  applied_policy_version: number;
  inventory_completeness: 'COMPLETE' | 'BEST_EFFORT';
  last_synced_at: string;
  battery_percent: number;
  capabilities: DeviceCapabilities;
  external_youtube_blocked: boolean;
  external_chrome_blocked: boolean;
}

export interface VideoProviderState {
  id: string;
  name: string;
  status: 'CONNECTED' | 'UNAVAILABLE' | 'UNSUPPORTED';
  enabled: boolean;
  attribution_label: string;
  constraint_note: string;
}

export interface FamilySettings {
  family_name: string;
  guardian_name: string;
  guardian_email: string;
  master_pin: string;
  safe_search_strict: boolean;
  search_provider: SearchProviderOption;
  pause_web_during_bedtime: boolean;
  notify_on_request: boolean;
  notify_on_new_app: boolean;
  notify_on_blocked_search: boolean;
  notify_daily_digest: boolean;
  share_watch_history_with_parent: boolean;
  share_search_history_with_parent: boolean;
  transparency_note: string;
}

export interface ApprovedChannel {
  id: string;
  child_id: string;
  youtube_channel_id: string;
  title: string;
  handle: string;
  subscriber_count: string;
  source: MediaSource;
  category: 'Science' | 'Space' | 'Animals' | 'Making' | 'Literature' | 'Music' | 'Arts & Crafts';
  sync_state: PolicySyncState;
  is_paused?: boolean;
  created_at: string;
}

export interface CachedVideo {
  id: string;
  approved_channel_id: string;
  youtube_video_id: string;
  channel_title: string;
  title: string;
  description: string;
  thumbnail_url: string;
  duration_minutes: number;
  published_at: string;
  category: string;
  view_count: string;
  source: MediaSource;
  is_short?: boolean;
  video_url?: string;
  likes_count: string;
  is_downloaded?: boolean;
  offline_size_mb?: number;
  is_blocked?: boolean;
  blocked_reason?: string;
  watched_progress_pct?: number;
}

export interface WebsiteRule {
  id: string;
  domain: string;
  label: string;
  rule: 'ALLOW' | 'BLOCK';
  category: string;
  schedule_note?: string;
  created_at: string;
}

export interface BlockedKeyword {
  id: string;
  keyword: string;
  category: 'Violence' | 'Clickbait' | 'Explicit' | 'Custom';
  created_at: string;
}

export interface AppRule {
  id: string;
  child_id: string;
  package_name: string;
  app_label: string;
  developer: string;
  version: string;
  app_type: 'Play Store' | 'System' | 'Pre-installed';
  observed_at: string;
  newly_observed?: boolean;
  category: 'Learning' | 'Creative' | 'Media' | 'Browser' | 'Games';
  access: 'ALLOWED' | 'LIMITED' | 'SCHEDULE' | 'ALWAYS_ASK' | 'BLOCKED';
  enforcement_status: RuleEnforcementStatus;
  enforcement_note?: string;
  is_external_unregulated?: boolean;
  daily_limit_minutes: number;
  minutes_used_today: number;
}

export type ApprovalRequestType =
  | 'VIDEO_CHANNEL'
  | 'WEBSITE_URL'
  | 'APP_ACCESS'
  | 'TIME_EXTENSION';

export type ApprovalRequestStatus = 'PENDING' | 'APPROVED' | 'DECLINED';

export interface ApprovalRequest {
  id: string;
  child_id: string;
  child_name: string;
  type: ApprovalRequestType;
  title: string;
  target_value: string;
  source_label?: string;
  child_note?: string;
  parent_reason?: string;
  status: ApprovalRequestStatus;
  requested_at: string;
  resolved_at?: string;
}

export interface SafeWebArticle {
  id: string;
  url: string;
  title: string;
  snippet: string;
  domain: string;
  category: string;
  content: string;
  verifiedSafe: boolean;
}

export interface ActivityLog {
  id: string;
  child_id: string;
  device_id: string;
  event_type: ActivityEventType;
  title: string;
  detail_text: string;
  logged_at: string;
  severity: 'NORMAL' | 'WARNING' | 'ALERT';
}
