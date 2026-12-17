/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble — YouTube-Familiar Video & Shorts Watch Experience
 * - Standard 16:9 Watch Screen with Up Next, real channel profile pictures, Subscribe, Like, Save, Share
 * - Dedicated 9:16 Vertical Shorts Player with Up/Down navigation & Subscribe/Like/Save actions
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Bookmark,
  Check,
  ThumbsUp,
  Share2,
  ShieldCheck,
  Tv,
  Sparkles,
  Maximize2,
  Minimize2,
  BookOpen,
  UserPlus,
  Zap,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Heart,
  RefreshCw,
} from 'lucide-react';
import { THUMBNAIL_BY_CATEGORY } from '../../data/seedData';
import { Avatar, Button, useToast } from '../ui/Primitives';

export interface BrambleVideoItem {
  id: string;
  youtube_video_id: string;
  title: string;
  channel_title: string;
  channel_id?: string;
  channel_avatar_url?: string;
  description: string;
  thumbnail_url: string;
  duration_label?: string;
  duration_minutes: number;
  view_count: string;
  published_text?: string;
  category?: string;
  likes_count?: string;
  is_short?: boolean;
}

export const ChannelAvatar: React.FC<{
  name: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'forest' | 'sage' | 'lime';
  className?: string;
}> = ({ name, avatarUrl, size = 'sm', tone = 'forest', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const sizeClass =
    size === 'xs'
      ? 'w-5 h-5'
      : size === 'sm'
      ? 'w-8 h-8'
      : size === 'md'
      ? 'w-10 h-10'
      : size === 'lg'
      ? 'w-12 h-12'
      : 'w-16 h-16';

  const cleanAvatarUrl = (avatarUrl || '').trim();

  if (cleanAvatarUrl && !imgFailed) {
    return (
      <img
        src={cleanAvatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover bg-[#132E22] shrink-0 ${className}`}
      />
    );
  }

  if (size === 'xl' || size === 'xs') {
    return (
      <div
        className={`${sizeClass} rounded-full bg-[#20392E] text-[#F4F1E8] font-bold flex items-center justify-center uppercase shrink-0 ${
          size === 'xl' ? 'text-[18px]' : 'text-[9px]'
        } ${className}`}
      >
        {(name || 'BR').slice(0, 2)}
      </div>
    );
  }

  return (
    <Avatar
      initials={(name || 'BR').slice(0, 2)}
      tone={tone}
      size={size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm'}
    />
  );
};

interface YouTubeMediaWrapperProps {
  video: BrambleVideoItem;
  relatedVideos?: BrambleVideoItem[];
  isLiked?: boolean;
  isSaved?: boolean;
  isSubscribed?: boolean;
  defaultPrivatePlayer?: boolean;
  darkMode?: boolean;
  onToggleLike?: () => void;
  onToggleSave?: () => void;
  onToggleSubscribe?: (channelTitle: string) => void;
  onOpenChannel?: (channelTitle: string) => void;
  onClose: () => void;
  onSelectNextVideo?: (nextVideo: BrambleVideoItem) => void;
}

const SILENT_BLOCKED_TERMS = ['porn', 'xxx', 'xvideos', 'xnxx', 'pornhub', 'hentai', 'nsfw', 'onlyfans', '18+'];

export const YouTubeMediaWrapper: React.FC<YouTubeMediaWrapperProps> = ({
  video,
  relatedVideos = [],
  isLiked = false,
  isSaved = false,
  isSubscribed = false,
  defaultPrivatePlayer = false,
  darkMode = false,
  onToggleLike,
  onToggleSave,
  onToggleSubscribe,
  onOpenChannel,
  onClose,
  onSelectNextVideo,
}) => {
  const { pushToast } = useToast();
  const [playerMode, setPlayerMode] = useState<'youtube' | 'nocookie' | 'notes'>(
    defaultPrivatePlayer ? 'nocookie' : 'youtube'
  );
  const [isTheater, setIsTheater] = useState(false);
  const [isCinema, setIsCinema] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [fetchedRelated, setFetchedRelated] = useState<BrambleVideoItem[]>([]);

  useEffect(() => {
    setPlayerMode(defaultPrivatePlayer ? 'nocookie' : 'youtube');
  }, [defaultPrivatePlayer, video.youtube_video_id]);

  const isUnavailable = useMemo(() => {
    const text = `${video.title} ${video.description}`.toLowerCase();
    return SILENT_BLOCKED_TERMS.some((term) => text.includes(term));
  }, [video.title, video.description]);

  useEffect(() => {
    setShowFullDesc(false);
    let cancelled = false;
    const query = video.channel_title || video.title.split(' ').slice(0, 4).join(' ');
    fetch(`/api/youtube/search?q=${encodeURIComponent(query)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.results)) {
          setFetchedRelated(data.results);
        }
      })
      .catch(() => {
        // Keep existing relatedVideos if offline
      });
    return () => {
      cancelled = true;
    };
  }, [video.youtube_video_id, video.channel_title, video.title]);

  const upNext = useMemo(() => {
    const seen = new Set<string>([video.youtube_video_id]);
    const list: BrambleVideoItem[] = [];
    for (const candidate of [...fetchedRelated, ...relatedVideos]) {
      if (!candidate.youtube_video_id || seen.has(candidate.youtube_video_id)) continue;
      seen.add(candidate.youtube_video_id);
      list.push(candidate);
      if (list.length >= 12) break;
    }
    return list;
  }, [fetchedRelated, relatedVideos, video.youtube_video_id]);

  const embedDomain =
    playerMode === 'nocookie' ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';
  const embedUrl = `${embedDomain}/embed/${video.youtube_video_id}?autoplay=1&controls=1&rel=0&modestbranding=1&playsinline=1`;

  const fallbackThumb =
    THUMBNAIL_BY_CATEGORY[video.category || 'Science'] || THUMBNAIL_BY_CATEGORY.Science;

  const isDarkSurface = isTheater || darkMode;

  const handleShare = async () => {
    const watchUrl = `https://www.youtube.com/watch?v=${video.youtube_video_id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: video.title,
          text: `${video.title} — ${video.channel_title}`,
          url: watchUrl,
        });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(watchUrl);
        pushToast('Video link copied');
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <>
      {isCinema && (
        <div className="fixed inset-0 z-[70] bg-[#132E22] text-[#F4F1E8] flex flex-col p-3 sm:p-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/10 max-w-6xl mx-auto w-full gap-2">
            <div className="min-w-0">
              <p className="text-[14px] font-bold truncate">{video.title}</p>
              <p className="text-[12px] text-[#C7D2B7] truncate">{video.channel_title}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setIsCinema(false)}>
              <Minimize2 size={14} strokeWidth={1.75} />
              <span>Exit fullscreen</span>
            </Button>
          </div>

          <div className="flex-1 max-w-6xl w-full mx-auto my-3 rounded-[16px] overflow-hidden bg-black flex items-center justify-center">
            <iframe
              key={`cinema-${video.youtube_video_id}-${playerMode}`}
              src={embedUrl}
              title={video.title}
              className="w-full h-full border-0 aspect-video"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </div>
      )}

      <div
        className={`flex flex-col min-h-[100dvh] ${
          isDarkSurface ? 'bg-[#132E22] text-[#F4F1E8]' : 'bg-[#F4F1E8] text-[#242824]'
        }`}
      >
        {/* Top Watch Header */}
        <header
          className={`sticky top-0 z-30 px-3 sm:px-5 h-14 border-b flex items-center justify-between gap-2 shrink-0 ${
            isDarkSurface
              ? 'bg-[#132E22]/95 border-white/10 text-[#F4F1E8]'
              : 'bg-[#FAF8F2]/95 backdrop-blur-xs border-[#DCDDD3] text-[#20392E]'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] inline-flex items-center gap-1 px-2.5 rounded-[10px] text-[13px] font-bold hover:bg-[#C7D2B7]/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronLeft size={18} strokeWidth={2.2} />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center bg-[#F4F1E8] border border-[#DCDDD3] rounded-[10px] p-0.5 text-[11px] sm:text-[12px] font-semibold text-[#242824]">
              <button
                type="button"
                onClick={() => setPlayerMode('youtube')}
                className={`px-2.5 py-1 rounded-[8px] flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  playerMode === 'youtube' ? 'bg-[#20392E] text-[#F4F1E8]' : 'text-[#536B5E]'
                }`}
              >
                <Tv size={13} strokeWidth={1.75} />
                <span>Player</span>
              </button>
              <button
                type="button"
                onClick={() => setPlayerMode('nocookie')}
                className={`px-2.5 py-1 rounded-[8px] flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  playerMode === 'nocookie' ? 'bg-[#20392E] text-[#F4F1E8]' : 'text-[#536B5E]'
                }`}
              >
                <ShieldCheck size={13} strokeWidth={1.75} />
                <span>Private</span>
              </button>
              <button
                type="button"
                onClick={() => setPlayerMode('notes')}
                className={`px-2.5 py-1 rounded-[8px] flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  playerMode === 'notes' ? 'bg-[#20392E] text-[#F4F1E8]' : 'text-[#536B5E]'
                }`}
              >
                <BookOpen size={13} strokeWidth={1.75} />
                <span>Summary</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsTheater(!isTheater)}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 h-8 rounded-[10px] border border-[#DCDDD3] bg-white text-[#242824] text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isTheater ? 'Default view' : 'Theater'}
            </button>
          </div>
        </header>

        {/* Theater Full-Width Video Frame */}
        {isTheater && !isUnavailable && (
          <div className="w-full bg-black h-[56vh] max-h-[540px] shrink-0">
            {playerMode === 'notes' ? (
              <div className="w-full h-full bg-[#132E22] text-[#F4F1E8] p-6 sm:p-10 flex flex-col justify-between overflow-y-auto max-w-5xl mx-auto">
                <div className="flex items-center gap-2 text-[#A7D129] text-[12px] font-bold">
                  <Sparkles size={15} />
                  <span>Video Summary</span>
                </div>
                <div className="space-y-2 my-auto py-3 max-w-2xl">
                  <h2 className="text-[20px] sm:text-[24px] font-bold leading-snug">{video.title}</h2>
                  <p className="text-[14px] text-[#C7D2B7] leading-relaxed">{video.description}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                  <span className="text-[12px] text-[#C7D2B7]">{video.channel_title}</span>
                  <Button size="sm" variant="secondary" onClick={() => setPlayerMode('youtube')}>
                    Watch video
                  </Button>
                </div>
              </div>
            ) : (
              <iframe
                key={`yt-theater-${video.youtube_video_id}-${playerMode}`}
                src={embedUrl}
                title={video.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            )}
          </div>
        )}

        <div className="flex-1 max-w-[1360px] mx-auto w-full lg:px-6 lg:py-5 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] lg:gap-6 items-start">
            {/* Left Primary Column */}
            <div className="min-w-0">
              {!isTheater && (
                <>
                  {isUnavailable ? (
                    <div className="p-8 text-center bg-white border-b lg:border lg:rounded-[14px] border-[#DCDDD3] flex flex-col items-center space-y-3">
                      <Tv size={28} strokeWidth={1.75} className="text-[#536B5E]" />
                      <h2 className="text-[18px] font-bold text-[#20392E]">This video is unavailable</h2>
                      <p className="text-[13px] text-[#536B5E] max-w-sm">
                        Choose another video from Up Next or go back to browse more.
                      </p>
                      <Button onClick={onClose}>Back to Home</Button>
                    </div>
                  ) : (
                    <div className="w-full bg-black aspect-video lg:rounded-[14px] overflow-hidden shadow-xs">
                      {playerMode === 'notes' ? (
                        <div className="w-full h-full bg-[#132E22] text-[#F4F1E8] p-5 sm:p-8 flex flex-col justify-between overflow-y-auto">
                          <div className="flex items-center gap-2 text-[#A7D129] text-[12px] font-bold">
                            <Sparkles size={15} />
                            <span>Video Summary</span>
                          </div>
                          <div className="space-y-2 my-auto py-3 max-w-2xl">
                            <h2 className="text-[18px] sm:text-[22px] font-bold leading-snug">
                              {video.title}
                            </h2>
                            <p className="text-[13px] text-[#C7D2B7] leading-relaxed">
                              {video.description}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                            <span className="text-[12px] text-[#C7D2B7]">{video.channel_title}</span>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setPlayerMode('youtube')}
                            >
                              Watch video
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <iframe
                          key={`yt-${video.youtube_video_id}-${playerMode}`}
                          src={embedUrl}
                          title={video.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                        />
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Video Title + Channel Row + Action Chips */}
              <div className="px-4 sm:px-5 lg:px-0 pt-3.5 space-y-3">
                <h1
                  className={`text-[18px] sm:text-[21px] font-bold leading-snug ${
                    isDarkSurface ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                  }`}
                >
                  {video.title}
                </h1>

                <p
                  className={`text-[13px] tabular-nums ${
                    isDarkSurface ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                  }`}
                >
                  {video.view_count ? `${video.view_count} views` : 'YouTube'}
                  {video.published_text ? ` · ${video.published_text}` : ''}
                  {video.duration_label ? ` · ${video.duration_label}` : ''}
                </p>

                {/* Channel Row with Real Channel Profile Picture + Subscribe */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenChannel?.(video.channel_title)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                    >
                      <ChannelAvatar
                        name={video.channel_title}
                        avatarUrl={video.channel_avatar_url}
                        size="md"
                        tone="forest"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-[14px] font-bold truncate group-hover:underline ${
                            isDarkSurface ? 'text-white' : 'text-[#20392E]'
                          }`}
                        >
                          {video.channel_title}
                        </p>
                        <p
                          className={`text-[12px] ${
                            isDarkSurface ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                          }`}
                        >
                          YouTube Channel
                        </p>
                      </div>
                    </button>

                    {onToggleSubscribe && (
                      <button
                        type="button"
                        onClick={() => onToggleSubscribe(video.channel_title)}
                        className={`ml-1 h-9 px-4 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          isSubscribed
                            ? 'bg-[#C7D2B7]/85 text-[#132E22] hover:bg-[#C7D2B7]'
                            : isDarkSurface
                            ? 'bg-[#A7D129] text-[#132E22] hover:bg-[#97bf23]'
                            : 'bg-[#20392E] text-[#F4F1E8] hover:bg-[#132E22]'
                        }`}
                      >
                        {isSubscribed ? (
                          <>
                            <Check size={14} strokeWidth={2.4} />
                            <span>Subscribed</span>
                          </>
                        ) : (
                          <>
                            <UserPlus size={14} strokeWidth={2} />
                            <span>Subscribe</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Action Pill Strip */}
                  <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5 max-w-full">
                    <button
                      type="button"
                      onClick={() => onToggleLike?.()}
                      className={`h-9 px-3.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isLiked
                          ? 'bg-[#20392E] text-[#F4F1E8] border-[#9EAF91]'
                          : 'bg-white text-[#242824] border-[#DCDDD3] hover:bg-[#FAF8F2]'
                      }`}
                    >
                      <ThumbsUp
                        size={14}
                        strokeWidth={1.9}
                        fill={isLiked ? '#A7D129' : 'none'}
                      />
                      <span>{isLiked ? 'Liked' : video.likes_count || 'Like'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSave?.()}
                      className={`h-9 px-3.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-[#C7D2B7]/85 text-[#132E22] border-[#9EAF91]'
                          : 'bg-white text-[#242824] border-[#DCDDD3] hover:bg-[#FAF8F2]'
                      }`}
                    >
                      <Bookmark
                        size={14}
                        strokeWidth={1.9}
                        fill={isSaved ? 'currentColor' : 'none'}
                      />
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShare}
                      className="h-9 px-3.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 bg-white text-[#242824] border border-[#DCDDD3] hover:bg-[#FAF8F2] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Share2 size={14} strokeWidth={1.9} />
                      <span>Share</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCinema(true)}
                      className="h-9 px-3.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 bg-white text-[#242824] border border-[#DCDDD3] hover:bg-[#FAF8F2] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Maximize2 size={14} strokeWidth={1.9} />
                      <span>Expand</span>
                    </button>
                  </div>
                </div>

                {/* Expandable Description */}
                <button
                  type="button"
                  onClick={() => setShowFullDesc(!showFullDesc)}
                  className={`w-full text-left p-3.5 sm:p-4 rounded-[14px] border cursor-pointer transition-colors ${
                    isDarkSurface
                      ? 'bg-[#20392E] border-white/10 text-[#F4F1E8]'
                      : 'bg-white border-[#DCDDD3] hover:border-[#9EAF91] text-[#242824]'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between text-[12px] font-semibold mb-1 ${
                      isDarkSurface ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                    }`}
                  >
                    <span>Description</span>
                    <span>{showFullDesc ? 'Show less' : '...more'}</span>
                  </div>
                  <p className={`text-[13px] leading-relaxed ${showFullDesc ? '' : 'line-clamp-2'}`}>
                    {video.description || `${video.title} on YouTube.`}
                  </p>
                </button>
              </div>
            </div>

            {/* Right Sidebar: Up Next */}
            <aside className="px-4 sm:px-5 lg:px-0 pt-5 lg:pt-0 space-y-3">
              <h2
                className={`text-[15px] font-bold ${
                  isDarkSurface ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                }`}
              >
                Up next
              </h2>

              <div className="space-y-2.5">
                {upNext.map((next) => (
                  <button
                    key={next.id || next.youtube_video_id}
                    type="button"
                    onClick={() => onSelectNextVideo?.(next)}
                    className={`w-full flex gap-3 p-2 rounded-[12px] border text-left transition-colors cursor-pointer group ${
                      isDarkSurface
                        ? 'bg-[#20392E] border-white/10 hover:border-[#A7D129]'
                        : 'bg-white border-[#DCDDD3] hover:border-[#20392E]'
                    }`}
                  >
                    <div className="relative w-36 h-20 rounded-[8px] overflow-hidden bg-[#132E22] shrink-0">
                      {(next.thumbnail_url ||
                        (next.youtube_video_id
                          ? `https://i.ytimg.com/vi/${next.youtube_video_id}/hqdefault.jpg`
                          : fallbackThumb)) ? (
                        <img
                          src={
                            (next.thumbnail_url || '').trim() ||
                            (next.youtube_video_id
                              ? `https://i.ytimg.com/vi/${next.youtube_video_id}/hqdefault.jpg`
                              : fallbackThumb)
                          }
                          alt={next.title}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            if (fallbackThumb && e.currentTarget.src !== fallbackThumb) {
                              e.currentTarget.src = fallbackThumb;
                            }
                          }}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      ) : null}
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-[#132E22]/90 text-[#F4F1E8] text-[11px] font-mono font-semibold tabular-nums leading-none">
                        {next.duration_label || `${next.duration_minutes}:00`}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 py-0.5">
                      <p
                        className={`text-[13px] font-bold line-clamp-2 leading-snug ${
                          isDarkSurface ? 'text-[#F4F1E8]' : 'text-[#20392E]'
                        }`}
                      >
                        {next.title}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1">
                        {next.channel_avatar_url && (
                          <ChannelAvatar
                            name={next.channel_title}
                            avatarUrl={next.channel_avatar_url}
                            size="xs"
                          />
                        )}
                        <p
                          className={`text-[12px] truncate ${
                            isDarkSurface ? 'text-[#C7D2B7]' : 'text-[#536B5E]'
                          }`}
                        >
                          {next.channel_title}
                        </p>
                      </div>
                      <p
                        className={`text-[11px] truncate tabular-nums mt-0.5 ${
                          isDarkSurface ? 'text-[#C7D2B7]/80' : 'text-[#536B5E]'
                        }`}
                      >
                        {next.view_count ? `${next.view_count} views` : 'YouTube'}
                        {next.published_text ? ` · ${next.published_text}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
};

interface YouTubeShortsPlayerProps {
  shorts: BrambleVideoItem[];
  initialIndex: number;
  likedIds: Set<string>;
  savedIds: Set<string>;
  subscribedSet: Set<string>;
  defaultPrivatePlayer?: boolean;
  onToggleLike: (video: BrambleVideoItem) => void;
  onToggleSave: (video: BrambleVideoItem) => void;
  onToggleSubscribe: (channelTitle: string) => void;
  onClose: () => void;
  onLoadMore?: () => void;
}

export const YouTubeShortsPlayer: React.FC<YouTubeShortsPlayerProps> = ({
  shorts,
  initialIndex,
  likedIds,
  savedIds,
  subscribedSet,
  defaultPrivatePlayer = false,
  onToggleLike,
  onToggleSave,
  onToggleSubscribe,
  onClose,
  onLoadMore,
}) => {
  const { pushToast } = useToast();
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, shorts.length - 1))
  );
  const [privateMode, setPrivateMode] = useState(defaultPrivatePlayer);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showFeedback, setShowFeedback] = useState<{
    type: 'play' | 'pause' | 'like' | 'sound-on' | 'sound-off';
  } | null>(null);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const slideRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const activeIframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const pointerStartRef = React.useRef<{ x: number; y: number; time: number }>({
    x: 0,
    y: 0,
    time: 0,
  });
  const lastTapRef = React.useRef<number>(0);
  const isNavigatingRef = React.useRef<boolean>(false);

  const current = shorts[index];
  const domain = privateMode ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';

  const postIFrameMessage = React.useCallback(
    (iframe: HTMLIFrameElement | null, func: string, args: any[] = []) => {
      if (!iframe?.contentWindow) return;
      try {
        iframe.contentWindow.postMessage(
          JSON.stringify({
            event: 'command',
            func,
            args,
          }),
          '*'
        );
      } catch {
        // Cross-origin catch
      }
    },
    []
  );

  // Jump smoothly to a specific slide
  const goToSlide = React.useCallback(
    (targetIdx: number) => {
      const nextIdx = Math.max(0, Math.min(shorts.length - 1, targetIdx));
      isNavigatingRef.current = true;
      setIndex(nextIdx);

      const targetEl = slideRefs.current[nextIdx];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (containerRef.current) {
        containerRef.current.scrollTo({
          top: nextIdx * containerRef.current.clientHeight,
          behavior: 'smooth',
        });
      }

      setTimeout(() => {
        isNavigatingRef.current = false;
      }, 450);
    },
    [shorts.length]
  );

  // Initial scroll into view on mount
  useEffect(() => {
    if (initialIndex > 0) {
      const timer = setTimeout(() => {
        const targetEl = slideRefs.current[initialIndex];
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'instant', block: 'start' });
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [initialIndex]);

  // Observer tracks which slide is currently in view during native scroll
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idxStr = (entry.target as HTMLElement).dataset.index;
            if (idxStr !== undefined) {
              const newIdx = parseInt(idxStr, 10);
              if (!isNaN(newIdx) && !isNavigatingRef.current) {
                setIndex(newIdx);
              }
            }
          }
        }
      },
      {
        root: container,
        threshold: [0.55, 0.75],
      }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [shorts.length]);

  // Sync active iframe playback on index change
  useEffect(() => {
    setIsPlaying(true);
    const activeFrame = activeIframeRef.current;
    if (activeFrame) {
      postIFrameMessage(activeFrame, isMuted ? 'mute' : 'unMute');
      postIFrameMessage(activeFrame, 'playVideo');
    }

    // Check if we need to request more shorts
    if (onLoadMore && index >= shorts.length - 3) {
      onLoadMore();
    }
  }, [index, shorts.length, onLoadMore, isMuted, postIFrameMessage]);

  // Auto-clear feedback overlay
  useEffect(() => {
    if (!showFeedback) return;
    const timer = setTimeout(() => setShowFeedback(null), 750);
    return () => clearTimeout(timer);
  }, [showFeedback]);

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    const activeFrame = activeIframeRef.current;
    if (activeFrame) {
      postIFrameMessage(activeFrame, nextMuted ? 'mute' : 'unMute');
    }
    setShowFeedback({ type: nextMuted ? 'sound-off' : 'sound-on' });
  };

  const togglePlayPause = () => {
    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);
    const activeFrame = activeIframeRef.current;
    if (activeFrame) {
      postIFrameMessage(activeFrame, nextPlaying ? 'playVideo' : 'pauseVideo');
    }
    setShowFeedback({ type: nextPlaying ? 'play' : 'pause' });
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        goToSlide(index + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        goToSlide(index - 1);
      } else if (e.key === ' ' || e.key === 'p') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [index, shorts.length, isMuted, isPlaying, onClose, goToSlide]);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
    };
  };

  const handlePointerUp = (e: React.PointerEvent, item: BrambleVideoItem) => {
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    const dt = Date.now() - pointerStartRef.current.time;

    // Only treat as tap if pointer moved < 10px and was released in < 350ms
    if (dx < 10 && dy < 10 && dt < 350) {
      const now = Date.now();
      if (now - lastTapRef.current < 320) {
        // Double-tap to Like
        if (!likedIds.has(item.youtube_video_id)) {
          onToggleLike(item);
        }
        setShowFeedback({ type: 'like' });
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
        setTimeout(() => {
          if (Date.now() - lastTapRef.current >= 300 && lastTapRef.current !== 0) {
            togglePlayPause();
            lastTapRef.current = 0;
          }
        }, 300);
      }
    }
  };

  const handleShare = async () => {
    if (!current) return;
    const url = `https://www.youtube.com/shorts/${current.youtube_video_id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: current.title, url });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        pushToast('Short link copied');
      }
    } catch {
      // Cancelled
    }
  };

  if (!current) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-black text-[#F4F1E8] flex flex-col overflow-hidden select-none">
      {/* Top Overlay Header */}
      <header className="absolute top-0 inset-x-0 z-30 h-14 px-3 sm:px-5 flex items-center justify-between bg-gradient-to-b from-black/85 via-black/40 to-transparent shrink-0 pointer-events-none">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-black/60 hover:bg-black/80 text-[13px] font-bold cursor-pointer backdrop-blur-xs pointer-events-auto shadow-md"
        >
          <ChevronLeft size={18} />
          <span>Back</span>
        </button>

        <div className="inline-flex items-center gap-1.5 text-[14px] font-bold bg-black/60 px-3.5 py-1 rounded-full backdrop-blur-xs shadow-md">
          <Zap size={16} className="text-[#A7D129]" fill="#A7D129" />
          <span>Shorts</span>
          <span className="text-[12px] text-[#C7D2B7] font-medium ml-1 tabular-nums">
            {index + 1} / {shorts.length}
          </span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-[9px] text-[12px] font-semibold border cursor-pointer backdrop-blur-xs transition-colors shadow-md ${
              isMuted
                ? 'bg-black/60 text-white/80 border-white/20 hover:bg-black/80'
                : 'bg-[#A7D129] text-[#132E22] border-[#A7D129]'
            }`}
          >
            {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPrivateMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-[9px] text-[12px] font-semibold border cursor-pointer backdrop-blur-xs transition-colors shadow-md ${
              privateMode
                ? 'bg-[#A7D129] text-[#132E22] border-[#A7D129]'
                : 'bg-black/60 text-[#F4F1E8] border-white/20 hover:bg-black/80'
            }`}
          >
            <ShieldCheck size={14} />
            <span className="hidden sm:inline">Private</span>
          </button>
        </div>
      </header>

      {/* Main Vertically Scrollable Fullscreen Shorts Feed with CSS snap */}
      <div
        ref={containerRef}
        className="w-full h-[100dvh] overflow-y-scroll snap-y snap-mandatory scroll-smooth overscroll-none scrollbar-none select-none bg-black"
        style={{ scrollSnapType: 'y mandatory', WebkitOverflowScrolling: 'touch' }}
      >
        {shorts.map((item, idx) => {
          const isCurr = idx === index;
          const itemEmbed = `${domain}/embed/${item.youtube_video_id}?enablejsapi=1&autoplay=1&mute=${isMuted ? 1 : 0}&controls=0&playsinline=1&loop=1&playlist=${item.youtube_video_id}&rel=0&modestbranding=1&iv_load_policy=3`;

          return (
            <div
              key={`${item.youtube_video_id}-${idx}`}
              data-index={idx}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              onPointerDown={handlePointerDown}
              onPointerUp={(e) => handlePointerUp(e, item)}
              className="w-full h-[100dvh] snap-start snap-always shrink-0 relative flex items-center justify-center bg-black overflow-hidden"
            >
              {/* Media Layer: Only mount iframe on the active slide to eliminate double playing */}
              {isCurr ? (
                <iframe
                  ref={activeIframeRef}
                  src={itemEmbed}
                  title={item.title}
                  className="w-full h-full absolute inset-0 border-0 object-cover pointer-events-none"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <img
                  src={item.thumbnail_url || `https://i.ytimg.com/vi/${item.youtube_video_id}/oar2.jpg`}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full absolute inset-0 object-cover"
                />
              )}

              {/* Scrim Gradients for Readable Typography */}
              <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 to-transparent pointer-events-none z-10" />
              <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none z-10" />

              {/* Centered Feedback Popups (Play, Pause, Heart Like, Sound) */}
              {isCurr && showFeedback && (
                <div className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center">
                  {showFeedback.type === 'play' && (
                    <div className="w-16 h-16 rounded-full bg-black/75 backdrop-blur-xs flex items-center justify-center text-white scale-110 shadow-2xl">
                      <Play size={28} fill="currentColor" />
                    </div>
                  )}
                  {showFeedback.type === 'pause' && (
                    <div className="w-16 h-16 rounded-full bg-black/75 backdrop-blur-xs flex items-center justify-center text-white scale-110 shadow-2xl">
                      <Pause size={28} fill="currentColor" />
                    </div>
                  )}
                  {showFeedback.type === 'like' && (
                    <div className="w-20 h-20 rounded-full bg-rose-600/90 backdrop-blur-xs flex items-center justify-center text-white scale-125 shadow-2xl animate-bounce">
                      <Heart size={38} fill="currentColor" />
                    </div>
                  )}
                  {showFeedback.type === 'sound-on' && (
                    <div className="px-4 py-2 rounded-full bg-black/80 backdrop-blur-xs flex items-center gap-2 text-[#A7D129] font-bold text-[13px] shadow-2xl">
                      <Volume2 size={18} />
                      <span>Sound On</span>
                    </div>
                  )}
                  {showFeedback.type === 'sound-off' && (
                    <div className="px-4 py-2 rounded-full bg-black/80 backdrop-blur-xs flex items-center gap-2 text-white/90 font-bold text-[13px] shadow-2xl">
                      <VolumeX size={18} />
                      <span>Muted</span>
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Caption & Channel Details */}
              <div className="absolute bottom-5 left-4 right-16 z-20 flex items-end justify-between gap-3 pointer-events-auto">
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <ChannelAvatar
                      name={item.channel_title}
                      avatarUrl={item.channel_avatar_url}
                      size="sm"
                      tone="sage"
                    />
                    <span className="text-[14px] font-bold text-white drop-shadow-md truncate">
                      {item.channel_title}
                    </span>
                    {item.channel_title && item.channel_title !== 'YouTube Shorts' && (
                      <button
                        type="button"
                        onClick={() => onToggleSubscribe(item.channel_title)}
                        className={`h-7 px-3 rounded-full text-[11px] font-bold shrink-0 cursor-pointer shadow-md transition-colors ${
                          subscribedSet.has(item.channel_title.toLowerCase())
                            ? 'bg-white/20 text-white'
                            : 'bg-[#A7D129] text-[#132E22]'
                        }`}
                      >
                        {subscribedSet.has(item.channel_title.toLowerCase()) ? 'Subscribed' : 'Subscribe'}
                      </button>
                    )}
                  </div>
                  <p className="text-[13px] text-white/95 font-medium line-clamp-2 drop-shadow-md">
                    {item.title}
                  </p>
                </div>
              </div>

              {/* Right Vertical Action Rail */}
              <div className="absolute right-3 bottom-6 z-20 flex flex-col items-center gap-3.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => goToSlide(index - 1)}
                  disabled={index === 0}
                  aria-label="Previous Short"
                  className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-20 flex items-center justify-center cursor-pointer backdrop-blur-xs text-white shadow-md transition-opacity"
                >
                  <ChevronUp size={22} />
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  className="flex flex-col items-center gap-1 cursor-pointer group"
                  aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors backdrop-blur-xs shadow-md ${
                      isMuted
                        ? 'bg-black/60 hover:bg-black/80 text-white'
                        : 'bg-[#A7D129] text-[#132E22]'
                    }`}
                  >
                    {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                  </span>
                  <span className="text-[11px] font-semibold text-white/90 drop-shadow">
                    {isMuted ? 'Muted' : 'Sound'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLike(item)}
                  className="flex flex-col items-center gap-1 cursor-pointer group"
                  aria-label="Like Short"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors backdrop-blur-xs shadow-md ${
                      likedIds.has(item.youtube_video_id)
                        ? 'bg-[#A7D129] text-[#132E22]'
                        : 'bg-black/60 hover:bg-black/80 text-white'
                    }`}
                  >
                    <ThumbsUp size={20} fill={likedIds.has(item.youtube_video_id) ? '#132E22' : 'none'} />
                  </span>
                  <span className="text-[11px] font-semibold text-white/90 drop-shadow">Like</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSave(item)}
                  className="flex flex-col items-center gap-1 cursor-pointer group"
                  aria-label="Save Short"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors backdrop-blur-xs shadow-md ${
                      savedIds.has(item.youtube_video_id)
                        ? 'bg-[#9EAF91] text-[#132E22]'
                        : 'bg-black/60 hover:bg-black/80 text-white'
                    }`}
                  >
                    <Bookmark size={20} fill={savedIds.has(item.youtube_video_id) ? '#132E22' : 'none'} />
                  </span>
                  <span className="text-[11px] font-semibold text-white/90 drop-shadow">Save</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="flex flex-col items-center gap-1 cursor-pointer group"
                  aria-label="Share Short"
                >
                  <span className="w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-xs shadow-md">
                    <Share2 size={20} />
                  </span>
                  <span className="text-[11px] font-semibold text-white/90 drop-shadow">Share</span>
                </button>

                <button
                  type="button"
                  onClick={() => goToSlide(index + 1)}
                  disabled={index >= shorts.length - 1}
                  aria-label="Next Short"
                  className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-20 flex items-center justify-center cursor-pointer backdrop-blur-xs text-white shadow-md transition-opacity"
                >
                  <ChevronDown size={22} />
                </button>
              </div>
            </div>
          );
        })}

        {/* Sentinel loader at the end of the shorts feed */}
        <div className="w-full h-[100dvh] snap-start snap-always shrink-0 relative flex flex-col items-center justify-center bg-black text-center p-6">
          <RefreshCw size={28} className="animate-spin text-[#A7D129] mb-3" />
          <p className="text-[15px] font-bold text-white">Loading more Shorts...</p>
          <p className="text-[12px] text-[#C7D2B7] mt-1">Discovering fresh kid-safe videos</p>
        </div>
      </div>

      {/* Slim progress bar line at the very bottom */}
      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/15 z-30 pointer-events-none">
        <div
          className="h-full bg-[#A7D129] transition-all duration-300 ease-out"
          style={{
            width: `${Math.min(100, Math.max(5, ((index + 1) / Math.max(1, shorts.length)) * 100))}%`,
          }}
        />
      </div>
    </div>
  );
};

