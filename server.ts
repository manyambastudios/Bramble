/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Kids Full-Stack Express Server
 * - Live YouTube Search & Metadata API (/api/youtube/search)
 * - Live Safe Web Search & Article Reader API (/api/web/search, /api/web/article)
 * - Native Android Studio Project Export (.zip) (/api/android-project.zip)
 * - Mounts Vite middleware in development and serves dist/ in production on port 3000.
 */

import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { initializeApp as initializeAdminApp, getApps as getAdminApps, getApp as getAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  buildPairedApkBuffer,
  canBuildDynamicApk,
  deleteRelayDevice,
  findDeviceByPairCode,
  findDeviceByToken,
  recordDeviceHeartbeat,
  submitHabitClaim,
  toPublicDevicePolicy,
  upsertRelayDevice,
} from './apkBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const adminApp = getAdminApps().length
  ? getAdminApp()
  : initializeAdminApp({ projectId: firebaseConfig.projectId });

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
process.env.DISABLE_HMR = 'true';

const ADULT_GUARD_PATTERNS = [
  'porn',
  'xxx',
  'xvideos',
  'xnxx',
  'pornhub',
  'onlyfans',
  'hentai',
  'nsfw',
  'nude',
  'erotica',
  'redtube',
  'youporn',
  'brazzers',
  'chaturbate',
  'camgirl',
  'rule34',
  '18+',
];

function containsAdultSignal(input: string): string | null {
  const lower = input.toLowerCase();
  for (const term of ADULT_GUARD_PATTERNS) {
    const regex = new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      return term;
    }
  }
  return null;
}

function parseDurationMinutes(lengthText?: string): number {
  if (!lengthText) return 8;
  const parts = lengthText.split(':').map((n) => parseInt(n, 10));
  if (parts.some(Number.isNaN)) return 8;
  if (parts.length === 3) {
    return Math.max(1, parts[0] * 60 + parts[1]);
  }
  if (parts.length === 2) {
    return Math.max(1, parts[0] + (parts[1] >= 30 ? 1 : 0));
  }
  return 5;
}

function normalizeYtUrl(raw?: string | null): string {
  if (!raw) return '';
  if (raw.startsWith('//')) return `https:${raw}`;
  return raw;
}

interface YouTubeResultItem {
  id: string;
  youtube_video_id: string;
  title: string;
  channel_title: string;
  channel_id: string;
  channel_avatar_url?: string;
  description: string;
  thumbnail_url: string;
  duration_label: string;
  duration_minutes: number;
  view_count: string;
  published_text: string;
  is_short?: boolean;
  is_live?: boolean;
  source: 'YouTube';
}

interface ChannelSummary {
  name: string;
  handle: string;
  channel_id: string;
  avatar_url: string;
  subscribers: string;
  description: string;
}

interface PlaylistSummary {
  playlist_id: string;
  title: string;
  thumbnail_url: string;
  video_count_label: string;
}

interface ChannelProfileResponse {
  name: string;
  handle: string;
  channel_id: string;
  avatar_url: string;
  banner_url: string;
  subscribers: string;
  description: string;
  videos: YouTubeResultItem[];
  videos_continuation: string;
  shorts: YouTubeResultItem[];
  shorts_continuation: string;
  live_streams: YouTubeResultItem[];
  live_continuation: string;
  playlists: PlaylistSummary[];
  innertube_api_key: string;
  innertube_client_version: string;
}

const ytCache = new Map<
  string,
  { expires: number; items: YouTubeResultItem[]; shorts: YouTubeResultItem[]; channels: ChannelSummary[] }
>();

const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};

function extractYtInitialData(html: string): any | null {
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function extractInnerTubeContext(html: string): { apiKey: string; clientVersion: string } {
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] || '';
  const clientVersion =
    html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || '2.20260101.00.00';
  return { apiKey, clientVersion };
}

function extractShortsFromSections(sections: any[], fallbackChannel = 'YouTube Shorts'): YouTubeResultItem[] {
  const shorts: YouTubeResultItem[] = [];
  const seen = new Set<string>();

  const pushShort = (
    videoId: string,
    title: string,
    viewsRaw: string,
    thumbRaw: string,
    channelTitle = fallbackChannel
  ) => {
    if (!videoId || seen.has(videoId)) return;
    if (containsAdultSignal(`${title} ${channelTitle}`)) return;
    seen.add(videoId);
    const viewCount = viewsRaw ? viewsRaw.replace(/\s*views?$/i, '').trim() : '10K';
    shorts.push({
      id: `short-${videoId}`,
      youtube_video_id: videoId,
      title: title || 'YouTube Short',
      channel_title: channelTitle,
      channel_id: 'youtube-shorts',
      description: `${title || 'YouTube Short'} — Short video on YouTube.`,
      thumbnail_url: normalizeYtUrl(thumbRaw) || `https://i.ytimg.com/vi/${videoId}/oar2.jpg`,
      duration_label: 'Short',
      duration_minutes: 1,
      view_count: viewCount,
      published_text: 'Short',
      is_short: true,
      source: 'YouTube',
    });
  };

  const inspectEntry = (entry: any) => {
    if (!entry || typeof entry !== 'object') return;

    const shelfContents = entry?.gridShelfViewModel?.contents || [];
    for (const item of shelfContents) {
      const vm = item?.shortsLockupViewModel;
      if (!vm) continue;
      const videoId =
        vm?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ||
        vm?.entityId?.replace(/^shorts-shelf-item-/, '') ||
        '';
      const title = vm?.overlayMetadata?.primaryText?.content || '';
      const views = vm?.overlayMetadata?.secondaryText?.content || '';
      const thumb = vm?.thumbnailViewModel?.thumbnailViewModel?.image?.sources?.[0]?.url || '';
      pushShort(videoId, title, views, thumb);
    }

    const reelItems = entry?.reelShelfRenderer?.items || [];
    for (const r of reelItems) {
      const ri = r?.reelItemRenderer;
      if (!ri?.videoId) continue;
      const title = ri?.headline?.simpleText || '';
      const views = ri?.viewCountText?.simpleText || '';
      const thumb = ri?.thumbnail?.thumbnails?.[0]?.url || '';
      pushShort(ri.videoId, title, views, thumb);
    }

    if (entry?.shortsLockupViewModel) {
      const vm = entry.shortsLockupViewModel;
      const videoId = vm?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || '';
      const title = vm?.overlayMetadata?.primaryText?.content || '';
      const views = vm?.overlayMetadata?.secondaryText?.content || '';
      const thumb = vm?.thumbnailViewModel?.thumbnailViewModel?.image?.sources?.[0]?.url || '';
      pushShort(videoId, title, views, thumb);
    }
  };

  for (const sec of sections) {
    const list = sec?.itemSectionRenderer?.contents || [];
    for (const entry of list) {
      inspectEntry(entry);
    }
    inspectEntry(sec);
  }

  return shorts;
}

