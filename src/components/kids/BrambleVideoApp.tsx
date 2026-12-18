/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble — YouTube-Familiar Video, Shorts & Full Channel Experience for Kids & Teens
 * - Live real YouTube Videos, Shorts, Live Streams, Playlists & Search with real Channel Profile Pictures
 * - Full YouTube Channel Page on any channel (Home, Videos + Load More, Shorts, Live, Playlists)
 * - Explicitly frees channel videos/playlists/streams from memory when closed and reloads fresh on open
 * - Zero Browser tab, Apps tab, Requests tab, fake videos, or visible Parent Dashboard UI
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  Clapperboard,
  Clock,
  Download,
  Home,
  Library,
  Link2,
  ListVideo,
  Moon,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  ThumbsUp,
  Trash2,
  UserPlus,
  X,
  Zap,
  Lock,
} from 'lucide-react';
import { THUMBNAIL_BY_CATEGORY } from '../../data/seedData';
import { DEFAULT_OS_HEALTH, OsHealthStatus } from '../../firebase';
import {
  DiscoveredGameApp,
  SignedPolicyBundle,
  getTodayDateKey,
  loadCachedChildPolicy,
  loadChildPairToken,
  saveCachedChildPolicy,
} from '../../types/childPolicy';
import { BrambleLogo } from '../brand/BrambleLogos';
import { ChildHabitShieldOverlay } from '../child/ChildHabitShieldOverlay';
import { ChildSetupHealthWizard } from '../child/ChildSetupHealthWizard';
import {
  BrambleVideoItem,
  ChannelAvatar,
  YouTubeMediaWrapper,
  YouTubeShortsPlayer,
} from '../media/YouTubeMediaWrapper';
import { Avatar, Button, EmptyState, ErrorState, useToast } from '../ui/Primitives';

type NavTab = 'home' | 'shorts' | 'channels' | 'search' | 'you';
type ChannelTab = 'home' | 'videos' | 'shorts' | 'live' | 'playlists';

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

interface ChannelFullData {
  name: string;
  handle: string;
  channel_id: string;
  avatar_url: string;
  banner_url: string;
  subscribers: string;
  description: string;
  videos: BrambleVideoItem[];
  videos_continuation: string;
  shorts: BrambleVideoItem[];
  shorts_continuation: string;
  live_streams: BrambleVideoItem[];
  live_continuation: string;
  playlists: PlaylistSummary[];
  innertube_api_key: string;
  innertube_client_version: string;
}

interface ChannelTarget {
  name: string;
  handle?: string;
  channelId?: string;
}

interface AppSettingsState {
  darkMode: boolean;
  privatePlayerDefault: boolean;
  autoPlayNext: boolean;
}

const HOME_CATEGORIES = [
  'All',
  'Science & Tech',
  'Sports & Soccer',
  'Space',
  'Coding',
  'Gaming',
  'Music & Hymns',
  'Wildlife',
  'Faith & Study',
] as const;

const DEFAULT_CHANNELS = [
  'Mark Rober',
  'MrBeast',
  'Kurzgesagt',
  'UEFA',
  'SciShow Kids',
  'Seed of Life Tabernacle',
  'Nat Geo Kids',
  'Veritasium',
];

const QUICK_TOPICS = [
  'MrBeast challenge',
  'UEFA Champions League',
  'Mark Rober',
  'Seed of Life Tabernacle',
  'Kurzgesagt space',
  'NASA Starship',
  'Minecraft build',
  'Python tutorial',
];

const STORAGE_KEY = 'bramble_video_app_v2';

interface StoredLibraryState {
  subscribedChannels: string[];
  channelAvatars: Record<string, string>;
  savedVideos: BrambleVideoItem[];
  likedIds: string[];
  historyVideos: BrambleVideoItem[];
  recentSearches: string[];
  settings: AppSettingsState;
}

function loadStoredState(): StoredLibraryState {
  const fallback: StoredLibraryState = {
    subscribedChannels: DEFAULT_CHANNELS,
    channelAvatars: {},
    savedVideos: [],
    likedIds: [],
    historyVideos: [],
    recentSearches: ['Mark Rober', 'UEFA highlights', 'Seed of Life Tabernacle'],
    settings: {
      darkMode: false,
      privatePlayerDefault: false,
      autoPlayNext: true,
    },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('bramble_video_app_v1');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredLibraryState>;
    return {
      subscribedChannels:
        Array.isArray(parsed.subscribedChannels) && parsed.subscribedChannels.length > 0
          ? parsed.subscribedChannels
          : DEFAULT_CHANNELS,
      channelAvatars:
        parsed.channelAvatars && typeof parsed.channelAvatars === 'object'
          ? parsed.channelAvatars
          : {},
      savedVideos: Array.isArray(parsed.savedVideos) ? parsed.savedVideos : [],
      likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : [],
      historyVideos: Array.isArray(parsed.historyVideos) ? parsed.historyVideos : [],
      recentSearches: Array.isArray(parsed.recentSearches)
        ? parsed.recentSearches
        : fallback.recentSearches,
      settings: {
        darkMode: Boolean(parsed.settings?.darkMode),
        privatePlayerDefault: Boolean(parsed.settings?.privatePlayerDefault),
        autoPlayNext: parsed.settings?.autoPlayNext ?? true,
      },
    };
  } catch {
    return fallback;
  }
}

interface VideoCardProps {
  video: BrambleVideoItem;
  isSaved: boolean;
  darkMode: boolean;
  resolvedAvatarUrl?: string;
  onSelect: (video: BrambleVideoItem) => void;
  onOpenChannel?: (channelTitle: string, channelId?: string) => void;
  onToggleSave: (video: BrambleVideoItem) => void;
}

const YouTubeStyleCard: React.FC<VideoCardProps> = ({
  video,
  isSaved,
  darkMode,
  resolvedAvatarUrl,
  onSelect,
  onOpenChannel,
  onToggleSave,
}) => {
  const fallbackThumb =
    THUMBNAIL_BY_CATEGORY[video.category || 'Science'] || THUMBNAIL_BY_CATEGORY.Science;
  const avatarSrc = video.channel_avatar_url || resolvedAvatarUrl;
  const thumbSrc =
    (video.thumbnail_url || '').trim() ||
    (video.youtube_video_id
      ? `https://i.ytimg.com/vi/${video.youtube_video_id}/hqdefault.jpg`
      : fallbackThumb);

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(video)}
        className="relative w-full aspect-video sm:rounded-[12px] overflow-hidden bg-[#132E22] cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A7D129]"
      >
        {thumbSrc ? (
          <img
            src={thumbSrc}
            alt={video.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => {
              if (fallbackThumb && e.currentTarget.src !== fallbackThumb) {
                e.currentTarget.src = fallbackThumb;
              }
            }}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
          />
        ) : null}
        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[5px] bg-[#132E22]/90 text-[#F4F1E8] text-[11px] font-mono font-semibold tabular-nums leading-none">
          {video.duration_label || `${video.duration_minutes}:00`}
        </span>
      </button>

      <div className="flex items-start gap-3 px-3 sm:px-0.5 pt-2.5 pb-1">
        <button
          type="button"
          onClick={() =>
            onOpenChannel ? onOpenChannel(video.channel_title, video.channel_id) : onSelect(video)
          }
          className="shrink-0 mt-0.5 cursor-pointer"
          aria-label={`Open ${video.channel_title}`}
        >
          <ChannelAvatar name={video.channel_title} avatarUrl={avatarSrc} size="sm" tone="forest" />
        </button>

        <button
          type="button"
          onClick={() => onSelect(video)}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <h3
            className={`text-[14px] sm:text-[15px] font-bold leading-snug line-clamp-2 ${
              darkMode
                ? 'text-[#F4F1E8] group-hover:text-[#A7D129]'
                : 'text-[#20392E] group-hover:text-[#132E22]'
            }`}
          >
            {video.title}
          </h3>
          <p
            className={`text-[12px] mt-1 truncate tabular-nums ${
              darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
            }`}
          >
            {video.channel_title}
            {video.view_count ? ` · ${video.view_count} views` : ''}
            {video.published_text ? ` · ${video.published_text}` : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(video);
          }}
          aria-label={isSaved ? 'Remove from Watch later' : 'Save to Watch later'}
          title={isSaved ? 'Saved' : 'Save'}
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            isSaved
              ? 'bg-[#C7D2B7]/75 text-[#132E22]'
              : darkMode
              ? 'text-[#C7D2B7] hover:bg-white/10 hover:text-white'
              : 'text-[#536B5E] hover:bg-[#C7D2B7]/35 hover:text-[#20392E]'
          }`}
        >
          <Bookmark size={16} strokeWidth={1.9} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  );
};

const ShortPortraitCard: React.FC<{
  item: BrambleVideoItem;
  darkMode: boolean;
  onSelect: () => void;
}> = ({ item, darkMode, onSelect }) => {
  const shortThumbSrc =
    (item.thumbnail_url || '').trim() ||
    (item.youtube_video_id ? `https://i.ytimg.com/vi/${item.youtube_video_id}/oar2.jpg` : '');

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col text-left cursor-pointer shrink-0 w-full"
    >
      <div className="relative w-full aspect-[9/16] rounded-[12px] overflow-hidden bg-[#132E22] border border-[#DCDDD3]/25">
        {shortThumbSrc ? (
          <img
            src={shortThumbSrc}
            alt={item.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.dataset.retried && item.youtube_video_id) {
                target.dataset.retried = '1';
                target.src = `https://i.ytimg.com/vi/${item.youtube_video_id}/hqdefault.jpg`;
              }
            }}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
          />
        ) : null}
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />
      <span className="absolute top-2 left-2 w-5 h-5 rounded-full bg-[#132E22]/85 flex items-center justify-center text-[#A7D129]">
        <Zap size={11} fill="#A7D129" />
      </span>
      <span className="absolute bottom-2 left-2.5 right-2.5 text-[11px] font-semibold text-white/95 tabular-nums truncate">
        {item.view_count ? `${item.view_count} views` : 'Short'}
      </span>
    </div>
    <p
      className={`mt-2 text-[13px] font-bold line-clamp-2 leading-snug px-0.5 ${
        darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
      }`}
    >
      {item.title}
    </p>
  </button>
  );
};

const VideoGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6 px-0 sm:px-4 lg:px-6">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="space-y-2.5 animate-pulse">
        <div className="w-full aspect-video sm:rounded-[12px] bg-[#9EAF91]/25" />
        <div className="flex gap-3 px-3 sm:px-0">
          <div className="w-8 h-8 rounded-full bg-[#9EAF91]/25 shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 w-11/12 rounded bg-[#9EAF91]/25" />
            <div className="h-3 w-7/12 rounded bg-[#9EAF91]/20" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const BrambleVideoApp: React.FC = () => {
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [homeVideos, setHomeVideos] = useState<BrambleVideoItem[]>([]);
  const [homeShorts, setHomeShorts] = useState<BrambleVideoItem[]>([]);
  const [homeLoading, setHomeLoading] = useState<boolean>(true);
  const [homeLoadingMore, setHomeLoadingMore] = useState<boolean>(false);
  const [homeError, setHomeError] = useState<string | null>(null);

  const [shortsFeed, setShortsFeed] = useState<BrambleVideoItem[]>([]);
  const [shortsLoading, setShortsLoading] = useState<boolean>(false);
  const [shortsLoadingMore, setShortsLoadingMore] = useState<boolean>(false);

  const [library, setLibrary] = useState<StoredLibraryState>(() => loadStoredState());
  const [newChannelInput, setNewChannelInput] = useState('');
  const [showAddChannel, setShowAddChannel] = useState(false);

  // Opened Full Channel View State (cleared completely on close to free memory & reloads fresh on open)
  const [openChannelTarget, setOpenChannelTarget] = useState<ChannelTarget | null>(null);
  const [channelData, setChannelData] = useState<ChannelFullData | null>(null);
  const [channelSubTab, setChannelSubTab] = useState<ChannelTab>('home');
  const [channelLoading, setChannelLoading] = useState<boolean>(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [loadingMoreKind, setLoadingMoreKind] = useState<'videos' | 'shorts' | 'live' | null>(null);
  const [activePlaylist, setActivePlaylist] = useState<PlaylistSummary | null>(null);
  const [playlistVideos, setPlaylistVideos] = useState<BrambleVideoItem[]>([]);
  const [playlistLoading, setPlaylistLoading] = useState<boolean>(false);
  const channelAbortRef = useRef<AbortController | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [searchChannels, setSearchChannels] = useState<ChannelSummary[]>([]);
  const [searchResults, setSearchResults] = useState<BrambleVideoItem[]>([]);
  const [searchShorts, setSearchShorts] = useState<BrambleVideoItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchUnavailable, setSearchUnavailable] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [watchingVideo, setWatchingVideo] = useState<BrambleVideoItem | null>(null);
  const [activeShortsDeck, setActiveShortsDeck] = useState<{
    items: BrambleVideoItem[];
    index: number;
  } | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [pairToken, setPairToken] = useState<string>(() => loadChildPairToken());
  const [cachedPolicy, setCachedPolicy] = useState<SignedPolicyBundle | null>(() =>
    loadCachedChildPolicy()
  );
  const [osHealth, setOsHealth] = useState<OsHealthStatus>(
    () => loadCachedChildPolicy()?.osHealth || DEFAULT_OS_HEALTH
  );
  const [pairCodeInput, setPairCodeInput] = useState('');
  const [pairedNickname, setPairedNickname] = useState<string>(
    () => loadCachedChildPolicy()?.nickname || ''
  );
  const [appLocked, setAppLocked] = useState<boolean>(
    () => Boolean(loadCachedChildPolicy()?.appLocked)
  );
  const [bedtimeHour, setBedtimeHour] = useState<string>(
    () => loadCachedChildPolicy()?.bedtimeStart || '9:00 PM'
  );
  const [blockedKeywords, setBlockedKeywords] = useState<string[]>(
    () => loadCachedChildPolicy()?.blockedKeywords || ['violence', 'weapon', 'fight', 'horror']
  );

  const darkMode = library.settings.darkMode;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    } catch {
      // Ignore storage quota issues
    }
    if (library.settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [library]);

  const applySignedPolicy = useCallback((nextPolicy: SignedPolicyBundle) => {
    setCachedPolicy(nextPolicy);
    saveCachedChildPolicy(nextPolicy);
    setAppLocked(Boolean(nextPolicy.appLocked));
    if (nextPolicy.nickname) setPairedNickname(nextPolicy.nickname);
    if (nextPolicy.bedtimeStart) setBedtimeHour(nextPolicy.bedtimeStart);
    if (nextPolicy.osHealth) setOsHealth(nextPolicy.osHealth);
    if (Array.isArray(nextPolicy.blockedKeywords)) {
      setBlockedKeywords(nextPolicy.blockedKeywords);
    }
    if (Array.isArray(nextPolicy.allowedChannels) && nextPolicy.allowedChannels.length > 0) {
      setLibrary((prev) => ({
        ...prev,
        subscribedChannels: nextPolicy.allowedChannels,
      }));
    }
  }, []);

  const syncPolicyFromRelay = useCallback(
    async (tokenToLoad: string) => {
      if (!tokenToLoad) return;
      try {
        const resp = await fetch(`/api/device/policy?token=${encodeURIComponent(tokenToLoad)}`, {
          cache: 'no-store',
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          policy?: SignedPolicyBundle;
        };
        if (!data.policy) return;
        applySignedPolicy(data.policy);
      } catch {
        // Keep cached signed policy rules when offline
      }
    },
    [applySignedPolicy]
  );

  const handleClaimHabit = useCallback(
    async (checkpointId: string) => {
      if (!pairToken) return;
      try {
        const resp = await fetch('/api/device/habit-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pairingToken: pairToken, checkpointId }),
        });
        if (!resp.ok) throw new Error('Could not submit habit check-in');
        const data = (await resp.json()) as { policy?: SignedPolicyBundle };
        if (data.policy) applySignedPolicy(data.policy);
        pushToast('Habit marked complete — awaiting parent bonus approval', 'success');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Offline — try again soon', 'warning');
      }
    },
    [pairToken, applySignedPolicy, pushToast]
  );

  const handleUpdateHealth = useCallback(
    async (nextHealth: OsHealthStatus, discoveredApps?: DiscoveredGameApp[]) => {
      setOsHealth(nextHealth);
      if (!pairToken) return;
      try {
        const resp = await fetch('/api/device/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pairingToken: pairToken,
            osHealth: nextHealth,
            discoveredApps,
            usageSummary: {
              dateKey: getTodayDateKey(),
              totalActiveMinutes: Math.min(180, library.historyVideos.length * 6),
              blockedAttemptsCount: 0,
              appUsages: (cachedPolicy?.perGameBudgets || []).map((g) => ({
                packageName: g.packageName,
                label: g.label,
                categoryTag: g.categoryTag,
                minutesUsed: 0,
                blockedAttempts: g.blocked ? 1 : 0,
              })),
            },
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { policy?: SignedPolicyBundle };
          if (data.policy) applySignedPolicy(data.policy);
        }
      } catch {
        // Offline safe
      }
    },
    [pairToken, library.historyVideos.length, cachedPolicy?.perGameBudgets, applySignedPolicy]
  );

  useEffect(() => {
    if (!pairToken) return;
    void syncPolicyFromRelay(pairToken);
    const interval = window.setInterval(() => {
      void syncPolicyFromRelay(pairToken);
    }, 10000);
    const onFocus = () => void syncPolicyFromRelay(pairToken);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [pairToken, syncPolicyFromRelay]);

  const savedIdSet = useMemo(
    () => new Set(library.savedVideos.map((v) => v.youtube_video_id)),
    [library.savedVideos]
  );
  const likedIdSet = useMemo(() => new Set(library.likedIds), [library.likedIds]);
  const subscribedSet = useMemo(
    () => new Set(library.subscribedChannels.map((c) => c.toLowerCase())),
    [library.subscribedChannels]
  );

  // Avatar lookup for small icons on cards & sidebar
  const avatarLookup = useMemo(() => {
    const map: Record<string, string> = { ...library.channelAvatars };
    for (const v of [...homeVideos, ...searchResults]) {
      if (v.channel_title && v.channel_avatar_url) {
        map[v.channel_title.toLowerCase()] = v.channel_avatar_url;
      }
    }
    for (const ch of searchChannels) {
      if (ch.name && ch.avatar_url) {
        map[ch.name.toLowerCase()] = ch.avatar_url;
      }
    }
    return map;
  }, [library.channelAvatars, homeVideos, searchResults, searchChannels]);

  // Lightweight avatar-only pre-hydration for followed channels (?lite=1, zero heavy video payload)
  useEffect(() => {
    const missing = library.subscribedChannels.filter(
      (c) => !library.channelAvatars[c.toLowerCase()]
    );
    if (missing.length === 0) return;

    let cancelled = false;
    Promise.all(
      missing.slice(0, 8).map(async (channelName) => {
        try {
          const resp = await fetch(
            `/api/youtube/channel?name=${encodeURIComponent(channelName)}&lite=1`
          );
          if (!resp.ok) return null;
          const data = (await resp.json()) as { avatar_url?: string };
          return { key: channelName.toLowerCase(), avatar: data.avatar_url || '' };
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const updates: Record<string, string> = {};
      for (const r of results) {
        if (r && r.avatar) updates[r.key] = r.avatar;
      }
      if (Object.keys(updates).length > 0) {
        setLibrary((prev) => ({
          ...prev,
          channelAvatars: { ...prev.channelAvatars, ...updates },
        }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [library.subscribedChannels, library.channelAvatars]);

  // Fetch 100% live YouTube feed + Shorts strip for Home
  const loadHomeFeed = useCallback(async (category: string) => {
    setHomeLoading(true);
    setHomeError(null);
    try {
      const resp = await fetch(`/api/youtube/feed?category=${encodeURIComponent(category)}`);
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not load YouTube feed');
      }
      setHomeVideos(Array.isArray(data.results) ? data.results : []);
      setHomeShorts(Array.isArray(data.shorts) ? data.shorts : []);
    } catch (err: any) {
      setHomeError(err?.message || 'Unable to load videos right now.');
    } finally {
      setHomeLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHomeFeed(activeCategory);
  }, [activeCategory, loadHomeFeed]);

  // Fetch dedicated Shorts feed when on Shorts tab
  const loadShortsFeed = useCallback(async (category: string) => {
    setShortsLoading(true);
    try {
      const resp = await fetch(`/api/youtube/shorts?category=${encodeURIComponent(category)}`);
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.shorts)) {
        setShortsFeed(data.shorts);
      }
    } catch {
      // Retain existing shorts if temporary failure
    } finally {
      setShortsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'shorts') {
      void loadShortsFeed(activeCategory);
    }
  }, [activeTab, activeCategory, loadShortsFeed]);

  const homeLoadingMoreRef = useRef(false);

  const loadMoreHomeVideos = useCallback(async () => {
    if (homeLoadingMoreRef.current || homeLoading) return;
    homeLoadingMoreRef.current = true;
    setHomeLoadingMore(true);
    try {
      const resp = await fetch(
        `/api/youtube/feed?category=${encodeURIComponent(activeCategory)}&offset=${homeVideos.length}`
      );
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.results) && data.results.length > 0) {
        setHomeVideos((prev) => {
          const seen = new Set(prev.map((v) => v.youtube_video_id));
          const fresh = data.results.filter((v: BrambleVideoItem) => !seen.has(v.youtube_video_id));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
      }
    } catch {
      // Retain existing videos on error
    } finally {
      homeLoadingMoreRef.current = false;
      setHomeLoadingMore(false);
    }
  }, [activeCategory, homeVideos.length, homeLoading]);

  const shortsLoadingMoreRef = useRef(false);

  const loadMoreShortsFeed = useCallback(async () => {
    if (shortsLoadingMoreRef.current || shortsLoading) return;
    shortsLoadingMoreRef.current = true;
    setShortsLoadingMore(true);
    try {
      const resp = await fetch(
        `/api/youtube/shorts?category=${encodeURIComponent(activeCategory)}&offset=${shortsFeed.length}`
      );
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.shorts) && data.shorts.length > 0) {
        setShortsFeed((prev) => {
          const seen = new Set(prev.map((s) => s.youtube_video_id));
          const fresh = data.shorts.filter((s: BrambleVideoItem) => !seen.has(s.youtube_video_id));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
      }
    } catch {
      // Retain existing shorts on error
    } finally {
      shortsLoadingMoreRef.current = false;
      setShortsLoadingMore(false);
    }
  }, [activeCategory, shortsFeed.length, shortsLoading]);

  const fullscreenShortsLoadingRef = useRef(false);

  const handleLoadMoreFullscreenShorts = useCallback(async () => {
    if (fullscreenShortsLoadingRef.current) return;
    fullscreenShortsLoadingRef.current = true;
    try {
      const offset = activeShortsDeck?.items.length || 0;
      const resp = await fetch(
        `/api/youtube/shorts?category=${encodeURIComponent(activeCategory)}&offset=${offset}`
      );
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.shorts) && data.shorts.length > 0) {
        setActiveShortsDeck((prev) => {
          if (!prev) return null;
          const seen = new Set(prev.items.map((s) => s.youtube_video_id));
          const fresh = data.shorts.filter((s: BrambleVideoItem) => !seen.has(s.youtube_video_id));
          return fresh.length > 0 ? { ...prev, items: [...prev.items, ...fresh] } : prev;
        });
      }
    } catch {
      // Ignore
    } finally {
      fullscreenShortsLoadingRef.current = false;
    }
  }, [activeShortsDeck?.items.length, activeCategory]);

  // Close Channel & Release Memory Immediately ("when you close you free up space")
  const closeChannelAndFreeSpace = useCallback(() => {
    channelAbortRef.current?.abort();
    channelAbortRef.current = null;
    setOpenChannelTarget(null);
    setChannelData(null);
    setChannelError(null);
    setLoadingMoreKind(null);
    setActivePlaylist(null);
    setPlaylistVideos([]);
    setPlaylistLoading(false);
  }, []);

  // Open Any Channel -> Always reloads full Videos, Shorts, Live, Playlists fresh
  const openFullChannel = useCallback(
    async (target: ChannelTarget) => {
      const cleanName = target.name.trim();
      if (!cleanName && !target.handle && !target.channelId) return;

      channelAbortRef.current?.abort();
      const controller = new AbortController();
      channelAbortRef.current = controller;

      setWatchingVideo(null);
      setOpenChannelTarget(target);
      setChannelSubTab('home');
      setChannelData(null);
      setChannelError(null);
      setActivePlaylist(null);
      setPlaylistVideos([]);
      setChannelLoading(true);

      try {
        const qs = new URLSearchParams();
        if (cleanName) qs.set('name', cleanName);
        if (target.handle) qs.set('handle', target.handle);
        if (target.channelId) qs.set('channelId', target.channelId);

        const resp = await fetch(`/api/youtube/channel?${qs.toString()}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = (await resp.json()) as ChannelFullData & { error?: string };
        if (!resp.ok) {
          throw new Error(data?.error || 'Could not load channel right now.');
        }
        if (controller.signal.aborted) return;

        setChannelData(data);
        if (data.avatar_url) {
          setLibrary((prev) => ({
            ...prev,
            channelAvatars: {
              ...prev.channelAvatars,
              [cleanName.toLowerCase()]: data.avatar_url,
              [data.name.toLowerCase()]: data.avatar_url,
            },
          }));
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setChannelError(err?.message || 'Unable to load this channel right now.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setChannelLoading(false);
        }
      }
    },
    []
  );

  // Load MORE videos / shorts / live streams for the open channel
  const handleLoadMoreChannelItems = useCallback(
    async (kind: 'videos' | 'shorts' | 'live') => {
      if (!channelData || loadingMoreKind) return;
      const token =
        kind === 'videos'
          ? channelData.videos_continuation
          : kind === 'shorts'
          ? channelData.shorts_continuation
          : channelData.live_continuation;
      if (!token || !channelData.innertube_api_key) return;

      setLoadingMoreKind(kind);
      try {
        const resp = await fetch('/api/youtube/channel/more', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token,
            apiKey: channelData.innertube_api_key,
            clientVersion: channelData.innertube_client_version,
            channelName: channelData.name,
            channelId: channelData.channel_id,
            avatarUrl: channelData.avatar_url,
            kind,
          }),
        });
        const data = (await resp.json()) as { items?: BrambleVideoItem[]; continuation?: string };
        if (!resp.ok || !Array.isArray(data.items)) return;

        setChannelData((prev) => {
          if (!prev) return null;
          if (kind === 'videos') {
            const seen = new Set(prev.videos.map((v) => v.youtube_video_id));
            const next = [...prev.videos, ...data.items!.filter((v) => !seen.has(v.youtube_video_id))];
            return { ...prev, videos: next, videos_continuation: data.continuation || '' };
          }
          if (kind === 'shorts') {
            const seen = new Set(prev.shorts.map((v) => v.youtube_video_id));
            const next = [...prev.shorts, ...data.items!.filter((v) => !seen.has(v.youtube_video_id))];
            return { ...prev, shorts: next, shorts_continuation: data.continuation || '' };
          }
          const seen = new Set(prev.live_streams.map((v) => v.youtube_video_id));
          const next = [
            ...prev.live_streams,
            ...data.items!.filter((v) => !seen.has(v.youtube_video_id)),
          ];
          return { ...prev, live_streams: next, live_continuation: data.continuation || '' };
        });
      } catch {
        pushToast('Could not load additional videos right now.', 'info');
      } finally {
        setLoadingMoreKind(null);
      }
    },
    [channelData, loadingMoreKind, pushToast]
  );

  // Open a Playlist inside the open channel
  const handleOpenPlaylist = useCallback(async (playlist: PlaylistSummary) => {
    setActivePlaylist(playlist);
    setPlaylistVideos([]);
    setPlaylistLoading(true);
    try {
      const resp = await fetch(
        `/api/youtube/playlist?list=${encodeURIComponent(playlist.playlist_id)}`,
        { cache: 'no-store' }
      );
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.videos)) {
        setPlaylistVideos(data.videos);
      }
    } catch {
      // Leave empty state if unavailable
    } finally {
      setPlaylistLoading(false);
    }
  }, []);

  const passesBlockedFilter = useCallback(
    (item: BrambleVideoItem) => {
      if (blockedKeywords.length === 0) return true;
      const text = `${item.title} ${item.channel_title} ${item.description || ''}`.toLowerCase();
      return !blockedKeywords.some((kw) => kw && text.includes(kw.toLowerCase()));
    },
    [blockedKeywords]
  );

  const runLiveSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      if (!q) return;

      closeChannelAndFreeSpace();
      setActiveTab('search');
      setMobileSearchOpen(false);
      setActiveSearchQuery(q);
      setSearchInput(q);

      const lowerQ = q.toLowerCase();
      if (blockedKeywords.some((kw) => kw && lowerQ.includes(kw.toLowerCase()))) {
        setSearchUnavailable(true);
        setSearchChannels([]);
        setSearchResults([]);
        setSearchShorts([]);
        setSearchLoading(false);
        return;
      }

      setSearchLoading(true);
      setSearchError(null);
      setSearchUnavailable(false);

      try {
        const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`);
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || 'Search temporarily unavailable.');
        }
        if (data.blocked) {
          setSearchUnavailable(true);
          setSearchChannels([]);
          setSearchResults([]);
          setSearchShorts([]);
        } else {
          setSearchChannels(Array.isArray(data.channels) ? data.channels : []);
          setSearchResults(
            (Array.isArray(data.results) ? data.results : []).filter(passesBlockedFilter)
          );
          setSearchShorts(
            (Array.isArray(data.shorts) ? data.shorts : []).filter(passesBlockedFilter)
          );
          setLibrary((prev) => ({
            ...prev,
            recentSearches: [
              q,
              ...prev.recentSearches.filter((x) => x.toLowerCase() !== q.toLowerCase()),
            ].slice(0, 8),
          }));
        }
      } catch (err: any) {
        setSearchError(err?.message || 'Could not reach YouTube search.');
      } finally {
        setSearchLoading(false);
      }
    },
    [closeChannelAndFreeSpace, blockedKeywords, passesBlockedFilter]
  );

  const handleOpenVideo = useCallback((video: BrambleVideoItem) => {
    setWatchingVideo(video);
    setLibrary((prev) => ({
      ...prev,
      historyVideos: [
        video,
        ...prev.historyVideos.filter((v) => v.youtube_video_id !== video.youtube_video_id),
      ].slice(0, 24),
    }));
  }, []);

  const handleToggleSave = useCallback(
    (video: BrambleVideoItem) => {
      const exists = savedIdSet.has(video.youtube_video_id);
      setLibrary((prev) => ({
        ...prev,
        savedVideos: exists
          ? prev.savedVideos.filter((v) => v.youtube_video_id !== video.youtube_video_id)
          : [video, ...prev.savedVideos],
      }));
      pushToast(exists ? 'Removed from Watch later' : 'Saved to Watch later', 'info');
    },
    [savedIdSet, pushToast]
  );

  const handleToggleLike = useCallback((video: BrambleVideoItem) => {
    setLibrary((prev) => {
      const exists = prev.likedIds.includes(video.youtube_video_id);
      return {
        ...prev,
        likedIds: exists
          ? prev.likedIds.filter((id) => id !== video.youtube_video_id)
          : [video.youtube_video_id, ...prev.likedIds],
      };
    });
  }, []);

  const handleToggleSubscribe = useCallback(
    (channelTitle: string) => {
      const clean = channelTitle.trim();
      if (!clean) return;
      const isSub = subscribedSet.has(clean.toLowerCase());
      setLibrary((prev) => ({
        ...prev,
        subscribedChannels: isSub
          ? prev.subscribedChannels.filter((c) => c.toLowerCase() !== clean.toLowerCase())
          : [clean, ...prev.subscribedChannels],
      }));
      pushToast(isSub ? `Unsubscribed from ${clean}` : `Subscribed to ${clean}`, 'info');
    },
    [subscribedSet, pushToast]
  );

  const handleFollowAndOpenChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newChannelInput.trim();
    if (!clean) return;
    if (!subscribedSet.has(clean.toLowerCase())) {
      setLibrary((prev) => ({
        ...prev,
        subscribedChannels: [clean, ...prev.subscribedChannels],
      }));
    }
    setNewChannelInput('');
    setShowAddChannel(false);
    void openFullChannel({ name: clean });
  };

  const likedVideosList = useMemo(() => {
    const pool = [...library.historyVideos, ...library.savedVideos, ...homeVideos];
    const seen = new Set<string>();
    return pool.filter((v) => {
      if (!likedIdSet.has(v.youtube_video_id) || seen.has(v.youtube_video_id)) return false;
      seen.add(v.youtube_video_id);
      return true;
    });
  }, [library.historyVideos, library.savedVideos, homeVideos, likedIdSet]);

  const filteredHomeVideos = useMemo(
    () => homeVideos.filter(passesBlockedFilter),
    [homeVideos, passesBlockedFilter]
  );
  const filteredHomeShorts = useMemo(
    () => homeShorts.filter(passesBlockedFilter),
    [homeShorts, passesBlockedFilter]
  );
  const filteredShortsFeed = useMemo(
    () => shortsFeed.filter(passesBlockedFilter),
    [shortsFeed, passesBlockedFilter]
  );

  if (appLocked) {
    return (
      <ChildHabitShieldOverlay
        policy={cachedPolicy}
        reason="parent_locked"
        bedtimeFallback={bedtimeHour}
        onRefreshStatus={() => void syncPolicyFromRelay(pairToken)}
        onClaimHabit={handleClaimHabit}
      />
    );
  }

  if (activeShortsDeck) {
    return (
      <YouTubeShortsPlayer
        shorts={activeShortsDeck.items}
        initialIndex={activeShortsDeck.index}
        likedIds={likedIdSet}
        savedIds={savedIdSet}
        subscribedSet={subscribedSet}
        defaultPrivatePlayer={library.settings.privatePlayerDefault}
        onToggleLike={handleToggleLike}
        onToggleSave={handleToggleSave}
        onToggleSubscribe={handleToggleSubscribe}
        onClose={() => setActiveShortsDeck(null)}
        onLoadMore={handleLoadMoreFullscreenShorts}
      />
    );
  }

  if (watchingVideo) {
    const relatedPool = openChannelTarget && channelData?.videos.length
      ? channelData.videos
      : activeTab === 'search' && searchResults.length > 0
      ? searchResults
      : filteredHomeVideos;

    return (
      <YouTubeMediaWrapper
        video={watchingVideo}
        relatedVideos={relatedPool}
        isLiked={likedIdSet.has(watchingVideo.youtube_video_id)}
        isSaved={savedIdSet.has(watchingVideo.youtube_video_id)}
        isSubscribed={subscribedSet.has(watchingVideo.channel_title.toLowerCase())}
        defaultPrivatePlayer={library.settings.privatePlayerDefault}
        darkMode={darkMode}
        onToggleLike={() => handleToggleLike(watchingVideo)}
        onToggleSave={() => handleToggleSave(watchingVideo)}
        onToggleSubscribe={handleToggleSubscribe}
        onOpenChannel={(name) => void openFullChannel({ name })}
        onClose={() => setWatchingVideo(null)}
        onSelectNextVideo={(next) => handleOpenVideo(next)}
      />
    );
  }

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home size={20} strokeWidth={1.85} /> },
    { id: 'shorts', label: 'Shorts', icon: <Zap size={20} strokeWidth={1.85} /> },
    { id: 'channels', label: 'Channels', icon: <Clapperboard size={20} strokeWidth={1.85} /> },
    { id: 'search', label: 'Search', icon: <Search size={20} strokeWidth={1.85} /> },
    { id: 'you', label: 'You', icon: <Library size={20} strokeWidth={1.85} /> },
  ];

  return (
    <div
      className={`min-h-[100dvh] flex flex-col transition-colors ${
        darkMode ? 'bg-[#132E22] text-[#F4F1E8]' : 'bg-[#F4F1E8] text-[#242824]'
      }`}
    >
      <ChildSetupHealthWizard
        open={showSetupWizard}
        onClose={() => setShowSetupWizard(false)}
        pairToken={pairToken}
        policy={cachedPolicy}
        osHealth={osHealth}
        onEnrolled={(token, policy) => {
          setPairToken(token);
          applySignedPolicy(policy);
        }}
        onUpdateHealth={handleUpdateHealth}
      />
      {/* Settings Modal */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-[20px] border p-5 sm:p-6 space-y-5 shadow-2xl ${
              darkMode
                ? 'bg-[#20392E] border-white/15 text-[#F4F1E8]'
                : 'bg-[#FAF8F2] border-[#DCDDD3] text-[#242824]'
            }`}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#DCDDD3]/40">
              <div className="space-y-1">
                <BrambleLogo
                  variant={darkMode ? 'darkSurface' : 'primary'}
                  className="h-9 w-auto"
                />
              </div>
              <button
                type="button"
                aria-label="Close Settings"
                onClick={() => setShowSettingsModal(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#9EAF91]/25 cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Appearance */}
            <div className="space-y-2">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#9EAF91]">
                Appearance
              </h2>
              <div
                className={`rounded-[14px] border p-3.5 flex items-center justify-between gap-3 ${
                  darkMode ? 'bg-[#132E22]/70 border-white/10' : 'bg-white border-[#DCDDD3]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {darkMode ? (
                    <Moon size={18} className="text-[#A7D129]" />
                  ) : (
                    <Sun size={18} className="text-[#20392E]" />
                  )}
                  <div>
                    <p className="text-[14px] font-bold">Theme</p>
                    <p className={`text-[12px] ${darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'}`}>
                      {darkMode ? 'Deep Pine Dark' : 'Warm Ivory Light'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setLibrary((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
                    }))
                  }
                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold cursor-pointer ${
                    darkMode
                      ? 'bg-[#A7D129] text-[#132E22]'
                      : 'bg-[#20392E] text-[#F4F1E8]'
                  }`}
                >
                  {darkMode ? 'Switch to Light' : 'Switch to Dark'}
                </button>
              </div>
            </div>

            {/* Playback */}
            <div className="space-y-2">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#9EAF91]">
                Playback
              </h2>
              <div
                className={`rounded-[14px] border divide-y ${
                  darkMode
                    ? 'bg-[#132E22]/70 border-white/10 divide-white/10'
                    : 'bg-white border-[#DCDDD3] divide-[#DCDDD3]/60'
                }`}
              >
                <label className="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <ShieldCheck
                      size={18}
                      className={darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'}
                    />
                    <div>
                      <p className="text-[14px] font-bold">Privacy-enhanced player</p>
                      <p className={`text-[12px] ${darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'}`}>
                        Open videos in youtube-nocookie mode by default
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={library.settings.privatePlayerDefault}
                    onChange={(e) =>
                      setLibrary((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          privatePlayerDefault: e.target.checked,
                        },
                      }))
                    }
                    className="w-5 h-5 accent-[#20392E] cursor-pointer"
                  />
                </label>

                <label className="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <Zap
                      size={18}
                      className={darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'}
                    />
                    <div>
                      <p className="text-[14px] font-bold">Autoplay Up Next</p>
                      <p className={`text-[12px] ${darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'}`}>
                        Keep suggested videos ready on the watch page
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={library.settings.autoPlayNext}
                    onChange={(e) =>
                      setLibrary((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, autoPlayNext: e.target.checked },
                      }))
                    }
                    className="w-5 h-5 accent-[#20392E] cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* History & Storage */}
            <div className="space-y-2">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#9EAF91]">
                History & Storage
              </h2>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setLibrary((prev) => ({ ...prev, historyVideos: [] }));
                    pushToast('Watch history cleared', 'info');
                  }}
                >
                  <Trash2 size={14} />
                  <span>Clear watch history</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setLibrary((prev) => ({ ...prev, recentSearches: [] }));
                    pushToast('Search history cleared', 'info');
                  }}
                >
                  <Trash2 size={14} />
                  <span>Clear search history</span>
                </Button>
              </div>
            </div>

            {/* Family Pairing Code & OS Mechanism Health Setup Wizard */}
            <div className="space-y-2">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#9EAF91]">
                Device Enrollment &amp; Health
              </h2>
              <div
                className={`rounded-[14px] border p-4 space-y-3 ${
                  darkMode ? 'bg-[#132E22]/70 border-white/10' : 'bg-white border-[#DCDDD3]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[14px] font-bold">
                    <Link2 size={16} className={darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'} />
                    <span>
                      {pairToken
                        ? `Connected${pairedNickname ? ` · ${pairedNickname}` : ''}`
                        : 'Enroll Child Device'}
                    </span>
                  </div>
                  {pairToken && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A7D129]">
                      <Check size={13} />
                      <span>Policy v{cachedPolicy?.policyVersion ?? 1}</span>
                    </span>
                  )}
                </div>

                {!pairToken && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const clean = pairCodeInput.trim().toUpperCase();
                      if (clean.length < 4) return;
                      try {
                        const resp = await fetch(`/api/device/pair?code=${encodeURIComponent(clean)}`);
                        const data = await resp.json();
                        if (!resp.ok || !data?.pairingToken) {
                          throw new Error(data?.error || 'Code not found');
                        }
                        localStorage.setItem('bramble_child_pair_token', data.pairingToken);
                        localStorage.setItem('bramble_kids_pair_token', data.pairingToken);
                        setPairToken(data.pairingToken);
                        setPairCodeInput('');
                        if (data.policy) applySignedPolicy(data.policy);
                        pushToast('Connected device cleanly', 'success');
                      } catch (err: unknown) {
                        pushToast(
                          err instanceof Error ? err.message : 'Could not pair code',
                          'warning'
                        );
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={pairCodeInput}
                      onChange={(e) => setPairCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter 6-char code"
                      className={`flex-1 h-10 px-3 rounded-[10px] border font-mono text-[13px] uppercase ${
                        darkMode
                          ? 'bg-[#20392E] border-white/15 text-[#F4F1E8]'
                          : 'bg-[#FAF8F2] border-[#DCDDD3] text-[#242824]'
                      }`}
                    />
                    <Button type="submit" size="sm" variant="primary">
                      Connect
                    </Button>
                  </form>
                )}

                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setShowSettingsModal(false);
                    setShowSetupWizard(true);
                  }}
                >
                  <ShieldCheck size={14} />
                  <span>Open Setup &amp; OS Health Wizard</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Familiar YouTube-Style Sticky Top Header */}
      <header
        className={`sticky top-0 z-40 h-14 backdrop-blur-xs border-b px-3 sm:px-5 flex items-center justify-between gap-3 ${
          darkMode
            ? 'bg-[#20392E]/95 border-white/10 text-[#F4F1E8]'
            : 'bg-[#FAF8F2]/95 border-[#DCDDD3] text-[#20392E]'
        }`}
      >
        {mobileSearchOpen ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLiveSearch(searchInput);
            }}
            className="flex items-center gap-2 w-full md:hidden"
          >
            <button
              type="button"
              aria-label="Close search"
              onClick={() => setMobileSearchOpen(false)}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#C7D2B7]/35 shrink-0 cursor-pointer"
            >
              <X size={19} />
            </button>
            <input
              type="search"
              autoFocus
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search videos and channels..."
              className="flex-1 h-10 px-4 rounded-full bg-white border border-[#DCDDD3] text-[14px] text-[#242824] placeholder:text-[#536B5E]/70 focus:outline-none focus:border-[#20392E]"
            />
            <button
              type="submit"
              aria-label="Submit search"
              className="w-10 h-10 rounded-full bg-[#20392E] text-[#F4F1E8] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Search size={17} />
            </button>
          </form>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                closeChannelAndFreeSpace();
                setActiveTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#A7D129] rounded-lg"
              aria-label="Bramble Home"
            >
              <BrambleLogo
                variant={darkMode ? 'darkSurface' : 'horizontal'}
                className="h-7 sm:h-8 w-auto"
              />
            </button>

            {/* Centered Desktop YouTube Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runLiveSearch(searchInput);
              }}
              className={`hidden md:flex items-center flex-1 max-w-[540px] mx-4 h-10 rounded-full border overflow-hidden transition-colors ${
                darkMode
                  ? 'bg-[#132E22] border-white/15 focus-within:border-[#A7D129]'
                  : 'bg-white border-[#DCDDD3] focus-within:border-[#20392E]'
              }`}
            >
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search any channel, video, or Short"
                className={`flex-1 h-full pl-4 pr-2 bg-transparent text-[14px] focus:outline-none ${
                  darkMode
                    ? 'text-[#F4F1E8] placeholder:text-[#C7D2B7]/60'
                    : 'text-[#242824] placeholder:text-[#536B5E]/70'
                }`}
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchInput('')}
                  className="p-1.5 mr-1 rounded-full text-[#9EAF91] hover:bg-white/10 cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="submit"
                aria-label="Search YouTube"
                className={`h-full px-5 border-l flex items-center justify-center shrink-0 cursor-pointer ${
                  darkMode
                    ? 'bg-[#20392E] border-white/15 text-[#F4F1E8] hover:bg-[#132E22]'
                    : 'bg-[#FAF8F2] border-[#DCDDD3] text-[#20392E] hover:bg-[#C7D2B7]/40'
                }`}
              >
                <Search size={17} strokeWidth={2} />
              </button>
            </form>

            {/* Right Actions — Pure Kid Media Actions Only (Zero Parent Portal) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                aria-label="Search"
                onClick={() => setMobileSearchOpen(true)}
                className="md:hidden w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#C7D2B7]/25 cursor-pointer"
              >
                <Search size={19} strokeWidth={2} />
              </button>

              <button
                type="button"
                aria-label="Settings"
                title="Settings"
                onClick={() => setShowSettingsModal(true)}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  darkMode
                    ? 'text-[#F4F1E8] hover:bg-white/10'
                    : 'text-[#20392E] hover:bg-[#C7D2B7]/35'
                }`}
              >
                <Settings size={19} strokeWidth={1.9} />
              </button>

              <button
                type="button"
                aria-label="Your library"
                onClick={() => {
                  closeChannelAndFreeSpace();
                  setActiveTab('you');
                }}
                className="rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[#A7D129]"
              >
                <Avatar initials="ME" tone="forest" size="sm" />
              </button>
            </div>
          </>
        )}
      </header>

      {/* Main Workspace: Desktop Left Rail + Scrolling Feed */}
      <div className="flex-1 flex min-w-0">
        {/* Desktop Navigation Rail */}
        <aside
          className={`hidden md:flex flex-col w-[76px] lg:w-[216px] shrink-0 border-r px-2 lg:px-3 py-3 sticky top-14 h-[calc(100dvh-56px)] ${
            darkMode ? 'border-white/10 bg-[#20392E]/70' : 'border-[#DCDDD3] bg-[#FAF8F2]'
          }`}
        >
          <nav className="space-y-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = !openChannelTarget && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    closeChannelAndFreeSpace();
                    setActiveTab(item.id);
                  }}
                  className={`w-full flex flex-col lg:flex-row items-center lg:justify-start justify-center gap-1 lg:gap-3.5 px-2 lg:px-3.5 py-2.5 rounded-[12px] text-[11px] lg:text-[14px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? darkMode
                        ? 'bg-[#A7D129] text-[#132E22]'
                        : 'bg-[#20392E] text-[#F4F1E8]'
                      : darkMode
                      ? 'text-[#C7D2B7] hover:text-white hover:bg-white/10'
                      : 'text-[#536B5E] hover:text-[#20392E] hover:bg-[#C7D2B7]/35'
                  }`}
                >
                  <span className={active && !darkMode ? 'text-[#A7D129]' : ''}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Followed Channels shortcut list with real profile pictures */}
          <div
            className={`hidden lg:block mt-5 pt-4 border-t overflow-y-auto scrollbar-none flex-1 ${
              darkMode ? 'border-white/10' : 'border-[#DCDDD3]'
            }`}
          >
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#9EAF91] mb-2">
              Channels
            </p>
            <div className="space-y-0.5">
              {library.subscribedChannels.slice(0, 8).map((channel) => {
                const isSelected =
                  openChannelTarget?.name.toLowerCase() === channel.toLowerCase();
                return (
                  <button
                    key={channel}
                    type="button"
                    onClick={() => void openFullChannel({ name: channel })}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] text-left transition-colors cursor-pointer ${
                      isSelected
                        ? darkMode
                          ? 'bg-white/15 text-[#A7D129] font-bold'
                          : 'bg-[#C7D2B7]/55 text-[#132E22] font-bold'
                        : darkMode
                        ? 'text-[#F4F1E8] hover:bg-white/10'
                        : 'text-[#242824] hover:bg-[#F4F1E8]'
                    }`}
                  >
                    <ChannelAvatar
                      name={channel}
                      avatarUrl={avatarLookup[channel.toLowerCase()]}
                      size="sm"
                      tone="sage"
                    />
                    <span className="truncate">{channel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className={`mt-2 flex flex-col lg:flex-row items-center lg:justify-start justify-center gap-1 lg:gap-3.5 px-2 lg:px-3.5 py-2.5 rounded-[12px] text-[11px] lg:text-[14px] font-semibold transition-colors cursor-pointer ${
              darkMode
                ? 'text-[#C7D2B7] hover:text-white hover:bg-white/10'
                : 'text-[#536B5E] hover:text-[#20392E] hover:bg-[#C7D2B7]/35'
            }`}
          >
            <Settings size={19} strokeWidth={1.85} />
            <span>Settings</span>
          </button>
        </aside>

        {/* Active View Surface */}
        <main className="flex-1 min-w-0 pb-24 md:pb-10">
          {/* FULL YOUTUBE CHANNEL VIEW (Home / Videos + Load More / Shorts / Live / Playlists) */}
          {openChannelTarget ? (
            <div className="space-y-4">
              {/* Top Close Bar -> explicitly frees channel memory when closed */}
              <div
                className={`sticky top-14 z-30 h-12 px-3 sm:px-6 border-b flex items-center justify-between gap-2 backdrop-blur-xs ${
                  darkMode
                    ? 'bg-[#132E22]/95 border-white/10 text-[#F4F1E8]'
                    : 'bg-[#FAF8F2]/95 border-[#DCDDD3] text-[#20392E]'
                }`}
              >
                <button
                  type="button"
                  onClick={closeChannelAndFreeSpace}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] hover:bg-[#9EAF91]/25 text-[13px] font-bold cursor-pointer"
                >
                  <ChevronLeft size={18} />
                  <span>Close channel</span>
                </button>

                <span className="text-[13px] font-bold truncate">
                  {channelData?.name || openChannelTarget.name}
                </span>

                <button
                  type="button"
                  onClick={() => void openFullChannel(openChannelTarget)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] hover:bg-[#9EAF91]/25 text-[12px] font-semibold cursor-pointer"
                  title="Reload channel"
                >
                  <RefreshCw size={14} />
                  <span className="hidden sm:inline">Reload</span>
                </button>
              </div>

              {channelLoading ? (
                <div className="space-y-5 pt-2">
                  <div className="mx-3 sm:mx-6 h-32 sm:h-44 rounded-[16px] bg-[#9EAF91]/25 animate-pulse" />
                  <div className="px-4 sm:px-6 flex items-center gap-4 animate-pulse">
                    <div className="w-16 h-16 rounded-full bg-[#9EAF91]/30" />
                    <div className="space-y-2 flex-1 max-w-sm">
                      <div className="h-5 w-48 rounded bg-[#9EAF91]/30" />
                      <div className="h-3.5 w-64 rounded bg-[#9EAF91]/20" />
                    </div>
                  </div>
                  <VideoGridSkeleton count={8} />
                </div>
              ) : channelError || !channelData ? (
                <div className="px-4 sm:px-6 max-w-lg mx-auto pt-8">
                  <ErrorState
                    title="Could not load channel"
                    description={channelError || 'Channel unavailable right now.'}
                    onRetry={() => void openFullChannel(openChannelTarget)}
                  />
                </div>
              ) : (
                <>
                  {/* Channel Banner */}
                  {channelData.banner_url && (
                    <div className="px-0 sm:px-4 lg:px-6">
                      <div className="w-full aspect-[6/1] min-h-[96px] max-h-[210px] sm:rounded-[16px] overflow-hidden bg-[#20392E]">
                        <img
                          src={channelData.banner_url}
                          alt={`${channelData.name} banner`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  )}

                  {/* Channel Identity Row */}
                  <div className="px-4 sm:px-6 pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <ChannelAvatar
                        name={channelData.name}
                        avatarUrl={channelData.avatar_url}
                        size="xl"
                        tone="forest"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <h1
                          className={`text-[20px] sm:text-[24px] font-bold truncate ${
                            darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                          }`}
                        >
                          {channelData.name}
                        </h1>
                        <p
                          className={`text-[13px] font-medium truncate ${
                            darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                          }`}
                        >
                          {channelData.handle ? `${channelData.handle} · ` : ''}
                          {channelData.subscribers}
                        </p>
                        {channelData.description && (
                          <p
                            className={`text-[12px] line-clamp-2 max-w-2xl ${
                              darkMode ? 'text-[#C7D2B7]/85' : 'text-[#536B5E]'
                            }`}
                          >
                            {channelData.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleSubscribe(channelData.name)}
                      className={`h-10 px-5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 self-start sm:self-center ${
                        subscribedSet.has(channelData.name.toLowerCase())
                          ? 'bg-[#C7D2B7]/80 text-[#132E22]'
                          : darkMode
                          ? 'bg-[#A7D129] text-[#132E22]'
                          : 'bg-[#20392E] text-[#F4F1E8]'
                      }`}
                    >
                      {subscribedSet.has(channelData.name.toLowerCase()) ? (
                        <>
                          <Check size={15} strokeWidth={2.4} />
                          <span>Subscribed</span>
                        </>
                      ) : (
                        <>
                          <UserPlus size={15} />
                          <span>Subscribe</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* YouTube Channel Tabs: Home | Videos | Shorts | Live | Playlists */}
                  <div
                    className={`border-b px-3 sm:px-6 flex items-center gap-1 overflow-x-auto scrollbar-none ${
                      darkMode ? 'border-white/10' : 'border-[#DCDDD3]'
                    }`}
                  >
                    {(
                      [
                        { id: 'home', label: 'Home' },
                        { id: 'videos', label: `Videos (${channelData.videos.length})` },
                        { id: 'shorts', label: `Shorts (${channelData.shorts.length})` },
                        { id: 'live', label: `Live (${channelData.live_streams.length})` },
                        { id: 'playlists', label: `Playlists (${channelData.playlists.length})` },
                      ] as { id: ChannelTab; label: string }[]
                    ).map((t) => {
                      const active = channelSubTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setChannelSubTab(t.id);
                            if (t.id !== 'playlists') {
                              setActivePlaylist(null);
                              setPlaylistVideos([]);
                            }
                          }}
                          className={`px-3.5 py-2.5 text-[13px] font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                            active
                              ? darkMode
                                ? 'border-[#A7D129] text-[#A7D129]'
                                : 'border-[#20392E] text-[#20392E]'
                              : darkMode
                              ? 'border-transparent text-[#C7D2B7] hover:text-white'
                              : 'border-transparent text-[#536B5E] hover:text-[#20392E]'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* CHANNEL SUB-TAB: HOME (Overview of Videos + Shorts + Live + Playlists) */}
                  {channelSubTab === 'home' && (
                    <div className="space-y-8 pt-2">
                      {channelData.videos.length > 0 && (
                        <section className="space-y-3">
                          <div className="px-4 sm:px-6 flex items-center justify-between">
                            <h2
                              className={`text-[16px] font-bold ${
                                darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                              }`}
                            >
                              Videos
                            </h2>
                            <button
                              type="button"
                              onClick={() => setChannelSubTab('videos')}
                              className={`text-[12px] font-bold cursor-pointer hover:underline ${
                                darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'
                              }`}
                            >
                              View all videos
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6 px-0 sm:px-4 lg:px-6">
                            {channelData.videos.slice(0, 8).map((video) => (
                              <YouTubeStyleCard
                                key={`ch-home-${video.youtube_video_id}`}
                                video={video}
                                isSaved={savedIdSet.has(video.youtube_video_id)}
                                darkMode={darkMode}
                                resolvedAvatarUrl={channelData.avatar_url}
                                onSelect={handleOpenVideo}
                                onToggleSave={handleToggleSave}
                              />
                            ))}
                          </div>
                        </section>
                      )}

                      {channelData.shorts.length > 0 && (
                        <section className="px-3 sm:px-6 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Zap size={16} className="text-[#A7D129]" fill="#A7D129" />
                              <h2
                                className={`text-[16px] font-bold ${
                                  darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                                }`}
                              >
                                Shorts
                              </h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => setChannelSubTab('shorts')}
                              className={`text-[12px] font-bold cursor-pointer hover:underline ${
                                darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'
                              }`}
                            >
                              View all Shorts
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                            {channelData.shorts.slice(0, 6).map((item, idx) => (
                              <ShortPortraitCard
                                key={`ch-home-s-${item.youtube_video_id}`}
                                item={item}
                                darkMode={darkMode}
                                onSelect={() =>
                                  setActiveShortsDeck({ items: channelData.shorts, index: idx })
                                }
                              />
                            ))}
                          </div>
                        </section>
                      )}

                      {channelData.live_streams.length > 0 && (
                        <section className="space-y-3">
                          <div className="px-4 sm:px-6 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Radio size={16} className="text-[#A7D129]" />
                              <h2
                                className={`text-[16px] font-bold ${
                                  darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                                }`}
                              >
                                Live &amp; Past Streams
                              </h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => setChannelSubTab('live')}
                              className={`text-[12px] font-bold cursor-pointer hover:underline ${
                                darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'
                              }`}
                            >
                              View all Live
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 px-0 sm:px-4 lg:px-6">
                            {channelData.live_streams.slice(0, 4).map((video) => (
                              <YouTubeStyleCard
                                key={`ch-home-live-${video.youtube_video_id}`}
                                video={video}
                                isSaved={savedIdSet.has(video.youtube_video_id)}
                                darkMode={darkMode}
                                resolvedAvatarUrl={channelData.avatar_url}
                                onSelect={handleOpenVideo}
                                onToggleSave={handleToggleSave}
                              />
                            ))}
                          </div>
                        </section>
                      )}

                      {channelData.playlists.length > 0 && (
                        <section className="px-3 sm:px-6 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <ListVideo size={16} />
                              <h2
                                className={`text-[16px] font-bold ${
                                  darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                                }`}
                              >
                                Created Playlists
                              </h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => setChannelSubTab('playlists')}
                              className={`text-[12px] font-bold cursor-pointer hover:underline ${
                                darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'
                              }`}
                            >
                              View all Playlists
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {channelData.playlists.slice(0, 4).map((pl) => (
                              <button
                                key={pl.playlist_id}
                                type="button"
                                onClick={() => {
                                  setChannelSubTab('playlists');
                                  void handleOpenPlaylist(pl);
                                }}
                                className="group text-left cursor-pointer space-y-2"
                              >
                                <div className="relative aspect-video rounded-[12px] overflow-hidden bg-[#132E22]">
                                  {pl.thumbnail_url ? (
                                    <img
                                      src={pl.thumbnail_url}
                                      alt={pl.title}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-[#C7D2B7]/70">
                                      <ListVideo size={28} />
                                    </div>
                                  )}
                                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-[#132E22]/90 text-[#F4F1E8] text-[11px] font-bold inline-flex items-center gap-1">
                                    <ListVideo size={12} />
                                    <span>{pl.video_count_label}</span>
                                  </span>
                                </div>
                                <p
                                  className={`text-[14px] font-bold line-clamp-2 ${
                                    darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                                  }`}
                                >
                                  {pl.title}
                                </p>
                              </button>
                            ))}
                          </div>
                        </section>
                      )}
                    </div>
                  )}

                  {/* CHANNEL SUB-TAB: ALL VIDEOS + LOAD MORE */}
                  {channelSubTab === 'videos' && (
                    <div className="space-y-6 pt-2">
                      {channelData.videos.length === 0 ? (
                        <div className="px-4 sm:px-6 max-w-lg mx-auto">
                          <EmptyState
                            title="No videos uploaded"
                            description="This channel has no public regular videos right now."
                          />
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6 px-0 sm:px-4 lg:px-6">
                            {channelData.videos.map((video) => (
                              <YouTubeStyleCard
                                key={`ch-vid-${video.youtube_video_id}`}
                                video={video}
                                isSaved={savedIdSet.has(video.youtube_video_id)}
                                darkMode={darkMode}
                                resolvedAvatarUrl={channelData.avatar_url}
                                onSelect={handleOpenVideo}
                                onToggleSave={handleToggleSave}
                              />
                            ))}
                          </div>
                          {channelData.videos_continuation && (
                            <div className="flex justify-center py-6">
                              {loadingMoreKind === 'videos' ? (
                                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#9EAF91]">
                                  <RefreshCw size={17} className="animate-spin text-[#A7D129]" />
                                  <span>Loading more videos...</span>
                                </div>
                              ) : (
                                <div
                                  ref={(node) => {
                                    if (!node) return;
                                    const observer = new IntersectionObserver((entries) => {
                                      if (entries[0].isIntersecting && !loadingMoreKind) {
                                        void handleLoadMoreChannelItems('videos');
                                      }
                                    }, { rootMargin: '300px' });
                                    observer.observe(node);
                                  }}
                                  className="h-10 w-full"
                                />
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* CHANNEL SUB-TAB: ALL SHORTS + INFINITE SCROLL */}
                  {channelSubTab === 'shorts' && (
                    <div className="px-3 sm:px-6 space-y-6 pt-2">
                      {channelData.shorts.length === 0 ? (
                        <EmptyState
                          icon={<Zap size={20} />}
                          title="No Shorts on this channel"
                          description="Check Videos or Playlists for more from this creator."
                        />
                      ) : (
                        <>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                            {channelData.shorts.map((item, idx) => (
                              <ShortPortraitCard
                                key={`ch-sh-${item.youtube_video_id}`}
                                item={item}
                                darkMode={darkMode}
                                onSelect={() =>
                                  setActiveShortsDeck({ items: channelData.shorts, index: idx })
                                }
                              />
                            ))}
                          </div>
                          {channelData.shorts_continuation && (
                            <div className="flex justify-center py-6">
                              {loadingMoreKind === 'shorts' ? (
                                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#9EAF91]">
                                  <RefreshCw size={17} className="animate-spin text-[#A7D129]" />
                                  <span>Loading more Shorts...</span>
                                </div>
                              ) : (
                                <div
                                  ref={(node) => {
                                    if (!node) return;
                                    const observer = new IntersectionObserver((entries) => {
                                      if (entries[0].isIntersecting && !loadingMoreKind) {
                                        void handleLoadMoreChannelItems('shorts');
                                      }
                                    }, { rootMargin: '300px' });
                                    observer.observe(node);
                                  }}
                                  className="h-10 w-full"
                                />
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* CHANNEL SUB-TAB: LIVE & PAST STREAMS + INFINITE SCROLL */}
                  {channelSubTab === 'live' && (
                    <div className="space-y-6 pt-2">
                      {channelData.live_streams.length === 0 ? (
                        <div className="px-4 sm:px-6 max-w-lg mx-auto">
                          <EmptyState
                            icon={<Radio size={20} />}
                            title="No live streams found"
                            description="This channel doesn't have any active or archived live streams."
                          />
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6 px-0 sm:px-4 lg:px-6">
                            {channelData.live_streams.map((video) => (
                              <YouTubeStyleCard
                                key={`ch-live-${video.youtube_video_id}`}
                                video={video}
                                isSaved={savedIdSet.has(video.youtube_video_id)}
                                darkMode={darkMode}
                                resolvedAvatarUrl={channelData.avatar_url}
                                onSelect={handleOpenVideo}
                                onToggleSave={handleToggleSave}
                              />
                            ))}
                          </div>
                          {channelData.live_continuation && (
                            <div className="flex justify-center py-6">
                              {loadingMoreKind === 'live' ? (
                                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#9EAF91]">
                                  <RefreshCw size={17} className="animate-spin text-[#A7D129]" />
                                  <span>Loading more streams...</span>
                                </div>
                              ) : (
                                <div
                                  ref={(node) => {
                                    if (!node) return;
                                    const observer = new IntersectionObserver((entries) => {
                                      if (entries[0].isIntersecting && !loadingMoreKind) {
                                        void handleLoadMoreChannelItems('live');
                                      }
                                    }, { rootMargin: '300px' });
                                    observer.observe(node);
                                  }}
                                  className="h-10 w-full"
                                />
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* CHANNEL SUB-TAB: PLAYLISTS + INDIVIDUAL PLAYLIST VIDEOS VIEWER */}
                  {channelSubTab === 'playlists' && (
                    <div className="px-3 sm:px-6 pt-2 space-y-5">
                      {activePlaylist ? (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setActivePlaylist(null);
                                setPlaylistVideos([]);
                              }}
                              className="inline-flex items-center gap-1.5 text-[13px] font-bold cursor-pointer hover:underline"
                            >
                              <ChevronLeft size={17} />
                              <span>Back to playlists</span>
                            </button>
                            <span className="text-[12px] font-semibold text-[#9EAF91]">
                              {activePlaylist.video_count_label}
                            </span>
                          </div>
                          <h2
                            className={`text-[18px] font-bold ${
                              darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                            }`}
                          >
                            {activePlaylist.title}
                          </h2>
                          {playlistLoading ? (
                            <VideoGridSkeleton count={8} />
                          ) : playlistVideos.length === 0 ? (
                            <EmptyState
                              icon={<ListVideo size={20} />}
                              title="No playable videos in this playlist"
                              description="Pick another playlist on this channel."
                            />
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
                              {playlistVideos.map((video) => (
                                <YouTubeStyleCard
                                  key={`plv-${video.youtube_video_id}`}
                                  video={video}
                                  isSaved={savedIdSet.has(video.youtube_video_id)}
                                  darkMode={darkMode}
                                  resolvedAvatarUrl={channelData.avatar_url}
                                  onSelect={handleOpenVideo}
                                  onToggleSave={handleToggleSave}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      ) : channelData.playlists.length === 0 ? (
                        <EmptyState
                          icon={<ListVideo size={20} />}
                          title="No public playlists found"
                          description="Switch to Videos or Shorts to watch uploads from this channel."
                        />
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                          {channelData.playlists.map((pl) => (
                            <button
                              key={pl.playlist_id}
                              type="button"
                              onClick={() => void handleOpenPlaylist(pl)}
                              className="group text-left cursor-pointer space-y-2"
                            >
                              <div className="relative aspect-video rounded-[12px] overflow-hidden bg-[#132E22]">
                                {pl.thumbnail_url ? (
                                  <img
                                    src={pl.thumbnail_url}
                                    alt={pl.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#C7D2B7]/70">
                                    <ListVideo size={28} />
                                  </div>
                                )}
                                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-[#132E22]/90 text-[#F4F1E8] text-[11px] font-bold inline-flex items-center gap-1">
                                  <ListVideo size={12} />
                                  <span>{pl.video_count_label}</span>
                                </span>
                              </div>
                              <p
                                className={`text-[14px] font-bold line-clamp-2 ${
                                  darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                                }`}
                              >
                                {pl.title}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              {/* TAB 1: HOME */}
              {activeTab === 'home' && (
                <div>
                  <div
                    className={`sticky top-14 z-20 backdrop-blur-xs border-b px-3 sm:px-4 lg:px-6 py-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none ${
                      darkMode
                        ? 'bg-[#132E22]/95 border-white/10'
                        : 'bg-[#F4F1E8]/95 border-[#DCDDD3]/80'
                    }`}
                  >
                    {HOME_CATEGORIES.map((category) => {
                      const active = activeCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setActiveCategory(category)}
                          className={`px-3.5 py-1.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? darkMode
                                ? 'bg-[#A7D129] text-[#132E22]'
                                : 'bg-[#20392E] text-[#F4F1E8]'
                              : darkMode
                              ? 'bg-[#20392E] border border-white/10 text-[#F4F1E8] hover:bg-[#20392E]/80'
                              : 'bg-white border border-[#DCDDD3] text-[#242824] hover:bg-[#C7D2B7]/35'
                          }`}
                        >
                          {category}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-3 sm:pt-5 space-y-7">
                    {homeLoading && homeVideos.length === 0 ? (
                      <VideoGridSkeleton count={8} />
                    ) : homeError && homeVideos.length === 0 ? (
                      <div className="px-4 sm:px-6 max-w-lg mx-auto pt-6">
                        <ErrorState
                          title="Could not load YouTube feed"
                          description={homeError}
                          onRetry={() => void loadHomeFeed(activeCategory)}
                        />
                      </div>
                    ) : homeVideos.length === 0 ? (
                      <div className="px-4 sm:px-6 max-w-lg mx-auto pt-6">
                        <EmptyState
                          title="No videos loaded"
                          description="Tap refresh to load the latest videos."
                          action={
                            <Button onClick={() => void loadHomeFeed(activeCategory)}>
                              <RefreshCw size={15} />
                              <span>Refresh</span>
                            </Button>
                          }
                        />
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {filteredHomeShorts.length > 0 && (
                          <section className="px-0 sm:px-4 lg:px-6 space-y-3">
                            <div className="px-3 sm:px-0 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="w-7 h-7 rounded-[8px] bg-[#20392E] text-[#A7D129] flex items-center justify-center">
                                  <Zap size={15} fill="#A7D129" />
                                </span>
                                <h2
                                  className={`text-[17px] font-bold ${
                                    darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                                  }`}
                                >
                                  Shorts
                                </h2>
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveTab('shorts')}
                                className={`text-[12px] font-bold cursor-pointer hover:underline ${
                                  darkMode ? 'text-[#A7D129]' : 'text-[#20392E]'
                                }`}
                              >
                                View all Shorts
                              </button>
                            </div>

                            <div className="flex gap-3 overflow-x-auto scrollbar-none px-3 sm:px-0 pb-1 flex-row-reverse justify-end">
                              {filteredHomeShorts.map((item, idx) => (
                                <div key={item.id || item.youtube_video_id} className="w-[140px] sm:w-[160px] shrink-0">
                                  <ShortPortraitCard
                                    item={item}
                                    darkMode={darkMode}
                                    onSelect={() =>
                                      setActiveShortsDeck({ items: filteredHomeShorts, index: idx })
                                    }
                                  />
                                </div>
                              ))}
                            </div>
                          </section>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6 px-0 sm:px-4 lg:px-6">
                          {filteredHomeVideos.map((video) => (
                            <YouTubeStyleCard
                              key={video.id || video.youtube_video_id}
                              video={video}
                              isSaved={savedIdSet.has(video.youtube_video_id)}
                              darkMode={darkMode}
                              resolvedAvatarUrl={avatarLookup[video.channel_title.toLowerCase()]}
                              onSelect={handleOpenVideo}
                              onOpenChannel={(name, id) =>
                                void openFullChannel({ name, channelId: id })
                              }
                              onToggleSave={handleToggleSave}
                            />
                          ))}
                        </div>

                        {/* Smooth auto-loading sentinel for Home feed (does not collapse height or reset scroll) */}
                        <div
                          ref={(node) => {
                            if (!node) return;
                            const observer = new IntersectionObserver(
                              (entries) => {
                                if (entries[0].isIntersecting) {
                                  void loadMoreHomeVideos();
                                }
                              },
                              { rootMargin: '600px' }
                            );
                            observer.observe(node);
                          }}
                          className="h-16 w-full flex items-center justify-center text-[#9EAF91] text-[13px] font-medium py-4"
                        >
                          {homeLoadingMore && (
                            <div className="flex items-center gap-2">
                              <RefreshCw size={17} className="animate-spin text-[#A7D129]" />
                              <span>Loading more videos...</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: SHORTS */}
              {activeTab === 'shorts' && (
                <div>
                  <div
                    className={`sticky top-14 z-20 backdrop-blur-xs border-b px-3 sm:px-4 lg:px-6 py-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none ${
                      darkMode
                        ? 'bg-[#132E22]/95 border-white/10'
                        : 'bg-[#F4F1E8]/95 border-[#DCDDD3]/80'
                    }`}
                  >
                    {HOME_CATEGORIES.map((category) => {
                      const active = activeCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setActiveCategory(category)}
                          className={`px-3.5 py-1.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? darkMode
                                ? 'bg-[#A7D129] text-[#132E22]'
                                : 'bg-[#20392E] text-[#F4F1E8]'
                              : darkMode
                              ? 'bg-[#20392E] border border-white/10 text-[#F4F1E8]'
                              : 'bg-white border border-[#DCDDD3] text-[#242824]'
                          }`}
                        >
                          {category}
                        </button>
                      );
                    })}
                  </div>

                  <div className="px-3 sm:px-4 lg:px-6 pt-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-[8px] bg-[#20392E] text-[#A7D129] flex items-center justify-center">
                          <Zap size={15} fill="#A7D129" />
                        </span>
                        <h1
                          className={`text-[18px] font-bold ${
                            darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                          }`}
                        >
                          YouTube Shorts
                        </h1>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadShortsFeed(activeCategory)}
                        className={`text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                        }`}
                      >
                        <RefreshCw size={13} />
                        <span>Refresh</span>
                      </button>
                    </div>

                    {shortsLoading && filteredShortsFeed.length === 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                        {Array.from({ length: 10 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="aspect-[9/16] rounded-[12px] bg-[#9EAF91]/25 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : filteredShortsFeed.length === 0 ? (
                      <EmptyState
                        icon={<Zap size={20} />}
                        title="No Shorts loaded right now"
                        description="Tap Refresh or switch category to load fresh Shorts."
                      />
                    ) : (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                          {filteredShortsFeed.map((item, idx) => (
                            <ShortPortraitCard
                              key={item.id || item.youtube_video_id}
                              item={item}
                              darkMode={darkMode}
                              onSelect={() => setActiveShortsDeck({ items: filteredShortsFeed, index: idx })}
                            />
                          ))}
                        </div>

                        {/* Smooth auto-loading sentinel for Shorts tab */}
                        <div
                          ref={(node) => {
                            if (!node) return;
                            const observer = new IntersectionObserver(
                              (entries) => {
                                if (entries[0].isIntersecting) {
                                  void loadMoreShortsFeed();
                                }
                              },
                              { rootMargin: '600px' }
                            );
                            observer.observe(node);
                          }}
                          className="h-16 w-full flex items-center justify-center text-[#9EAF91] text-[13px] font-medium py-4"
                        >
                          {shortsLoadingMore && (
                            <div className="flex items-center gap-2">
                              <RefreshCw size={17} className="animate-spin text-[#A7D129]" />
                              <span>Loading more Shorts...</span>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: CHANNELS DIRECTORY (Lean list; opening any channel loads all videos/shorts/live/playlists fresh) */}
              {activeTab === 'channels' && (
                <div className="px-3 sm:px-6 pt-5 space-y-6 max-w-[1360px] mx-auto">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1
                        className={`text-[20px] font-bold ${
                          darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                        }`}
                      >
                        Subscriptions &amp; Channels
                      </h1>
                      <p
                        className={`text-[13px] ${
                          darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                        }`}
                      >
                        Tap any channel to load all its videos, Shorts, Live streams, and playlists.
                        Closing a channel frees memory automatically.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowAddChannel((v) => !v)}
                    >
                      <Plus size={15} />
                      <span>Open or follow channel</span>
                    </Button>
                  </div>

                  {showAddChannel && (
                    <form onSubmit={handleFollowAndOpenChannel} className="flex gap-2 max-w-lg">
                      <input
                        type="text"
                        value={newChannelInput}
                        onChange={(e) => setNewChannelInput(e.target.value)}
                        placeholder="Enter any YouTube channel name or @handle..."
                        className="flex-1 h-10 px-3.5 rounded-[10px] bg-white text-[#242824] border border-[#DCDDD3] text-[14px] focus:outline-none focus:border-[#20392E]"
                      />
                      <Button type="submit" size="md">
                        Open channel
                      </Button>
                    </form>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {library.subscribedChannels.map((channel) => (
                      <div
                        key={channel}
                        className={`rounded-[16px] border p-4 flex items-center justify-between gap-3 transition-colors ${
                          darkMode
                            ? 'bg-[#20392E] border-white/10 hover:border-[#A7D129]'
                            : 'bg-white border-[#DCDDD3] hover:border-[#20392E]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void openFullChannel({ name: channel })}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <ChannelAvatar
                            name={channel}
                            avatarUrl={avatarLookup[channel.toLowerCase()]}
                            size="lg"
                            tone="forest"
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-[15px] font-bold truncate ${
                                darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                              }`}
                            >
                              {channel}
                            </p>
                            <p
                              className={`text-[12px] ${
                                darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                              }`}
                            >
                              Tap to open channel
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => void openFullChannel({ name: channel })}
                          className={`px-3 py-1.5 rounded-full text-[12px] font-bold shrink-0 cursor-pointer ${
                            darkMode
                              ? 'bg-[#A7D129] text-[#132E22]'
                              : 'bg-[#20392E] text-[#F4F1E8]'
                          }`}
                        >
                          Open
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: SEARCH (Returns matching Channels + Shorts + Videos) */}
              {activeTab === 'search' && (
                <div className="px-3 sm:px-6 pt-4 space-y-5 max-w-[1360px] mx-auto">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runLiveSearch(searchInput);
                    }}
                    className="flex items-center gap-2 max-w-2xl"
                  >
                    <div className="relative flex-1">
                      <Search
                        size={17}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#536B5E] pointer-events-none"
                      />
                      <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search any YouTube channel, video, or Short..."
                        className="w-full h-11 pl-10 pr-9 rounded-full bg-white border border-[#DCDDD3] text-[14px] text-[#242824] placeholder:text-[#536B5E]/70 focus:outline-none focus:border-[#20392E]"
                      />
                      {searchInput && (
                        <button
                          type="button"
                          aria-label="Clear search"
                          onClick={() => setSearchInput('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#536B5E] hover:bg-[#F4F1E8] cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                    <Button type="submit" size="md" className="rounded-full h-11 px-5">
                      Search
                    </Button>
                  </form>

                  <div className="space-y-2.5">
                    {library.recentSearches.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[12px] font-semibold flex items-center gap-1 mr-1 ${
                            darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                          }`}
                        >
                          <Clock size={13} />
                          Recent:
                        </span>
                        {library.recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => void runLiveSearch(term)}
                            className="px-3 py-1 rounded-full bg-white border border-[#DCDDD3] text-[12px] font-medium text-[#242824] hover:border-[#20392E] cursor-pointer"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
                      {QUICK_TOPICS.map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => void runLiveSearch(topic)}
                          className={`px-3.5 py-1.5 rounded-[10px] text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            darkMode
                              ? 'bg-[#20392E] text-[#A7D129] hover:bg-[#20392E]/80'
                              : 'bg-[#C7D2B7]/45 text-[#132E22] hover:bg-[#C7D2B7]'
                          }`}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>

                  {searchLoading ? (
                    <VideoGridSkeleton count={8} />
                  ) : searchError ? (
                    <ErrorState
                      title="Search didn’t complete"
                      description={searchError}
                      onRetry={() => void runLiveSearch(activeSearchQuery)}
                    />
                  ) : searchUnavailable ? (
                    <EmptyState
                      icon={<Search size={20} />}
                      title="No results for this search"
                      description="Try another topic, creator name, or sport highlight."
                    />
                  ) : activeSearchQuery &&
                    searchChannels.length === 0 &&
                    searchResults.length === 0 &&
                    searchShorts.length === 0 ? (
                    <EmptyState
                      icon={<Search size={20} />}
                      title={`No videos or channels found for "${activeSearchQuery}"`}
                      description="Try a shorter keyword or pick one of the topics above."
                    />
                  ) : activeSearchQuery ? (
                    <div className="space-y-6">
                      {/* Matching YouTube Channels (Open full channel with Videos, Shorts, Live, Playlists) */}
                      {searchChannels.length > 0 && (
                        <section className="space-y-2.5">
                          <h2
                            className={`text-[15px] font-bold ${
                              darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                            }`}
                          >
                            Channels
                          </h2>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {searchChannels.map((ch) => (
                              <div
                                key={ch.channel_id || ch.name}
                                className={`rounded-[14px] border p-3.5 flex items-center justify-between gap-3 ${
                                  darkMode
                                    ? 'bg-[#20392E] border-white/10'
                                    : 'bg-white border-[#DCDDD3]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    void openFullChannel({
                                      name: ch.name,
                                      handle: ch.handle,
                                      channelId: ch.channel_id,
                                    })
                                  }
                                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <ChannelAvatar
                                    name={ch.name}
                                    avatarUrl={ch.avatar_url}
                                    size="lg"
                                    tone="forest"
                                  />
                                  <div className="min-w-0">
                                    <p
                                      className={`text-[15px] font-bold truncate ${
                                        darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                                      }`}
                                    >
                                      {ch.name}
                                    </p>
                                    <p
                                      className={`text-[12px] truncate ${
                                        darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                                      }`}
                                    >
                                      {ch.handle ? `${ch.handle} · ` : ''}
                                      {ch.subscribers}
                                    </p>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void openFullChannel({
                                      name: ch.name,
                                      handle: ch.handle,
                                      channelId: ch.channel_id,
                                    })
                                  }
                                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold shrink-0 cursor-pointer ${
                                    darkMode
                                      ? 'bg-[#A7D129] text-[#132E22]'
                                      : 'bg-[#20392E] text-[#F4F1E8]'
                                  }`}
                                >
                                  View channel
                                </button>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {searchShorts.length > 0 && (
                        <section className="space-y-3">
                          <div className="flex items-center gap-2">
                            <Zap size={16} className="text-[#A7D129]" fill="#A7D129" />
                            <h2
                              className={`text-[15px] font-bold ${
                                darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                              }`}
                            >
                              Shorts for “{activeSearchQuery}”
                            </h2>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                            {searchShorts.slice(0, 5).map((item, idx) => (
                              <ShortPortraitCard
                                key={item.id || item.youtube_video_id}
                                item={item}
                                darkMode={darkMode}
                                onSelect={() =>
                                  setActiveShortsDeck({ items: searchShorts, index: idx })
                                }
                              />
                            ))}
                          </div>
                        </section>
                      )}

                      <div className="space-y-3">
                        <p
                          className={`text-[13px] font-semibold ${
                            darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                          }`}
                        >
                          Videos for “{activeSearchQuery}”
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
                          {searchResults.map((video) => (
                            <YouTubeStyleCard
                              key={video.id || video.youtube_video_id}
                              video={video}
                              isSaved={savedIdSet.has(video.youtube_video_id)}
                              darkMode={darkMode}
                              resolvedAvatarUrl={avatarLookup[video.channel_title.toLowerCase()]}
                              onSelect={handleOpenVideo}
                              onOpenChannel={(name, id) =>
                                void openFullChannel({ name, channelId: id })
                              }
                              onToggleSave={handleToggleSave}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <EmptyState
                      icon={<Search size={20} />}
                      title="Search YouTube on Bramble"
                      description="Find any channel (with all its videos, Shorts, Live streams & Playlists) or search topics."
                    />
                  )}
                </div>
              )}

              {/* TAB 5: YOU */}
              {activeTab === 'you' && (
                <div className="px-4 sm:px-6 pt-5 space-y-8 max-w-[1280px] mx-auto">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-4 border rounded-[16px] p-4 sm:p-5 ${
                      darkMode ? 'bg-[#20392E] border-white/10' : 'bg-white border-[#DCDDD3]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <Avatar initials="ME" tone="forest" size="lg" />
                      <div>
                        <h1
                          className={`text-[18px] font-bold ${
                            darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                          }`}
                        >
                          Your Library
                        </h1>
                        <p
                          className={`text-[13px] tabular-nums ${
                            darkMode ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                          }`}
                        >
                          {library.subscribedChannels.length} channels ·{' '}
                          {library.savedVideos.length} saved · {library.historyVideos.length}{' '}
                          watched
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setShowSettingsModal(true)}
                      >
                        <Settings size={15} />
                        <span>Settings</span>
                      </Button>
                    </div>
                  </div>

                  {/* History Shelf */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2
                        className={`text-[16px] font-bold flex items-center gap-2 ${
                          darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                        }`}
                      >
                        <Clock size={17} />
                        <span>History</span>
                      </h2>
                      {library.historyVideos.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setLibrary((prev) => ({ ...prev, historyVideos: [] }));
                            pushToast('Watch history cleared', 'info');
                          }}
                          className={`text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            darkMode
                              ? 'text-[#C7D2B7] hover:text-white'
                              : 'text-[#536B5E] hover:text-[#20392E]'
                          }`}
                        >
                          <Trash2 size={13} />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>

                    {library.historyVideos.length === 0 ? (
                      <p
                        className={`text-[13px] border rounded-[12px] p-4 ${
                          darkMode
                            ? 'bg-[#20392E] border-white/10 text-[#C7D2B7]'
                            : 'bg-white border-[#DCDDD3] text-[#536B5E]'
                        }`}
                      >
                        Videos you watch will appear here so you can jump right back in.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {library.historyVideos.slice(0, 8).map((video) => (
                          <YouTubeStyleCard
                            key={`hist-${video.youtube_video_id}`}
                            video={video}
                            isSaved={savedIdSet.has(video.youtube_video_id)}
                            darkMode={darkMode}
                            resolvedAvatarUrl={avatarLookup[video.channel_title.toLowerCase()]}
                            onSelect={handleOpenVideo}
                            onOpenChannel={(name, id) =>
                              void openFullChannel({ name, channelId: id })
                            }
                            onToggleSave={handleToggleSave}
                          />
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Watch Later / Saved */}
                  <section className="space-y-3">
                    <h2
                      className={`text-[16px] font-bold flex items-center gap-2 ${
                        darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                      }`}
                    >
                      <Bookmark size={17} />
                      <span>Watch later</span>
                    </h2>
                    {library.savedVideos.length === 0 ? (
                      <p
                        className={`text-[13px] border rounded-[12px] p-4 ${
                          darkMode
                            ? 'bg-[#20392E] border-white/10 text-[#C7D2B7]'
                            : 'bg-white border-[#DCDDD3] text-[#536B5E]'
                        }`}
                      >
                        Tap the bookmark button on any video to save it for later.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {library.savedVideos.map((video) => (
                          <YouTubeStyleCard
                            key={`saved-${video.youtube_video_id}`}
                            video={video}
                            isSaved={true}
                            darkMode={darkMode}
                            resolvedAvatarUrl={avatarLookup[video.channel_title.toLowerCase()]}
                            onSelect={handleOpenVideo}
                            onOpenChannel={(name, id) =>
                              void openFullChannel({ name, channelId: id })
                            }
                            onToggleSave={handleToggleSave}
                          />
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Liked Videos */}
                  {likedVideosList.length > 0 && (
                    <section className="space-y-3">
                      <h2
                        className={`text-[16px] font-bold flex items-center gap-2 ${
                          darkMode ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                        }`}
                      >
                        <ThumbsUp size={17} />
                        <span>Liked videos</span>
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {likedVideosList.map((video) => (
                          <YouTubeStyleCard
                            key={`liked-${video.youtube_video_id}`}
                            video={video}
                            isSaved={savedIdSet.has(video.youtube_video_id)}
                            darkMode={darkMode}
                            resolvedAvatarUrl={avatarLookup[video.channel_title.toLowerCase()]}
                            onSelect={handleOpenVideo}
                            onOpenChannel={(name, id) =>
                              void openFullChannel({ name, channelId: id })
                            }
                            onToggleSave={handleToggleSave}
                          />
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (YouTube 5-Tab Bar) */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] backdrop-blur-xs border-t grid grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)] ${
          darkMode ? 'bg-[#20392E]/95 border-white/10' : 'bg-[#FAF8F2]/95 border-[#DCDDD3]'
        }`}
      >
        {navItems.map((item) => {
          const active = !openChannelTarget && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                closeChannelAndFreeSpace();
                if (item.id === 'shorts' && shortsFeed.length > 0) {
                  setActiveShortsDeck({ items: shortsFeed, index: 0 });
                } else {
                  setActiveTab(item.id);
                }
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                active
                  ? darkMode
                    ? 'text-[#A7D129]'
                    : 'text-[#20392E]'
                  : darkMode
                  ? 'text-[#C7D2B7]'
                  : 'text-[#536B5E]'
              }`}
            >
              <span
                className={`px-3 py-0.5 rounded-full ${
                  active
                    ? darkMode
                      ? 'bg-[#A7D129] text-[#132E22]'
                      : 'bg-[#C7D2B7]/70 text-[#132E22]'
                    : ''
                }`}
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