function parseLockupVideo(
  lvm: any,
  channelName: string,
  channelId: string,
  avatarUrl: string,
  isLiveTab = false
): YouTubeResultItem | null {
  const videoId = lvm?.contentId || '';
  if (!videoId || videoId.startsWith('PL')) return null;

  const title = lvm?.metadata?.lockupMetadataViewModel?.title?.content || 'YouTube Video';
  if (containsAdultSignal(`${title} ${channelName}`)) return null;

  const thumbSources = lvm?.contentImage?.thumbnailViewModel?.image?.sources || [];
  const thumb = normalizeYtUrl(
    thumbSources[thumbSources.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  );

  const overlays = lvm?.contentImage?.thumbnailViewModel?.overlays || [];
  let durationLabel = isLiveTab ? 'Stream' : 'Video';
  for (const ov of overlays) {
    const badgeText =
      ov?.thumbnailBottomOverlayViewModel?.badges?.[0]?.thumbnailBadgeViewModel?.text ||
      ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges?.[0]?.thumbnailBadgeViewModel?.text;
    if (badgeText) {
      durationLabel = String(badgeText);
      break;
    }
  }

  const rows = lvm?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows || [];
  const parts: string[] = [];
  for (const row of rows) {
    for (const p of row?.metadataParts || []) {
      const t = p?.text?.content;
      if (t) parts.push(String(t));
    }
  }

  const viewsRaw = parts.find((p) => /[\d.,]+[KMB]?/i.test(p) && !/ago$/i.test(p)) || '1K';
  const viewCount = viewsRaw.replace(/\s*views?$/i, '').trim();
  const publishedText = parts.find((p) => /ago|streamed|watching|live/i.test(p)) || (isLiveTab ? 'Stream' : 'Recent');
  const isLive = isLiveTab || /live|watching/i.test(durationLabel);

  return {
    id: `yt-${videoId}`,
    youtube_video_id: videoId,
    title,
    channel_title: channelName,
    channel_id: channelId,
    channel_avatar_url: avatarUrl || undefined,
    description: `${title} — ${channelName} on YouTube.`,
    thumbnail_url: thumb,
    duration_label: durationLabel,
    duration_minutes: parseDurationMinutes(durationLabel),
    view_count: viewCount,
    published_text: publishedText,
    is_live: isLive,
    source: 'YouTube',
  };
}

function parseRichGridItems(
  gridContents: any[],
  channelName: string,
  channelId: string,
  avatarUrl: string,
  kind: 'videos' | 'shorts' | 'live'
): { items: YouTubeResultItem[]; continuation: string } {
  const items: YouTubeResultItem[] = [];
  const seen = new Set<string>();
  let continuation = '';

  for (const entry of gridContents) {
    if (entry?.continuationItemRenderer) {
      continuation =
        entry.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token || '';
      continue;
    }

    const content = entry?.richItemRenderer?.content || entry;
    if (kind === 'shorts' || content?.shortsLockupViewModel) {
      const vm = content?.shortsLockupViewModel;
      if (!vm) continue;
      const videoId =
        vm?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ||
        vm?.entityId?.replace(/^shorts-shelf-item-/, '') ||
        '';
      if (!videoId || seen.has(videoId)) continue;
      const title = vm?.overlayMetadata?.primaryText?.content || 'YouTube Short';
      if (containsAdultSignal(`${title} ${channelName}`)) continue;
      const views = (vm?.overlayMetadata?.secondaryText?.content || '10K')
        .replace(/\s*views?$/i, '')
        .trim();
      const thumb = normalizeYtUrl(
        vm?.thumbnailViewModel?.thumbnailViewModel?.image?.sources?.[0]?.url || ''
      );
      seen.add(videoId);
      items.push({
        id: `short-${videoId}`,
        youtube_video_id: videoId,
        title,
        channel_title: channelName,
        channel_id: channelId,
        channel_avatar_url: avatarUrl || undefined,
        description: `${title} — ${channelName} Short on YouTube.`,
        thumbnail_url: thumb || `https://i.ytimg.com/vi/${videoId}/oar2.jpg`,
        duration_label: 'Short',
        duration_minutes: 1,
        view_count: views,
        published_text: 'Short',
        is_short: true,
        source: 'YouTube',
      });
      continue;
    }

    if (content?.lockupViewModel) {
      const item = parseLockupVideo(
        content.lockupViewModel,
        channelName,
        channelId,
        avatarUrl,
        kind === 'live'
      );
      if (item && !seen.has(item.youtube_video_id)) {
        seen.add(item.youtube_video_id);
        items.push(item);
      }
      continue;
    }

    const vr = content?.videoRenderer || content?.gridVideoRenderer;
    if (vr?.videoId && !seen.has(vr.videoId)) {
      const title = vr.title?.runs?.map((r: any) => r.text).join('') || vr.title?.simpleText || 'YouTube Video';
      if (containsAdultSignal(`${title} ${channelName}`)) continue;
      seen.add(vr.videoId);
      const durationLabel = vr.lengthText?.simpleText || (kind === 'live' ? 'Live' : 'Video');
      items.push({
        id: `yt-${vr.videoId}`,
        youtube_video_id: vr.videoId,
        title,
        channel_title: channelName,
        channel_id: channelId,
        channel_avatar_url: avatarUrl || undefined,
        description: `${title} — ${channelName} on YouTube.`,
        thumbnail_url: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
        duration_label: durationLabel,
        duration_minutes: parseDurationMinutes(durationLabel),
        view_count: (vr.shortViewCountText?.simpleText || vr.viewCountText?.simpleText || '1K').replace(/\s*views?$/i, ''),
        published_text: vr.publishedTimeText?.simpleText || 'Recent',
        is_live: kind === 'live',
        source: 'YouTube',
      });
    }
  }

  return { items, continuation };
}

function parseChannelPlaylists(data: any): PlaylistSummary[] {
  const playlists: PlaylistSummary[] = [];
  const seen = new Set<string>();
  const tabs = data?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const selected = tabs.find((t: any) => t.tabRenderer?.selected)?.tabRenderer;
  const sections = selected?.content?.sectionListRenderer?.contents || [];
  const richGrid = selected?.content?.richGridRenderer?.contents || [];

  const inspectPlaylistItem = (entry: any) => {
    const content = entry?.richItemRenderer?.content || entry;
    const lvm = content?.lockupViewModel;
    if (lvm?.contentId) {
      const pid = String(lvm.contentId);
      if (seen.has(pid)) return;
      const title = lvm?.metadata?.lockupMetadataViewModel?.title?.content || 'Playlist';
      if (containsAdultSignal(title)) return;
      const thumbSources =
        lvm?.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel?.image?.sources || [];
      const thumb = normalizeYtUrl(thumbSources[thumbSources.length - 1]?.url || '');
      const overlays =
        lvm?.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel?.overlays || [];
      let countLabel = 'Playlist';
      for (const ov of overlays) {
        const t = ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges?.[0]?.thumbnailBadgeViewModel?.text;
        if (t) {
          countLabel = String(t);
          break;
        }
      }
      seen.add(pid);
      playlists.push({
        playlist_id: pid,
        title,
        thumbnail_url: thumb,
        video_count_label: countLabel,
      });
      return;
    }

    const gp = content?.gridPlaylistRenderer;
    if (gp?.playlistId && !seen.has(gp.playlistId)) {
      const title = gp.title?.runs?.map((r: any) => r.text).join('') || 'Playlist';
      if (containsAdultSignal(title)) return;
      const thumbs = gp.thumbnail?.thumbnails || [];
      const countText = gp.videoCountText?.runs?.map((r: any) => r.text).join('') || 'Playlist';
      seen.add(gp.playlistId);
      playlists.push({
        playlist_id: gp.playlistId,
        title,
        thumbnail_url: normalizeYtUrl(thumbs[thumbs.length - 1]?.url || ''),
        video_count_label: countText,
      });
    }
  };

  for (const sec of sections) {
    const list = sec?.itemSectionRenderer?.contents || [];
    for (const block of list) {
      for (const item of block?.gridRenderer?.items || []) {
        inspectPlaylistItem(item);
      }
      inspectPlaylistItem(block);
    }
  }
  for (const entry of richGrid) {
    inspectPlaylistItem(entry);
  }

  return playlists;
}

async function fetchYouTubeHtmlPage(url: string): Promise<{ data: any | null; html: string }> {
  const resp = await fetch(url, { headers: YT_HEADERS });
  if (!resp.ok) {
    throw new Error(`YouTube returned HTTP ${resp.status}`);
  }
  const html = await resp.text();
  return { data: extractYtInitialData(html), html };
}

async function fetchYouTubePage(url: string): Promise<any | null> {
  const { data } = await fetchYouTubeHtmlPage(url);
  return data;
}

async function fetchLiveYouTubeSearchBundle(
  query: string,
  includeAllTypes = false
): Promise<{
  items: YouTubeResultItem[];
  shorts: YouTubeResultItem[];
  channels: ChannelSummary[];
  sections: any[];
}> {
  const cacheKey = `${includeAllTypes ? 'all:' : 'vid:'}${query.trim().toLowerCase()}`;
  const cached = ytCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return { items: cached.items, shorts: cached.shorts, channels: cached.channels, sections: [] };
  }

  const sp = includeAllTypes ? '' : '&sp=EgIQAQ%3D%3D';
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}${sp}`;
  const data = await fetchYouTubePage(url);
  if (!data) {
    return { items: [], shorts: [], channels: [], sections: [] };
  }

  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

  const items: YouTubeResultItem[] = [];
  const channels: ChannelSummary[] = [];
  const seenChannels = new Set<string>();

  for (const sec of sections) {
    const list = sec?.itemSectionRenderer?.contents || [];
    for (const entry of list) {
      if (entry?.channelRenderer) {
        const cr = entry.channelRenderer;
        const name = cr?.title?.simpleText || '';
        const cid = cr?.channelId || cr?.navigationEndpoint?.browseEndpoint?.browseId || '';
        if (name && !seenChannels.has(cid || name.toLowerCase()) && !containsAdultSignal(name)) {
          seenChannels.add(cid || name.toLowerCase());
          const thumbs = cr?.thumbnail?.thumbnails || [];
          const avatarUrl = normalizeYtUrl(thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '');
          const canon = cr?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl || '';
          const handle = canon.startsWith('/@') ? canon.slice(1) : '';
          const subText = cr?.subscriberCountText?.simpleText || cr?.videoCountText?.simpleText || 'YouTube Channel';
          const desc = Array.isArray(cr?.descriptionSnippet?.runs)
            ? cr.descriptionSnippet.runs.map((r: any) => r.text).join('')
            : '';
          channels.push({
            name,
            handle,
            channel_id: cid,
            avatar_url: avatarUrl,
            subscribers: subText,
            description: desc,
          });
        }
      }

      const v = entry?.videoRenderer;
      if (!v || !v.videoId) continue;

      const title = v.title?.runs?.map((r: any) => r.text).join('') || 'YouTube Video';
      const channelTitle = v.ownerText?.runs?.[0]?.text || 'YouTube Creator';
      const channelId =
        v.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || 'youtube-creator';
      const channelThumbs =
        v.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail?.thumbnails || [];
      const channelAvatarUrl = normalizeYtUrl(
        channelThumbs[channelThumbs.length - 1]?.url || channelThumbs[0]?.url || ''
      );
      const durationLabel = v.lengthText?.simpleText || 'Live';
      const viewCount = (v.shortViewCountText?.simpleText || '1K views').replace(/\s*views?$/i, '');
      const publishedText = v.publishedTimeText?.simpleText || 'Recent';
      const snippet =
        v.detailedMetadataSnippets?.[0]?.snippetText?.runs?.map((r: any) => r.text).join('') ||
        `${title} — uploaded by ${channelTitle} on YouTube.`;

      if (containsAdultSignal(`${title} ${channelTitle} ${snippet}`)) {
        continue;
      }

      const isShort =
        durationLabel !== 'Live' &&
        durationLabel.startsWith('0:') &&
        parseInt(durationLabel.split(':')[1] || '60', 10) <= 59;

      items.push({
        id: `yt-${v.videoId}`,
        youtube_video_id: v.videoId,
        title,
        channel_title: channelTitle,
        channel_id: channelId,
        channel_avatar_url: channelAvatarUrl || undefined,
        description: snippet,
        thumbnail_url: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        duration_label: durationLabel,
        duration_minutes: parseDurationMinutes(v.lengthText?.simpleText),
        view_count: viewCount,
        published_text: publishedText,
        is_short: isShort,
        source: 'YouTube',
      });

      if (items.length >= 18) break;
    }
    if (items.length >= 18) break;
  }

  const shorts = extractShortsFromSections(sections);

  ytCache.set(cacheKey, {
    expires: Date.now() + 1000 * 60 * 10,
    items,
    shorts,
    channels,
  });

  return { items, shorts, channels, sections };
}

async function fetchLiveYouTubeSearch(query: string): Promise<YouTubeResultItem[]> {
  const { items } = await fetchLiveYouTubeSearchBundle(query, false);
  return items;
}

async function fetchFullYouTubeChannel(params: {
  name: string;
  handle?: string;
  channelId?: string;
}): Promise<ChannelProfileResponse> {
  const cleanName = params.name.trim();
  let resolvedHandle = (params.handle || '').trim();
  let resolvedChannelId = (params.channelId || '').trim();
  let resolvedName = cleanName;
  let avatarUrl = '';
  let bannerUrl = '';
  let subscribers = 'YouTube Channel';
  let description = `Videos, Shorts, Live streams, and Playlists from ${cleanName} on YouTube.`;

  // Step 1: If neither explicit @handle nor UC... channelId provided, resolve canonical URL via YouTube channel search
  if (!resolvedHandle && !resolvedChannelId.startsWith('UC')) {
    if (cleanName.startsWith('@')) {
      resolvedHandle = cleanName;
    } else {
      const channelSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
        cleanName
      )}&sp=EgIQAg%3D%3D`;
      const searchData = await fetchYouTubePage(channelSearchUrl).catch(() => null);
      const sections =
        searchData?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
      for (const sec of sections) {
        const list = sec?.itemSectionRenderer?.contents || [];
        for (const entry of list) {
          const cr = entry?.channelRenderer;
          if (!cr) continue;
          resolvedName = cr?.title?.simpleText || cleanName;
          resolvedChannelId =
            cr?.channelId || cr?.navigationEndpoint?.browseEndpoint?.browseId || '';
          const canon = cr?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl || '';
          if (canon.startsWith('/@')) resolvedHandle = canon.slice(1);
          const thumbs = cr?.thumbnail?.thumbnails || [];
          avatarUrl = normalizeYtUrl(thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '');
          subscribers =
            cr?.subscriberCountText?.simpleText || cr?.videoCountText?.simpleText || subscribers;
          const descRuns = cr?.descriptionSnippet?.runs;
          if (Array.isArray(descRuns) && descRuns.length > 0) {
            description = descRuns.map((r: any) => r.text).join('');
          }
          break;
        }
        if (resolvedHandle || resolvedChannelId) break;
      }
    }
  }

  // Step 2: Determine base channel path on youtube.com
  const basePath = resolvedHandle
    ? `https://www.youtube.com/${resolvedHandle.startsWith('@') ? resolvedHandle : `@${resolvedHandle}`}`
    : resolvedChannelId.startsWith('UC')
    ? `https://www.youtube.com/channel/${resolvedChannelId}`
    : '';

  if (!basePath) {
    // Fallback gracefully to search bundle if no official channel page matched
    const [bundle, shortBundle] = await Promise.all([
      fetchLiveYouTubeSearchBundle(cleanName, true).catch(() => ({
        items: [],
        shorts: [],
        channels: [],
        sections: [],
      })),
      fetchLiveYouTubeSearchBundle(`${cleanName} shorts`, true).catch(() => ({
        items: [],
        shorts: [],
        channels: [],
        sections: [],
      })),
    ]);
    return {
      name: resolvedName,
      handle: resolvedHandle,
      channel_id: resolvedChannelId,
      avatar_url: avatarUrl || bundle.items[0]?.channel_avatar_url || '',
      banner_url: '',
      subscribers,
      description,
      videos: bundle.items,
      videos_continuation: '',
      shorts: shortBundle.shorts,
      shorts_continuation: '',
      live_streams: [],
      live_continuation: '',
      playlists: [],
      innertube_api_key: '',
      innertube_client_version: '',
    };
  }

  // Step 3: Fetch all 4 channel tabs in parallel just like opening a real YouTube channel!
  const [videosPage, shortsPage, livePage, playlistsPage] = await Promise.all([
    fetchYouTubeHtmlPage(`${basePath}/videos`).catch(() => ({ data: null, html: '' })),
    fetchYouTubeHtmlPage(`${basePath}/shorts`).catch(() => ({ data: null, html: '' })),
    fetchYouTubeHtmlPage(`${basePath}/streams`).catch(() => ({ data: null, html: '' })),
    fetchYouTubeHtmlPage(`${basePath}/playlists`).catch(() => ({ data: null, html: '' })),
  ]);

  const refData = videosPage.data || shortsPage.data || livePage.data || playlistsPage.data;
  const { apiKey, clientVersion } = extractInnerTubeContext(
    videosPage.html || shortsPage.html || livePage.html || ''
  );

  // Parse channel header metadata, banner, and avatar
  const ph = refData?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel;
  const pageTitle = refData?.header?.pageHeaderRenderer?.pageTitle;
  if (pageTitle) resolvedName = String(pageTitle);

  const metaChan = refData?.metadata?.channelMetadataRenderer;
  if (metaChan?.title) resolvedName = metaChan.title;
  if (metaChan?.description) description = metaChan.description;
  if (metaChan?.externalId) resolvedChannelId = metaChan.externalId;

  const metaAvatar = metaChan?.avatar?.thumbnails?.slice(-1)[0]?.url;
  const headerAvatar =
    ph?.image?.decoratedAvatarViewModel?.avatar?.avatarViewModel?.image?.sources?.slice(-1)[0]?.url;
  if (headerAvatar || metaAvatar) {
    avatarUrl = normalizeYtUrl(headerAvatar || metaAvatar);
  }

  const headerBanner = ph?.banner?.imageBannerViewModel?.image?.sources?.slice(-1)[0]?.url;
  if (headerBanner) {
    bannerUrl = normalizeYtUrl(headerBanner);
  }

  const metaRows = ph?.metadata?.contentMetadataViewModel?.metadataRows || [];
  const subParts: string[] = [];
  for (const r of metaRows) {
    for (const p of r?.metadataParts || []) {
      if (p?.text?.content?.startsWith('@')) resolvedHandle = p.text.content;
      else if (p?.accessibilityLabel) subParts.push(p.accessibilityLabel);
    }
  }
  if (subParts.length > 0) {
    subscribers = subParts[0];
  }

  const extractTabGrid = (pageData: any) => {
    const tabs = pageData?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
    const sel = tabs.find((t: any) => t.tabRenderer?.selected)?.tabRenderer;
    return sel?.content?.richGridRenderer?.contents || [];
  };

  const videosParsed = parseRichGridItems(
    extractTabGrid(videosPage.data),
    resolvedName,
    resolvedChannelId,
    avatarUrl,
    'videos'
  );
  const shortsParsed = parseRichGridItems(
    extractTabGrid(shortsPage.data),
    resolvedName,
    resolvedChannelId,
    avatarUrl,
    'shorts'
  );
  const liveParsed = parseRichGridItems(
    extractTabGrid(livePage.data),
    resolvedName,
    resolvedChannelId,
    avatarUrl,
    'live'
  );
  const playlists = playlistsPage.data ? parseChannelPlaylists(playlistsPage.data) : [];

  return {
    name: resolvedName,
    handle: resolvedHandle,
    channel_id: resolvedChannelId,
    avatar_url: avatarUrl,
    banner_url: bannerUrl,
    subscribers,
    description,
    videos: videosParsed.items,
    videos_continuation: videosParsed.continuation,
    shorts: shortsParsed.items,
    shorts_continuation: shortsParsed.continuation,
    live_streams: liveParsed.items,
    live_continuation: liveParsed.continuation,
    playlists,
    innertube_api_key: apiKey,
    innertube_client_version: clientVersion,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'bramble-kids-server', time: new Date().toISOString() });
  });

  // Live YouTube Home/Category feed endpoint (100% real YouTube videos + Shorts + channel avatars)
  const FEED_QUERIES: Record<string, string[]> = {
    All: [
      'Mark Rober science engineering',
      'MrBeast challenge',
      'Kurzgesagt universe',
      'Seed of Life Tabernacle',
      'SciShow Kids',
      'UEFA Champions League highlights',
    ],
    'Science & Tech': ['Mark Rober engineering', 'Veritasium science', 'SciShow Kids'],
    'Sports & Soccer': ['UEFA Champions League highlights', 'Premier League top goals', 'amazing soccer skills'],
    Space: ['Kurzgesagt space stars', 'NASA rocket launch', 'James Webb telescope discoveries'],
    Coding: ['how computers work animation', 'python coding project tutorial', 'robotics engineering showcase'],
    Gaming: ['Minecraft architectural build timelapse', 'Nintendo family games', 'Rocket League highlights'],
    'Music & Hymns': ['Seed of Life Tabernacle acoustic hymns', 'calm acoustic guitar instrumental', 'family choir worship'],
    Wildlife: ['Nat Geo Kids cheetah', 'BBC Earth wildlife ocean', 'planet earth animal documentary'],
    'Faith & Study': ['Seed of Life Tabernacle', 'William Marrion Branham biography', 'bible stories documentary'],
  };

  const SHORTS_QUERIES: Record<string, string[]> = {
    All: [
      'Mark Rober shorts',
      'science experiment shorts',
      'amazing soccer skills shorts',
      'NASA space shorts',
      'Seed of Life Tabernacle shorts',
      'MrBeast shorts',
    ],
    'Science & Tech': ['Mark Rober shorts', 'science experiment shorts'],
    'Sports & Soccer': ['amazing soccer skills shorts', 'UEFA Champions League shorts'],
    Space: ['NASA space shorts', 'Kurzgesagt shorts'],
    Coding: ['coding robot shorts', 'tech engineering shorts'],
    Gaming: ['Minecraft build shorts', 'Rocket League goals shorts'],
    'Music & Hymns': ['acoustic hymn shorts', 'Seed of Life Tabernacle shorts'],
    Wildlife: ['wildlife animals shorts', 'Nat Geo animals shorts'],
    'Faith & Study': ['Seed of Life Tabernacle shorts', 'bible history shorts'],
  };

  app.get('/api/youtube/feed', async (req, res) => {
    const category = String(req.query.category || 'All').trim();
    const offset = parseInt(String(req.query.offset || '0'), 10) || 0;
    const baseQueries = FEED_QUERIES[category] || [category];
    const queries = offset > 0
      ? baseQueries.map((q) => `${q} documentary highlights episode ${offset / 10 + 2}`)
      : baseQueries;
    try {
      const [vidBatches, shortBundle] = await Promise.all([
        Promise.all(queries.map((q) => fetchLiveYouTubeSearch(q).catch(() => []))),
        fetchLiveYouTubeSearchBundle((SHORTS_QUERIES[category] || [`${category} shorts`])[0], true).catch(() => ({
          items: [],
          shorts: [],
          channels: [],
          sections: [],
        })),
      ]);
      const seen = new Set<string>();
      const merged: YouTubeResultItem[] = [];
      const maxLen = Math.max(...vidBatches.map((b) => b.length), 0);
      for (let i = 0; i < maxLen; i++) {
        for (const batch of vidBatches) {
          const item = batch[i];
          if (item && !seen.has(item.youtube_video_id)) {
            seen.add(item.youtube_video_id);
            merged.push(item);
          }
          if (merged.length >= 30) break;
        }
        if (merged.length >= 30) break;
      }
      res.json({ category, results: merged, shorts: shortBundle.shorts.slice(0, 12) });
    } catch (err: any) {
      res.status(502).json({
        category,
        error: err?.message || 'Unable to load YouTube feed right now.',
        results: [],
        shorts: [],
      });
    }
  });

  // Live YouTube Shorts endpoint
  app.get('/api/youtube/shorts', async (req, res) => {
    const category = String(req.query.category || 'All').trim();
    const offset = parseInt(String(req.query.offset || '0'), 10) || 0;
    const baseQueries = SHORTS_QUERIES[category] || [`${category} shorts`];
    const queries = offset > 0
      ? baseQueries.map((q) => `${q} trending part ${Math.floor(offset / 10) + 2}`)
      : baseQueries;
    try {
      const bundles = await Promise.all(
        queries.map((q) =>
          fetchLiveYouTubeSearchBundle(q, true).catch(() => ({
            items: [],
            shorts: [],
            channels: [],
            sections: [],
          }))
        )
      );
      const seen = new Set<string>();
      const shorts: YouTubeResultItem[] = [];
      for (const b of bundles) {
        for (const s of b.shorts) {
          if (s.youtube_video_id && !seen.has(s.youtube_video_id)) {
            seen.add(s.youtube_video_id);
            shorts.push(s);
          }
          if (shorts.length >= 24) break;
        }
        if (shorts.length >= 24) break;
      }
      if (shorts.length < 8) {
        for (const b of bundles) {
          for (const v of b.items) {
            if (v.youtube_video_id && !seen.has(v.youtube_video_id) && v.duration_minutes <= 1) {
              seen.add(v.youtube_video_id);
              shorts.push({ ...v, is_short: true });
            }
            if (shorts.length >= 16) break;
          }
        }
      }
      res.json({ category, shorts });
    } catch (err: any) {
      res.status(502).json({
        category,
        error: err?.message || 'Unable to load YouTube Shorts right now.',
        shorts: [],
      });
    }
  });

  // Live Full YouTube Channel endpoint (fresh load on open; no heavy retained cache on server)
  app.get('/api/youtube/channel', async (req, res) => {
    const name = String(req.query.name || '').trim();
    const handle = String(req.query.handle || '').trim();
    const channelId = String(req.query.channelId || '').trim();
    const lite = String(req.query.lite || '') === '1';

    if (!name && !handle && !channelId) {
      res.status(400).json({ error: 'Missing channel identifier' });
      return;
    }
    if (containsAdultSignal(`${name} ${handle}`)) {
      res.json({
        name,
        handle: '',
        channel_id: '',
        avatar_url: '',
        banner_url: '',
        subscribers: '',
        description: '',
        videos: [],
        videos_continuation: '',
        shorts: [],
        shorts_continuation: '',
        live_streams: [],
        live_continuation: '',
        playlists: [],
        innertube_api_key: '',
        innertube_client_version: '',
      });
      return;
    }
    try {
      if (lite) {
        const searchData = await fetchYouTubePage(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(name || handle)}&sp=EgIQAg%3D%3D`
        ).catch(() => null);
        const sections =
          searchData?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
            ?.contents || [];
        let avatarUrl = '';
        let resolvedName = name;
        let resolvedHandle = handle;
        let resolvedCid = channelId;
        let subs = '';
        for (const sec of sections) {
          for (const entry of sec?.itemSectionRenderer?.contents || []) {
            const cr = entry?.channelRenderer;
            if (!cr) continue;
            const thumbs = cr?.thumbnail?.thumbnails || [];
            avatarUrl = normalizeYtUrl(thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '');
            resolvedName = cr?.title?.simpleText || name;
            resolvedCid = cr?.channelId || cr?.navigationEndpoint?.browseEndpoint?.browseId || '';
            const canon = cr?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl || '';
            if (canon.startsWith('/@')) resolvedHandle = canon.slice(1);
            subs = cr?.subscriberCountText?.simpleText || '';
            break;
          }
          if (avatarUrl) break;
        }
        res.json({
          name: resolvedName,
          handle: resolvedHandle,
          channel_id: resolvedCid,
          avatar_url: avatarUrl,
          subscribers: subs,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      const channel = await fetchFullYouTubeChannel({
        name: name || handle || channelId,
        handle: handle || undefined,
        channelId: channelId || undefined,
      });
      res.json(channel);
    } catch (err: any) {
      res.status(502).json({
        name,
        handle,
        channel_id: channelId,
        avatar_url: '',
        banner_url: '',
        subscribers: '',
        description: '',
        videos: [],
        videos_continuation: '',
        shorts: [],
        shorts_continuation: '',
        live_streams: [],
        live_continuation: '',
        playlists: [],
        innertube_api_key: '',
        innertube_client_version: '',
        error: err?.message || 'Unable to load channel right now.',
      });
    }
  });

  // Load additional pages ("all videos / shorts / streams") via YouTube InnerTube continuation
  app.post('/api/youtube/channel/more', async (req, res) => {
    const { token, apiKey, clientVersion, channelName, channelId, avatarUrl, kind } = req.body || {};
    if (!token || !apiKey) {
      res.status(400).json({ error: 'Missing continuation token or apiKey', items: [], continuation: '' });
      return;
    }
    try {
      const resp = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...YT_HEADERS },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB',
              clientVersion: String(clientVersion || '2.20260101.00.00'),
            },
          },
          continuation: String(token),
        }),
      });
      if (!resp.ok) {
        throw new Error(`YouTube continuation HTTP ${resp.status}`);
      }
      const json: any = await resp.json();
      const actions = json?.onResponseReceivedActions || [];
      const contItems = actions[0]?.appendContinuationItemsAction?.continuationItems || [];
      const parsed = parseRichGridItems(
        contItems,
        String(channelName || 'YouTube Channel'),
        String(channelId || ''),
        String(avatarUrl || ''),
        kind === 'shorts' ? 'shorts' : kind === 'live' ? 'live' : 'videos'
      );
      res.json(parsed);
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Could not load more videos', items: [], continuation: '' });
    }
  });

  // Load all videos inside any YouTube channel playlist
  app.get('/api/youtube/playlist', async (req, res) => {
    const listId = String(req.query.list || '').trim();
    if (!listId) {
      res.status(400).json({ error: 'Missing playlist id', videos: [] });
      return;
    }
    try {
      res.setHeader('Cache-Control', 'no-store');
      const data = await fetchYouTubePage(`https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}`);
      const contents =
        data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer
          ?.contents?.[0]?.itemSectionRenderer?.contents || [];

      const videos: YouTubeResultItem[] = [];
      const seen = new Set<string>();
      for (const entry of contents) {
        if (entry?.lockupViewModel) {
          const v = parseLockupVideo(entry.lockupViewModel, 'YouTube Playlist', '', '', false);
          if (v && !seen.has(v.youtube_video_id)) {
            seen.add(v.youtube_video_id);
            videos.push(v);
          }
          continue;
        }
        const listItems = entry?.playlistVideoListRenderer?.contents || [];
        for (const item of listItems) {
          const pv = item?.playlistVideoRenderer;
          if (!pv?.videoId || seen.has(pv.videoId)) continue;
          const title = pv.title?.runs?.map((r: any) => r.text).join('') || 'Playlist Video';
          const channelTitle = pv.shortBylineText?.runs?.[0]?.text || 'YouTube Creator';
          if (containsAdultSignal(`${title} ${channelTitle}`)) continue;
          seen.add(pv.videoId);
          const durationLabel = pv.lengthText?.simpleText || 'Video';
          videos.push({
            id: `pl-${pv.videoId}`,
            youtube_video_id: pv.videoId,
            title,
            channel_title: channelTitle,
            channel_id: pv.shortBylineText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || '',
            description: `${title} — ${channelTitle}`,
            thumbnail_url: `https://i.ytimg.com/vi/${pv.videoId}/hqdefault.jpg`,
            duration_label: durationLabel,
            duration_minutes: parseDurationMinutes(durationLabel),
            view_count: '',
            published_text: 'Playlist video',
            source: 'YouTube',
          });
        }
      }
      const playlistTitle = data?.metadata?.playlistMetadataRenderer?.title || 'Playlist';
      res.json({ list: listId, title: playlistTitle, videos });
    } catch (err: any) {
      res.status(502).json({ list: listId, videos: [], error: err?.message || 'Unable to load playlist' });
    }
  });

  // Live YouTube search endpoint (returns matched channels + videos + Shorts)
  app.get('/api/youtube/search', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ blocked: false, channels: [], results: [], shorts: [] });
      return;
    }

    const adultHit = containsAdultSignal(q);
    if (adultHit) {
      res.json({
        blocked: true,
        reason: `SafeSearch blocked "${adultHit}" before contacting YouTube.`,
        channels: [],
        results: [],
        shorts: [],
      });
      return;
    }

    try {
      const bundle = await fetchLiveYouTubeSearchBundle(q, true);
      res.json({
        blocked: false,
        query: q,
        channels: bundle.channels,
        results: bundle.items,
        shorts: bundle.shorts,
      });
    } catch (err: any) {
      res.status(502).json({
        blocked: false,
        error: err?.message || 'Unable to reach YouTube search right now.',
        channels: [],
        results: [],
        shorts: [],
      });
    }
  });

  // Live Safe Web Search (Wikipedia + DuckDuckGo Instant Answer)
  app.get('/api/web/search', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ results: [] });
      return;
    }

    const adultHit = containsAdultSignal(q);
    if (adultHit) {
      res.json({
        blocked: true,
        reason: `Adult content guard intercepted "${adultHit}".`,
        results: [],
      });
      return;
    }

    try {
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q
      )}&srlimit=6&utf8=&format=json&origin=*`;
      const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
        q
      )}&format=json&no_html=1&skip_disambig=1`;

      const [wikiResp, ddgResp] = await Promise.all([
        fetch(wikiUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(ddgUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      const articles: Array<{
        id: string;
        title: string;
        domain: string;
        url: string;
        snippet: string;
        paragraphs: string[];
        safetyScoreLabel: string;
      }> = [];

      if (ddgResp && (ddgResp as any).AbstractText) {
        const ddg: any = ddgResp;
        const absUrl: string = ddg.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;
        let domain = 'duckduckgo.com';
        try {
          domain = new URL(absUrl).hostname.replace(/^www\./, '');
        } catch {
          domain = 'en.wikipedia.org';
        }
        articles.push({
          id: `ddg-${Date.now().toString(36)}`,
          title: ddg.Heading || q,
          domain,
          url: absUrl,
          snippet: ddg.AbstractText,
          paragraphs: [ddg.AbstractText],
          safetyScoreLabel: 'Live Web Reference · SafeSearch On',
        });
      }

      const wikiList = (wikiResp as any)?.query?.search || [];
      for (const item of wikiList) {
        const cleanSnippet = String(item.snippet || '')
          .replace(/<[^>]+>/g, '')
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, '&');
        const slug = String(item.title || '').replace(/\s+/g, '_');
        articles.push({
          id: `wiki-${item.pageid}`,
          title: item.title,
          domain: 'en.wikipedia.org',
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(slug)}`,
          snippet: cleanSnippet,
          paragraphs: [cleanSnippet],
          safetyScoreLabel: 'Live Encyclopedia · HTTPS',
        });
      }

      res.json({ blocked: false, results: articles });
    } catch (err: any) {
      res.status(502).json({
        blocked: false,
        error: err?.message || 'Web search temporarily unavailable.',
        results: [],
      });
    }
  });

  // Load full readable Wikipedia article paragraphs on demand
  app.get('/api/web/article', async (req, res) => {
    const title = String(req.query.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Missing title' });
      return;
    }

    try {
      const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=false&explaintext=true&exsectionformat=plain&titles=${encodeURIComponent(
        title
      )}&format=json&origin=*`;
      const resp = await fetch(apiUrl);
      const data: any = await resp.json();
      const pages = data?.query?.pages || {};
      const firstPage: any = Object.values(pages)[0];
      const extract = String(firstPage?.extract || '');
      const paragraphs = extract
        .split('\n')
        .map((p) => p.trim())
        .filter((p) => p.length > 40)
        .slice(0, 8);
      res.json({ title: firstPage?.title || title, paragraphs });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Could not load article', paragraphs: [] });
    }
  });

  // Export complete Native Android Studio Kotlin + Jetpack Compose + Background Protection project (.zip)
  app.get('/api/android-project.zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const root = zip.folder('BrambleAndroid');
      if (!root) throw new Error('Failed to initialize ZIP');

      root.file(
        'settings.gradle.kts',
        `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "Bramble"
include(":app")
`
      );

      root.file(
        'build.gradle.kts',
        `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.0" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.0" apply false
}
`
      );

      root.file(
        'gradle.properties',
        `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`
      );

      // Include Gradle Wrapper (gradlew, gradlew.bat, gradle/wrapper/gradle-wrapper.*) for Android Studio & cloud builders
      const wrapperDir = path.resolve(__dirname, 'android_wrapper');
      const gradlewPath = path.join(wrapperDir, 'gradlew');
      const gradlewBatPath = path.join(wrapperDir, 'gradlew.bat');
      const wrapperPropsPath = path.join(wrapperDir, 'gradle-wrapper.properties');
      const wrapperJarPath = path.join(wrapperDir, 'gradle-wrapper.jar');

      if (fs.existsSync(gradlewPath)) {
        const gradlewLf = fs.readFileSync(gradlewPath, 'utf8').replace(/\r\n/g, '\n');
        root.file('gradlew', gradlewLf, { unixPermissions: '755' });
      }
      if (fs.existsSync(gradlewBatPath)) {
        root.file('gradlew.bat', fs.readFileSync(gradlewBatPath, 'utf8'));
      }
      const gradleWrapperFolder = root.folder('gradle/wrapper')!;
      if (fs.existsSync(wrapperPropsPath)) {
        gradleWrapperFolder.file('gradle-wrapper.properties', fs.readFileSync(wrapperPropsPath, 'utf8'));
      }
      if (fs.existsSync(wrapperJarPath)) {
        gradleWrapperFolder.file('gradle-wrapper.jar', fs.readFileSync(wrapperJarPath));
      }

      root.file(
        'README.md',
        `# Bramble — Native Android App (Kotlin + Jetpack Compose)

Open this folder in **Android Studio** and click **Build > Build APK(s)** (or **Run**), or build via CLI / cloud builders using the included Gradle 8.7 wrapper:

\`\`\`bash
chmod +x gradlew
./gradlew assembleDebug
\`\`\`

## Visible App (What Kids & Teens See)
- 100% Native Jetpack Compose UI (\`BrambleVideosScreen.kt\` + \`YouTubeMediaWrapper.kt\` + \`YouTubeRepository.kt\`).
- Familiar YouTube-style **Home**, **Shorts**, **Channels**, **Search**, **You**, and **Settings** with live YouTube feeds, Shorts, real channel profile pictures, and Light/Dark Bramble theme.
- Zero Browser tab, Apps tab, Requests tab, fake videos, or Parent Dashboard visible inside this app.

## Silent Background Services (Invisible to Kids & Teens)
- \`BrambleVpnFilterService.kt\`: Always-On local \`VpnService\` routing DNS via FamilyShield (\`1.1.1.3\`) + Google SafeSearch VIP (\`216.239.38.120\`) for Chrome searches and blocking adult & \`.apk\` download hosts.
- \`UsageMonitorService.kt\`: Background service tracking per-app foreground screen time via \`UsageStatsManager\` and suspending apps whose budget expires.
- \`BackgroundTelemetrySyncWorker.kt\`: Periodic WorkManager worker collecting per-app foreground durations and blocked network/download logs for the separate Parent App.
- \`DeviceOwnerController.kt\` & \`DownloadBlockerReceiver.kt\`: Device Owner \`DevicePolicyManager\` package suspension & unknown-sources/sideload locks.
- \`BootCompletedReceiver.kt\`: Automatically resumes background monitoring and filtering on device boot.
`
      );

      const appDir = root.folder('app')!;
      appDir.file(
        'build.gradle.kts',
        `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    kotlin("kapt")
}

android {
    namespace = "com.bramble.kidsafe"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.bramble.kidsafe"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "2.0.0"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.1")
    implementation(platform("androidx.compose:compose-bom:2024.06.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    kapt("androidx.room:room-compiler:2.6.1")
}
`
      );

      const manifestDir = appDir.folder('src/main')!;
      manifestDir.file(
        'AndroidManifest.xml',
        `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />
    <uses-permission android:name="android.permission.QUERY_ALL_PACKAGES"
        tools:ignore="QueryAllPackagesPermission" />
    <uses-permission android:name="android.permission.PACKAGE_USAGE_STATS"
        tools:ignore="ProtectedPermissions" />

    <application
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="Bramble Child"
        android:theme="@android:style/Theme.Material.Light.NoActionBar"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:configChanges="orientation|screenSize|keyboardHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="bramble" android:host="pair" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="youtube.com" />
                <data android:scheme="https" android:host="www.youtube.com" />
                <data android:scheme="https" android:host="m.youtube.com" />
                <data android:scheme="https" android:host="youtu.be" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
            </intent-filter>
        </activity>

        <activity
            android:name=".ui.screens.HabitShieldActivity"
            android:exported="false"
            android:excludeFromRecents="true"
            android:launchMode="singleTop"
            android:showWhenLocked="true"
            android:turnScreenOn="true" />

        <service
            android:name=".policy.UsageMonitorService"
            android:exported="false"
            android:foregroundServiceType="specialUse" />

        <service
            android:name=".network.BrambleVpnFilterService"
            android:exported="false"
            android:permission="android.permission.BIND_VPN_SERVICE"
            android:foregroundServiceType="specialUse">
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
        </service>

        <service
            android:name=".policy.BrambleAccessibilityGuardService"
            android:exported="true"
            android:label="Bramble App &amp; Game Guard"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>

        <receiver
            android:name=".policy.ExactCutoffReceiver"
            android:exported="false" />

        <receiver
            android:name=".policy.BootCompletedReceiver"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>

        <receiver
            android:name=".policy.BrambleDeviceAdminReceiver"
            android:exported="true"
            android:permission="android.permission.BIND_DEVICE_ADMIN">
            <meta-data
                android:name="android.app.device_admin"
                android:resource="@xml/device_admin" />
            <intent-filter>
                <action android:name="android.app.action.DEVICE_ADMIN_ENABLED" />
            </intent-filter>
        </receiver>
    </application>
</manifest>
`
      );

      manifestDir.file(
        'res/values/colors.xml',
        `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="bramble_forest_green">#20392E</color>
    <color name="bramble_ivory">#F4F1E8</color>
    <color name="bramble_accent_lime">#A7D129</color>
</resources>
`
      );

      manifestDir.file(
        'res/drawable/ic_launcher_foreground.xml',
        `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="260"
    android:viewportHeight="260">
    <group android:translateX="20" android:translateY="20">
        <path
            android:fillColor="#9EAF91"
            android:fillType="evenOdd"
            android:pathData="M 110,10 C 160,10 205,52 205,110 C 205,168 160,210 110,210 C 55,210 15,168 15,110 C 15,52 55,10 110,10 Z M 110,50 C 80,50 62,75 62,105 C 62,135 80,165 110,165 C 140,165 158,135 158,105 C 158,75 140,50 110,50 Z" />
        <path
            android:fillColor="#F4F1E8"
            android:pathData="M 110,75 C 126,75 138,90 138,108 C 138,132 110,152 110,152 C 110,152 82,132 82,108 C 82,90 94,75 110,75 Z" />
        <path
            android:fillColor="#A7D129"
            android:pathData="M 178,45 A 9,9 0 1,0 178,63 A 9,9 0 1,0 178,45 Z" />
    </group>
</vector>
`
      );

      manifestDir.file(
        'res/mipmap-anydpi-v26/ic_launcher.xml',
        `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/bramble_forest_green" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
      );

      manifestDir.file(
        'res/mipmap-anydpi-v26/ic_launcher_round.xml',
        `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/bramble_forest_green" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
      );

      manifestDir.file(
        'res/xml/device_admin.xml',
        `<device-admin>
    <uses-policies>
        <force-lock />
        <limit-password />
    </uses-policies>
</device-admin>
`
      );

      manifestDir.file(
        'res/xml/accessibility_service_config.xml',
        `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagDefault|flagRetrieveInteractiveWindows"
    android:canPerformGestures="false"
    android:canRetrieveWindowContent="false"
    android:notificationTimeout="120"
    android:description="@string/accessibility_service_description" />
`
      );

      manifestDir.file(
        'res/values/strings.xml',
        `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Bramble Child</string>
    <string name="accessibility_service_description">Detects when a daily game timer or quiet-hours limit expires so Bramble Child can return to the Home screen and show your Habit Shield reminder.</string>
</resources>
`
      );

      const kotlinBase = manifestDir.folder('java/com/bramble/kidsafe')!;
      kotlinBase.file(
        'MainActivity.kt',
        `package com.bramble.kidsafe

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.bramble.kidsafe.ui.screens.BrambleVideosScreen
import com.bramble.kidsafe.ui.theme.BrambleTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            BrambleTheme {
                BrambleVideosScreen()
            }
        }
    }
}
`
      );

      // Copy existing Kotlin architectural modules from src/android_source into the Gradle project
      const androidSourceRoot = path.resolve(__dirname, 'src/android_source');
      const copyTree = (srcDir: string, zipFolder: JSZip) => {
        if (!fs.existsSync(srcDir)) return;
        for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
          const full = path.join(srcDir, entry.name);
          if (entry.isDirectory()) {
            copyTree(full, zipFolder.folder(entry.name)!);
          } else {
            zipFolder.file(entry.name, fs.readFileSync(full, 'utf8'));
          }
        }
      };
      copyTree(androidSourceRoot, kotlinBase);

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        platform: 'UNIX',
      });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Bramble-AndroidStudio.zip"');
      res.setHeader('Content-Length', buffer.length.toString());
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.status(200).send(buffer);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Could not bundle Android project ZIP' });
    }
  });

  // Verified Parent -> Device Pairing Policy Relay Sync
  app.post('/api/family/device-sync', async (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      res.status(401).json({ error: 'Missing parent authentication token' });
      return;
    }

    let decodedUid = '';
    try {
      const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
      decodedUid = decoded.uid;
    } catch {
      res.status(401).json({ error: 'Invalid or expired parent authentication token' });
      return;
    }

    const { action, device } = req.body || {};
    if (!device || !device.deviceId) {
      res.status(400).json({ error: 'Missing device payload or deviceId' });
      return;
    }

    if (action === 'delete') {
      const ok = deleteRelayDevice(decodedUid, String(device.deviceId));
      if (!ok) {
        res.status(403).json({ error: 'Not authorized to remove this device' });
        return;
      }
      res.json({ ok: true, deleted: String(device.deviceId) });
      return;
    }

    const saved = upsertRelayDevice(decodedUid, device);
    if (!saved) {
      res.status(403).json({ error: 'Unable to sync device policy (ownership or pairing token mismatch)' });
      return;
    }
    res.json({ ok: true, device: toPublicDevicePolicy(saved) });
  });

  // Live Policy Polling Endpoint for Paired Kids & Teen Apps
  app.get('/api/device/policy', (req, res) => {
    const token = String(req.query.token || '').trim();
    if (!token) {
      res.status(400).json({ error: 'Missing pairing token' });
      return;
    }
    const dev = findDeviceByToken(token);
    if (!dev) {
      res.status(404).json({ error: 'Device pairing not found' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ paired: true, policy: toPublicDevicePolicy(dev) });
  });

  // Fallback Manual 6-Char Pair Code Resolution
  app.get('/api/device/pair', (req, res) => {
    const code = String(req.query.code || '').trim();
    if (!code) {
      res.status(400).json({ error: 'Missing pair code' });
      return;
    }
    const dev = findDeviceByPairCode(code);
    if (!dev) {
      res.status(404).json({ error: 'No device matches that pairing code' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      paired: true,
      pairingToken: dev.pairingToken,
      qrPayload: `bramble://pair?code=${encodeURIComponent(dev.pairCode)}&token=${encodeURIComponent(dev.pairingToken)}&tier=${encodeURIComponent(dev.provisioningTier)}`,
      policy: toPublicDevicePolicy(dev),
    });
  });

  // Child Device Heartbeat (OS Mechanism Health + UsageEventSummary + Discovered Games)
  app.post('/api/device/heartbeat', (req, res) => {
    const { pairingToken, osHealth, usageSummary, discoveredApps } = req.body || {};
    const token = String(pairingToken || '').trim();
    if (!token) {
      res.status(400).json({ error: 'Missing pairingToken' });
      return;
    }
    const updated = recordDeviceHeartbeat(token, {
      osHealth,
      usageSummary,
      discoveredApps,
    });
    if (!updated) {
      res.status(404).json({ error: 'Device pairing not found' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, policy: toPublicDevicePolicy(updated) });
  });

  // Child Habit Reward Checkpoint Completion Claim
  app.post('/api/device/habit-claim', (req, res) => {
    const { pairingToken, checkpointId } = req.body || {};
    const token = String(pairingToken || '').trim();
    const cleanCheckpoint = String(checkpointId || '').trim();
    if (!token || !cleanCheckpoint) {
      res.status(400).json({ error: 'Missing pairingToken or checkpointId' });
      return;
    }
    const updated = submitHabitClaim(token, cleanCheckpoint);
    if (!updated) {
      res.status(404).json({ error: 'Device pairing not found' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, policy: toPublicDevicePolicy(updated) });
  });

  // Strict Developer Authentication Gate — exclusively allows andrewmanyamba21@gmail.com
  const ALLOWED_DEVELOPER_EMAIL = 'andrewmanyamba21@gmail.com';
  const devSessions = new Map<string, { email: string; expiresAt: number }>();

  function getFileSha256(filePath: string): { sha256: string; bytes: number; exists: boolean } {
    try {
      if (!fs.existsSync(filePath)) {
        return { sha256: '', bytes: 0, exists: false };
      }
      const buf = fs.readFileSync(filePath);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      return { sha256, bytes: buf.length, exists: true };
    } catch {
      return { sha256: '', bytes: 0, exists: false };
    }
  }

  function listKotlinModules(dir: string, root: string): string[] {
    if (!fs.existsSync(dir)) return [];
    const results: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...listKotlinModules(full, root));
      } else if (entry.name.endsWith('.kt')) {
        results.push(path.relative(root, full));
      }
    }
    return results.sort();
  }

  app.post('/api/dev/auth', (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!rawEmail || !rawEmail.includes('@')) {
      res.status(400).json({
        allowed: false,
        error: 'Please enter a valid developer email address.',
      });
      return;
    }

    if (rawEmail !== ALLOWED_DEVELOPER_EMAIL) {
      res.status(403).json({
        allowed: false,
        error: `Access Denied: Developer Studio access is restricted exclusively to ${ALLOWED_DEVELOPER_EMAIL}.`,
      });
      return;
    }

    const sessionToken = `dev_${crypto.randomBytes(24).toString('hex')}`;
    const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
    devSessions.set(sessionToken, { email: rawEmail, expiresAt });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      allowed: true,
      email: rawEmail,
      sessionToken,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  });

  app.post('/api/dev/logout', (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) {
      devSessions.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/dev/artifacts', (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = token ? devSessions.get(token) : undefined;
    if (!session || session.expiresAt < Date.now() || session.email !== ALLOWED_DEVELOPER_EMAIL) {
      if (token) devSessions.delete(token);
      res.status(403).json({
        error: `Access Denied: Developer Studio access is restricted exclusively to ${ALLOWED_DEVELOPER_EMAIL}.`,
      });
      return;
    }

    const parentMeta = getFileSha256(path.resolve(__dirname, 'public/BrambleParent.apk'));
    const childMeta = getFileSha256(path.resolve(__dirname, 'public/Bramble.apk'));
    const androidSrcRoot = path.resolve(__dirname, 'src/android_source');
    const kotlinModules = listKotlinModules(androidSrcRoot, androidSrcRoot);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      developer: session.email,
      artifacts: [
        {
          id: 'bramble-parent',
          filename: 'BrambleParent-android.apk',
          packageId: 'com.bramble.parent',
          version: '2.4.0',
          minSdk: 26,
          targetSdk: 35,
          ...parentMeta,
        },
        {
          id: 'bramble-child',
          filename: 'BrambleChild-android.apk',
          packageId: 'com.bramble.kidsafe',
          version: '2.4.0',
          minSdk: 26,
          targetSdk: 35,
          ...childMeta,
        },
      ],
      kotlinModules,
    });
  });

  app.get('/api/apk-metadata', (_req, res) => {
    const parentMeta = getFileSha256(path.resolve(__dirname, 'public/BrambleParent.apk'));
    const childMeta = getFileSha256(path.resolve(__dirname, 'public/Bramble.apk'));
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      parent: {
        filename: 'BrambleParent-android.apk',
        packageId: 'com.bramble.parent',
        version: '2.4.0',
        ...parentMeta,
      },
      child: {
        filename: 'BrambleChild-android.apk',
        packageId: 'com.bramble.kidsafe',
        version: '2.4.0',
        ...childMeta,
      },
    });
  });

  // Register onboarding profile in local relay for email/demo parent sessions (live pairing codes)
  app.post('/api/family/demo-pair', (req, res) => {
    const { ownerEmail, device } = req.body || {};
    const cleanEmail = String(ownerEmail || '').trim().toLowerCase();
    const devId = String(device?.deviceId || '').trim();
    if (
      !cleanEmail ||
      !cleanEmail.includes('@') ||
      !/^demo_[a-zA-Z0-9_-]{6,48}$/.test(devId) ||
      !device?.pairingToken
    ) {
      res.status(400).json({ error: 'Invalid onboarding pairing payload' });
      return;
    }
    const demoOwnerId = `parent_${crypto
      .createHash('sha256')
      .update(cleanEmail)
      .digest('hex')
      .slice(0, 16)}`;
    const saved = upsertRelayDevice(demoOwnerId, {
      ...device,
      deviceId: devId,
      ownerId: demoOwnerId,
    });
    if (!saved) {
      res.status(403).json({ error: 'Unable to save pairing profile' });
      return;
    }
    res.json({ ok: true, device: toPublicDevicePolicy(saved) });
  });

  const serveKidsApk = async (req: express.Request, res: express.Response) => {
    const pairToken = String(req.query.pair || '').trim();
    if (pairToken && canBuildDynamicApk()) {
      try {
        const buffer = await buildPairedApkBuffer('kids', pairToken);
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="BrambleChild-Paired.apk"');
        res.setHeader('Content-Length', buffer.length.toString());
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.status(200).send(buffer);
        return;
      } catch (err) {
        console.warn('Dynamic Kids APK build failed, falling back to base Bramble.apk:', err);
      }
    }
    const apkPath = path.resolve(__dirname, 'public/Bramble.apk');
    if (fs.existsSync(apkPath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="BrambleChild.apk"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(apkPath);
    } else {
      res.status(404).json({ error: 'Bramble.apk is not yet available' });
    }
  };

  // Direct Android APK download endpoints for Unified Bramble Child App (static or pre-paired)
  app.get('/api/bramble.apk', serveKidsApk);
  app.get('/api/bramble-kids.apk', serveKidsApk);
  app.get('/api/bramble-child.apk', serveKidsApk);

  // Direct Android APK download endpoint for Teen Companion App (static or pre-paired)
  app.get('/api/bramble-teen.apk', async (req, res) => {
    const pairToken = String(req.query.pair || '').trim();
    if (pairToken && canBuildDynamicApk()) {
      try {
        const buffer = await buildPairedApkBuffer('teen', pairToken);
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="BrambleTeen-Paired.apk"');
        res.setHeader('Content-Length', buffer.length.toString());
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.status(200).send(buffer);
        return;
      } catch (err) {
        console.warn('Dynamic Teen APK build failed, falling back to base BrambleTeen.apk:', err);
      }
    }
    const apkPath = path.resolve(__dirname, 'public/BrambleTeen.apk');
    if (fs.existsSync(apkPath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="BrambleTeen.apk"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(apkPath);
    } else {
      res.status(404).json({ error: 'BrambleTeen.apk is not yet available' });
    }
  });

  // Direct Android APK download endpoint for Standalone Parent App
  app.get('/api/bramble-parent.apk', (_req, res) => {
    const apkPath = path.resolve(__dirname, 'public/BrambleParent.apk');
    if (fs.existsSync(apkPath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="BrambleParent.apk"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(apkPath);
    } else {
      res.status(404).json({ error: 'BrambleParent.apk is not yet available' });
    }
  });

  if (!IS_PROD) {
    // HMR is disabled in this environment (hmr: false), so Vite's default /@vite/client
    // would otherwise open WebSockets on port 24678 and fail behind the Cloud Run proxy.
    // Serve a clean no-op HMR shim exporting the exact dev utilities expected by transformed modules.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay {}
`);
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bramble Kids server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Bramble server:', err);
  process.exit(1);
});
