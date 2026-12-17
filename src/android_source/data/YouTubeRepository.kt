package com.bramble.kidsafe.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class YouTubeFeedItem(
    val videoId: String,
    val title: String,
    val channelTitle: String,
    val channelAvatarUrl: String = "",
    val views: String,
    val publishedText: String,
    val duration: String,
    val thumbnailUrl: String,
    val description: String,
    val isShort: Boolean = false
)

data class ChannelSummary(
    val name: String,
    val handle: String,
    val channelId: String = "",
    val avatarUrl: String = "",
    val subscribers: String = "YouTube Channel",
    val description: String = ""
)

data class PlaylistSummary(
    val playlistId: String,
    val title: String,
    val videoCountText: String = "Playlist",
    val thumbnailUrl: String = ""
)

data class ChannelProfileInfo(
    val name: String,
    val handle: String,
    val channelId: String = "",
    val avatarUrl: String = "",
    val bannerUrl: String = "",
    val subscribers: String = "YouTube Channel",
    val description: String = "",
    val videos: List<YouTubeFeedItem> = emptyList(),
    val videosContinuation: String = "",
    val shorts: List<YouTubeFeedItem> = emptyList(),
    val shortsContinuation: String = "",
    val liveStreams: List<YouTubeFeedItem> = emptyList(),
    val liveContinuation: String = "",
    val playlists: List<PlaylistSummary> = emptyList(),
    val apiKey: String = "",
    val clientVersion: String = "2.20260401.01.00"
)

data class SearchBundleResult(
    val channels: List<ChannelSummary> = emptyList(),
    val videos: List<YouTubeFeedItem> = emptyList(),
    val shorts: List<YouTubeFeedItem> = emptyList()
)

data class ContinuationBatch(
    val items: List<YouTubeFeedItem> = emptyList(),
    val continuation: String = ""
)

/**
 * Native Kotlin YouTube Repository
 * - Live real YouTube Search (Channels + Videos + Shorts)
 * - Full Channel Explorer (/videos, /shorts, /streams, /playlists) with real banner & avatar
 * - InnerTube browse continuation ("Load more") & Playlist video viewer
 * - Zero persistent caching of channel dumps (memory freed immediately on close)
 */
object YouTubeRepository {

    private val BLOCKED_TERMS = setOf(
        "porn", "xxx", "xvideos", "xnxx", "pornhub", "onlyfans", "hentai",
        "nsfw", "nude", "erotica", "redtube", "youporn", "brazzers", "18+"
    )

    private val CATEGORY_QUERIES = mapOf(
        "All" to listOf("Mark Rober engineering", "MrBeast challenge", "Kurzgesagt space", "Seed of Life Tabernacle", "UEFA Champions League highlights"),
        "Science & Tech" to listOf("Mark Rober science", "Veritasium", "SciShow Kids"),
        "Sports & Soccer" to listOf("UEFA Champions League highlights", "Premier League top goals"),
        "Space" to listOf("Kurzgesagt universe", "NASA Starship launch"),
        "Coding" to listOf("how computers work animation", "python project tutorial"),
        "Gaming" to listOf("Minecraft architectural build", "Rocket League highlights"),
        "Music & Hymns" to listOf("Seed of Life Tabernacle hymns", "acoustic worship instrumental"),
        "Wildlife" to listOf("Nat Geo Kids animals", "BBC Earth wildlife"),
        "Faith & Study" to listOf("Seed of Life Tabernacle", "bible stories documentary")
    )

    private val SHORTS_QUERIES = mapOf(
        "All" to listOf("Mark Rober shorts", "science experiment shorts", "amazing soccer skills shorts"),
        "Science & Tech" to listOf("Mark Rober shorts", "science experiment shorts"),
        "Sports & Soccer" to listOf("amazing soccer skills shorts", "UEFA Champions League shorts"),
        "Space" to listOf("NASA space shorts", "Kurzgesagt shorts"),
        "Coding" to listOf("coding robot shorts"),
        "Gaming" to listOf("Minecraft build shorts"),
        "Music & Hymns" to listOf("Seed of Life Tabernacle shorts", "acoustic hymn shorts"),
        "Wildlife" to listOf("wildlife animals shorts"),
        "Faith & Study" to listOf("Seed of Life Tabernacle shorts")
    )

    fun containsAdultSignal(input: String): Boolean {
        val lower = input.lowercase()
        return BLOCKED_TERMS.any { term ->
            Regex("(^|[^a-z0-9])${Regex.escape(term)}([^a-z0-9]|$)").containsMatchIn(lower)
        }
    }

    private fun normalizeUrl(raw: String): String {
        return if (raw.startsWith("//")) "https:$raw" else raw
    }

    private fun httpGetText(targetUrl: String): String {
        val conn = (URL(targetUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 9000
            readTimeout = 9000
            setRequestProperty(
                "User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"
            )
            setRequestProperty("Accept-Language", "en-US,en;q=0.9")
        }
        return conn.inputStream.bufferedReader().use { it.readText() }
    }

    private data class PageData(
        val initialData: JSONObject?,
        val apiKey: String,
        val clientVersion: String
    )

    private fun fetchYouTubePageData(targetUrl: String): PageData {
        val html = httpGetText(targetUrl)
        val apiKey = Regex("\"INNERTUBE_API_KEY\":\"([^\"]+)\"").find(html)?.groupValues?.get(1).orEmpty()
        val clientVersion = Regex("\"INNERTUBE_CLIENT_VERSION\":\"([^\"]+)\"").find(html)?.groupValues?.get(1)
            ?.ifBlank { "2.20260401.01.00" } ?: "2.20260401.01.00"

        val markers = listOf("var ytInitialData = ", "window[\"ytInitialData\"] = ")
        var initialData: JSONObject? = null
        for (marker in markers) {
            val start = html.indexOf(marker)
            if (start != -1) {
                val jsonStart = start + marker.length
                val end = html.indexOf(";</script>", jsonStart)
                if (end != -1) {
                    initialData = runCatching { JSONObject(html.substring(jsonStart, end)) }.getOrNull()
                    if (initialData != null) break
                }
            }
        }
        return PageData(initialData, apiKey, clientVersion)
    }

    private fun extractContinuationToken(node: Any?): String {
        when (node) {
            is JSONObject -> {
                val cir = node.optJSONObject("continuationItemRenderer")
                val tok = cir?.optJSONObject("continuationEndpoint")
                    ?.optJSONObject("continuationCommand")
                    ?.optString("token")
                    .orEmpty()
                if (tok.isNotBlank()) return tok
                val keys = node.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    val found = extractContinuationToken(node.opt(key))
                    if (found.isNotBlank()) return found
                }
            }
            is JSONArray -> {
                for (i in 0 until node.length()) {
                    val found = extractContinuationToken(node.opt(i))
                    if (found.isNotBlank()) return found
                }
            }
        }
        return ""
    }

    private fun readRunsText(obj: JSONObject?): String {
        if (obj == null) return ""
        val simple = obj.optString("simpleText")
        if (simple.isNotBlank()) return simple
        val content = obj.optString("content")
        if (content.isNotBlank()) return content
        val runs = obj.optJSONArray("runs") ?: return ""
        return buildString {
            for (i in 0 until runs.length()) {
                append(runs.optJSONObject(i)?.optString("text").orEmpty())
            }
        }
    }

    private fun lastSourceUrl(sources: JSONArray?): String {
        if (sources == null || sources.length() == 0) return ""
        return normalizeUrl(sources.optJSONObject(sources.length() - 1)?.optString("url").orEmpty())
    }

    private fun parseLockupVideos(
        node: Any?,
        defaultChannel: String,
        defaultAvatar: String,
        isLiveTab: Boolean = false
    ): List<YouTubeFeedItem> {
        val out = mutableListOf<YouTubeFeedItem>()
        val seen = mutableSetOf<String>()

        fun addItem(item: YouTubeFeedItem) {
            if (item.videoId.isBlank() || !seen.add(item.videoId)) return
            if (containsAdultSignal("${item.title} ${item.channelTitle}")) return
            out.add(item)
        }

        fun walk(cur: Any?) {
            when (cur) {
                is JSONObject -> {
                    val lvm = cur.optJSONObject("lockupViewModel")
                    if (lvm != null) {
                        val contentId = lvm.optString("contentId")
                        val contentType = lvm.optString("contentType")
                        val hasPlaylistThumb = lvm.optJSONObject("contentImage")?.has("collectionThumbnailViewModel") == true
                        if (contentId.isNotBlank() && contentType != "LOCKUP_CONTENT_TYPE_PLAYLIST" && !hasPlaylistThumb) {
                            val meta = lvm.optJSONObject("metadata")?.optJSONObject("lockupMetadataViewModel")
                            val title = meta?.optJSONObject("title")?.optString("content").orEmpty().ifBlank { "YouTube Video" }
                            val rows = meta?.optJSONObject("metadata")?.optJSONObject("contentMetadataViewModel")?.optJSONArray("metadataRows")
                            val rowTexts = mutableListOf<String>()
                            if (rows != null) {
                                for (i in 0 until rows.length()) {
                                    val parts = rows.optJSONObject(i)?.optJSONArray("metadataParts") ?: continue
                                    for (j in 0 until parts.length()) {
                                        val txt = parts.optJSONObject(j)?.optJSONObject("text")?.optString("content").orEmpty()
                                        if (txt.isNotBlank()) rowTexts.add(txt)
                                    }
                                }
                            }
                            val views = rowTexts.firstOrNull { it.contains("view", ignoreCase = true) || it.contains("watching", ignoreCase = true) }
                                ?.replace(Regex("\\s*(views?|watching)$", RegexOption.IGNORE_CASE), "")
                                ?: if (isLiveTab) "Live" else "1K"
                            val published = rowTexts.firstOrNull {
                                it.contains("ago", ignoreCase = true) || it.contains("Streamed", ignoreCase = true) || it.contains("Live", ignoreCase = true)
                            } ?: if (isLiveTab) "Live stream" else "Recent"

                            var duration = if (isLiveTab) "LIVE" else "Video"
                            val overlays = lvm.optJSONObject("contentImage")?.optJSONObject("thumbnailViewModel")?.optJSONArray("overlays")
                            if (overlays != null) {
                                for (k in 0 until overlays.length()) {
                                    val badge = overlays.optJSONObject(k)
                                        ?.optJSONObject("thumbnailBottomOverlayViewModel")
                                        ?.optJSONArray("badges")
                                        ?.optJSONObject(0)
                                        ?.optJSONObject("thumbnailBadgeViewModel")
                                        ?.optString("text")
                                        .orEmpty()
                                    if (badge.isNotBlank()) {
                                        duration = badge
                                        break
                                    }
                                }
                            }

                            val thumb = lastSourceUrl(
                                lvm.optJSONObject("contentImage")?.optJSONObject("thumbnailViewModel")?.optJSONObject("image")?.optJSONArray("sources")
                            ).ifBlank { "https://i.ytimg.com/vi/$contentId/hqdefault.jpg" }

                            addItem(
                                YouTubeFeedItem(
                                    videoId = contentId,
                                    title = title,
                                    channelTitle = defaultChannel,
                                    channelAvatarUrl = defaultAvatar,
                                    views = views,
                                    publishedText = published,
                                    duration = duration,
                                    thumbnailUrl = thumb,
                                    description = "$title — $defaultChannel on YouTube"
                                )
                            )
                        }
                    }

                    val vr = cur.optJSONObject("videoRenderer") ?: cur.optJSONObject("gridVideoRenderer") ?: cur.optJSONObject("playlistVideoRenderer")
                    if (vr != null) {
                        val videoId = vr.optString("videoId")
                        if (videoId.isNotBlank()) {
                            val title = readRunsText(vr.optJSONObject("title")).ifBlank { "YouTube Video" }
                            val owner = readRunsText(vr.optJSONObject("ownerText")).ifBlank {
                                readRunsText(vr.optJSONObject("shortBylineText")).ifBlank { defaultChannel }
                            }
                            val duration = readRunsText(vr.optJSONObject("lengthText")).ifBlank { if (isLiveTab) "LIVE" else "Video" }
                            val views = readRunsText(vr.optJSONObject("shortViewCountText"))
                                .replace(Regex("\\s*views?$", RegexOption.IGNORE_CASE), "")
                                .ifBlank { "1K" }
                            val published = readRunsText(vr.optJSONObject("publishedTimeText")).ifBlank { if (isLiveTab) "Live stream" else "Recent" }
                            val thumb = lastSourceUrl(vr.optJSONObject("thumbnail")?.optJSONArray("thumbnails"))
                                .ifBlank { "https://i.ytimg.com/vi/$videoId/hqdefault.jpg" }
                            val avatar = lastSourceUrl(
                                vr.optJSONObject("channelThumbnailSupportedRenderers")
                                    ?.optJSONObject("channelThumbnailWithLinkRenderer")
                                    ?.optJSONObject("thumbnail")
                                    ?.optJSONArray("thumbnails")
                            ).ifBlank { defaultAvatar }

                            addItem(
                                YouTubeFeedItem(
                                    videoId = videoId,
                                    title = title,
                                    channelTitle = owner,
                                    channelAvatarUrl = avatar,
                                    views = views,
                                    publishedText = published,
                                    duration = duration,
                                    thumbnailUrl = thumb,
                                    description = "$title — $owner on YouTube"
                                )
                            )
                        }
                    }

                    val keys = cur.keys()
                    while (keys.hasNext()) {
                        walk(cur.opt(keys.next()))
                    }
                }
                is JSONArray -> {
                    for (i in 0 until cur.length()) walk(cur.opt(i))
                }
            }
        }

        walk(node)
        return out
    }

    private fun parseShortsFromJson(
        node: Any?,
        defaultChannel: String = "YouTube Shorts",
        defaultAvatar: String = ""
    ): List<YouTubeFeedItem> {
        val shorts = mutableListOf<YouTubeFeedItem>()
        val seen = mutableSetOf<String>()

        fun addShort(id: String, title: String, views: String, thumb: String) {
            if (id.isBlank() || !seen.add(id)) return
            if (containsAdultSignal("$title $defaultChannel")) return
            shorts.add(
                YouTubeFeedItem(
                    videoId = id,
                    title = title.ifBlank { "YouTube Short" },
                    channelTitle = defaultChannel,
                    channelAvatarUrl = defaultAvatar,
                    views = views.replace(Regex("\\s*views?$", RegexOption.IGNORE_CASE), "").ifBlank { "10K" },
                    publishedText = "Short",
                    duration = "Short",
                    thumbnailUrl = normalizeUrl(thumb).ifBlank { "https://i.ytimg.com/vi/$id/oar2.jpg" },
                    description = "$title — Short video on YouTube",
                    isShort = true
                )
            )
        }

        fun walk(cur: Any?) {
            when (cur) {
                is JSONObject -> {
                    val vm = cur.optJSONObject("shortsLockupViewModel")
                    if (vm != null) {
                        val videoId = vm.optJSONObject("onTap")
                            ?.optJSONObject("innertubeCommand")
                            ?.optJSONObject("reelWatchEndpoint")
                            ?.optString("videoId")
                            .orEmpty()
                        val overlay = vm.optJSONObject("overlayMetadata")
                        val title = overlay?.optJSONObject("primaryText")?.optString("content").orEmpty()
                        val views = overlay?.optJSONObject("secondaryText")?.optString("content").orEmpty()
                        val thumb = vm.optJSONObject("thumbnailViewModel")
                            ?.optJSONObject("thumbnailViewModel")
                            ?.optJSONObject("image")
                            ?.optJSONArray("sources")
                            ?.optJSONObject(0)
                            ?.optString("url")
                            .orEmpty()
                        addShort(videoId, title, views, thumb)
                    }

                    val ri = cur.optJSONObject("reelItemRenderer")
                    if (ri != null) {
                        val videoId = ri.optString("videoId")
                        val title = readRunsText(ri.optJSONObject("headline"))
                        val views = readRunsText(ri.optJSONObject("viewCountText"))
                        val thumb = lastSourceUrl(ri.optJSONObject("thumbnail")?.optJSONArray("thumbnails"))
                        addShort(videoId, title, views, thumb)
                    }

                    val keys = cur.keys()
                    while (keys.hasNext()) walk(cur.opt(keys.next()))
                }
                is JSONArray -> {
                    for (i in 0 until cur.length()) walk(cur.opt(i))
                }
            }
        }

        walk(node)
        return shorts
    }

    private fun parsePlaylistsFromJson(node: Any?): List<PlaylistSummary> {
        val list = mutableListOf<PlaylistSummary>()
        val seen = mutableSetOf<String>()

        fun addPlaylist(id: String, title: String, countText: String, thumb: String) {
            if (id.isBlank() || !seen.add(id)) return
            if (containsAdultSignal(title)) return
            list.add(
                PlaylistSummary(
                    playlistId = id,
                    title = title.ifBlank { "Playlist" },
                    videoCountText = countText.ifBlank { "Playlist" },
                    thumbnailUrl = normalizeUrl(thumb)
                )
            )
        }

        fun walk(cur: Any?) {
            when (cur) {
                is JSONObject -> {
                    val lvm = cur.optJSONObject("lockupViewModel")
                    if (lvm != null) {
                        val contentId = lvm.optString("contentId")
                        val contentType = lvm.optString("contentType")
                        val collectionThumb = lvm.optJSONObject("contentImage")?.optJSONObject("collectionThumbnailViewModel")
                        if (contentId.isNotBlank() && (contentType == "LOCKUP_CONTENT_TYPE_PLAYLIST" || collectionThumb != null)) {
                            val title = lvm.optJSONObject("metadata")?.optJSONObject("lockupMetadataViewModel")
                                ?.optJSONObject("title")?.optString("content").orEmpty()
                            val thumb = lastSourceUrl(
                                collectionThumb?.optJSONObject("primaryThumbnail")?.optJSONObject("thumbnailViewModel")
                                    ?.optJSONObject("image")?.optJSONArray("sources")
                            )
                            val countBadge = collectionThumb?.optJSONObject("primaryThumbnail")?.optJSONObject("thumbnailViewModel")
                                ?.optJSONArray("overlays")?.optJSONObject(0)
                                ?.optJSONObject("thumbnailOverlayBadgeViewModel")?.optJSONArray("thumbnailBadges")
                                ?.optJSONObject(0)?.optJSONObject("thumbnailBadgeViewModel")?.optString("text").orEmpty()
                            addPlaylist(contentId, title, countBadge, thumb)
                        }
                    }

                    val gpr = cur.optJSONObject("gridPlaylistRenderer")
                    if (gpr != null) {
                        val id = gpr.optString("playlistId")
                        val title = readRunsText(gpr.optJSONObject("title"))
                        val count = readRunsText(gpr.optJSONObject("videoCountText"))
                        val thumb = lastSourceUrl(gpr.optJSONObject("thumbnail")?.optJSONArray("thumbnails"))
                        addPlaylist(id, title, count, thumb)
                    }

                    val keys = cur.keys()
                    while (keys.hasNext()) walk(cur.opt(keys.next()))
                }
                is JSONArray -> {
                    for (i in 0 until cur.length()) walk(cur.opt(i))
                }
            }
        }

        walk(node)
        return list
    }

    private fun parseChannelsFromSections(sections: JSONArray): List<ChannelSummary> {
        val channels = mutableListOf<ChannelSummary>()
        val seen = mutableSetOf<String>()

        for (i in 0 until sections.length()) {
            val list = sections.optJSONObject(i)?.optJSONObject("itemSectionRenderer")?.optJSONArray("contents") ?: continue
            for (j in 0 until list.length()) {
                val cr = list.optJSONObject(j)?.optJSONObject("channelRenderer") ?: continue
                val channelId = cr.optString("channelId")
                val name = readRunsText(cr.optJSONObject("title")).ifBlank { "YouTube Channel" }
                if (containsAdultSignal(name)) continue
                val canon = cr.optJSONObject("navigationEndpoint")?.optJSONObject("browseEndpoint")?.optString("canonicalBaseUrl").orEmpty()
                val handle = if (canon.startsWith("/@")) canon.substring(1) else "@${name.replace(Regex("[^a-zA-Z0-9]"), "")}"
                val key = channelId.ifBlank { handle }
                if (!seen.add(key)) continue
                val avatar = lastSourceUrl(cr.optJSONObject("thumbnail")?.optJSONArray("thumbnails"))
                val subscribers = readRunsText(cr.optJSONObject("videoCountText"))
                    .ifBlank { readRunsText(cr.optJSONObject("subscriberCountText")) }
                    .ifBlank { "YouTube Channel" }
                val desc = readRunsText(cr.optJSONObject("descriptionSnippet"))
                channels.add(
                    ChannelSummary(
                        name = name,
                        handle = handle,
                        channelId = channelId,
                        avatarUrl = avatar,
                        subscribers = subscribers,
                        description = desc
                    )
                )
            }
        }
        return channels
    }

    suspend fun fetchCategoryFeed(category: String): List<YouTubeFeedItem> = withContext(Dispatchers.IO) {
        val queries = CATEGORY_QUERIES[category] ?: listOf(category)
        val merged = mutableListOf<YouTubeFeedItem>()
        val seenIds = mutableSetOf<String>()
        for (q in queries.take(3)) {
            val batch = runCatching { searchLiveYouTube(q) }.getOrDefault(emptyList())
            for (item in batch) {
                if (seenIds.add(item.videoId)) merged.add(item)
                if (merged.size >= 24) break
            }
            if (merged.size >= 24) break
        }
        merged
    }

    suspend fun fetchLiveShorts(category: String): List<YouTubeFeedItem> = withContext(Dispatchers.IO) {
        val queries = SHORTS_QUERIES[category] ?: listOf("$category shorts")
        val merged = mutableListOf<YouTubeFeedItem>()
        val seenIds = mutableSetOf<String>()
        for (q in queries.take(2)) {
            val encoded = URLEncoder.encode(q, "UTF-8")
            val page = runCatching { fetchYouTubePageData("https://www.youtube.com/results?search_query=$encoded") }.getOrNull() ?: continue
            for (s in parseShortsFromJson(page.initialData)) {
                if (seenIds.add(s.videoId)) merged.add(s)
                if (merged.size >= 20) break
            }
            if (merged.size >= 20) break
        }
        merged
    }

    suspend fun fetchSearchBundle(query: String): SearchBundleResult = withContext(Dispatchers.IO) {
        val clean = query.trim()
        if (clean.isBlank() || containsAdultSignal(clean)) return@withContext SearchBundleResult()
        val encoded = URLEncoder.encode(clean, "UTF-8")
        val page = runCatching {
            fetchYouTubePageData("https://www.youtube.com/results?search_query=$encoded")
        }.getOrNull() ?: return@withContext SearchBundleResult()

        val sections = page.initialData
            ?.optJSONObject("contents")
            ?.optJSONObject("twoColumnSearchResultsRenderer")
            ?.optJSONObject("primaryContents")
            ?.optJSONObject("sectionListRenderer")
            ?.optJSONArray("contents")

        val channels = if (sections != null) parseChannelsFromSections(sections) else emptyList()
        val videos = parseLockupVideos(sections, "YouTube Creator", "")
        val shorts = parseShortsFromJson(sections)
        SearchBundleResult(channels = channels, videos = videos, shorts = shorts)
    }

    suspend fun searchLiveYouTube(query: String): List<YouTubeFeedItem> = withContext(Dispatchers.IO) {
        val clean = query.trim()
        if (clean.isBlank() || containsAdultSignal(clean)) return@withContext emptyList()
        val encoded = URLEncoder.encode(clean, "UTF-8")
        val page = runCatching {
            fetchYouTubePageData("https://www.youtube.com/results?search_query=$encoded&sp=EgIQAQ%3D%3D")
        }.getOrNull() ?: return@withContext emptyList()
        parseLockupVideos(page.initialData, "YouTube Creator", "").take(18)
    }

    suspend fun fetchChannelSummaryLite(channelName: String): ChannelSummary? = withContext(Dispatchers.IO) {
        val bundle = fetchSearchBundle(channelName)
        bundle.channels.firstOrNull()
    }

    suspend fun fetchFullChannelProfile(
        name: String,
        handle: String = "",
        channelId: String = ""
    ): ChannelProfileInfo = withContext(Dispatchers.IO) {
        var resolvedName = name.trim()
        var resolvedHandle = handle.trim()
        var resolvedId = channelId.trim()
        var resolvedAvatar = ""
        var resolvedSubscribers = "YouTube Channel"
        var resolvedDesc = ""

        if (resolvedId.isBlank() && resolvedHandle.isBlank() && resolvedName.isNotBlank()) {
            val found = runCatching { fetchChannelSummaryLite(resolvedName) }.getOrNull()
            if (found != null) {
                resolvedName = found.name
                resolvedHandle = found.handle
                resolvedId = found.channelId
                resolvedAvatar = found.avatarUrl
                resolvedSubscribers = found.subscribers
                resolvedDesc = found.description
            }
        }

        val cleanHandle = if (resolvedHandle.isNotBlank()) {
            if (resolvedHandle.startsWith("@")) resolvedHandle else "@$resolvedHandle"
        } else {
            "@${resolvedName.replace(Regex("[^a-zA-Z0-9]"), "")}"
        }

        val basePath = if (resolvedId.isNotBlank()) {
            "https://www.youtube.com/channel/$resolvedId"
        } else {
            "https://www.youtube.com/$cleanHandle"
        }

        coroutineScope {
            val videosDeferred = async { runCatching { fetchYouTubePageData("$basePath/videos") }.getOrNull() }
            val shortsDeferred = async { runCatching { fetchYouTubePageData("$basePath/shorts") }.getOrNull() }
            val liveDeferred = async { runCatching { fetchYouTubePageData("$basePath/streams") }.getOrNull() }
            val playlistsDeferred = async { runCatching { fetchYouTubePageData("$basePath/playlists") }.getOrNull() }

            val videosPage = videosDeferred.await()
            val shortsPage = shortsDeferred.await()
            val livePage = liveDeferred.await()
            val playlistsPage = playlistsDeferred.await()

            var bannerUrl = ""
            val headerModel = videosPage?.initialData
                ?.optJSONObject("header")
                ?.optJSONObject("pageHeaderRenderer")
                ?.optJSONObject("content")
                ?.optJSONObject("pageHeaderViewModel")

            if (headerModel != null) {
                bannerUrl = lastSourceUrl(
                    headerModel.optJSONObject("banner")?.optJSONObject("imageBannerViewModel")?.optJSONObject("image")?.optJSONArray("sources")
                )
                val avatarFromHeader = lastSourceUrl(
                    headerModel.optJSONObject("image")?.optJSONObject("decoratedAvatarViewModel")
                        ?.optJSONObject("avatar")?.optJSONObject("avatarViewModel")?.optJSONObject("image")?.optJSONArray("sources")
                )
                if (avatarFromHeader.isNotBlank()) resolvedAvatar = avatarFromHeader
                val headerTitle = headerModel.optJSONObject("title")?.optJSONObject("dynamicTextViewModel")
                    ?.optJSONObject("text")?.optString("content").orEmpty()
                if (headerTitle.isNotBlank()) resolvedName = headerTitle

                val metaRows = headerModel.optJSONObject("metadata")?.optJSONObject("contentMetadataViewModel")?.optJSONArray("metadataRows")
                if (metaRows != null) {
                    for (r in 0 until metaRows.length()) {
                        val parts = metaRows.optJSONObject(r)?.optJSONArray("metadataParts") ?: continue
                        for (p in 0 until parts.length()) {
                            val txt = parts.optJSONObject(p)?.optJSONObject("text")?.optString("content").orEmpty()
                            if (txt.startsWith("@")) resolvedHandle = txt
                            if (txt.contains("subscriber", ignoreCase = true)) resolvedSubscribers = txt
                        }
                    }
                }
                val headerDesc = headerModel.optJSONObject("description")?.optJSONObject("descriptionPreviewViewModel")
                    ?.optJSONObject("description")?.optString("content").orEmpty()
                if (headerDesc.isNotBlank()) resolvedDesc = headerDesc
            }

            val videos = parseLockupVideos(videosPage?.initialData, resolvedName, resolvedAvatar, isLiveTab = false)
            val videosCont = extractContinuationToken(videosPage?.initialData)
            val shorts = parseShortsFromJson(shortsPage?.initialData, resolvedName, resolvedAvatar)
            val shortsCont = extractContinuationToken(shortsPage?.initialData)
            val liveStreams = parseLockupVideos(livePage?.initialData, resolvedName, resolvedAvatar, isLiveTab = true)
            val liveCont = extractContinuationToken(livePage?.initialData)
            val playlists = parsePlaylistsFromJson(playlistsPage?.initialData)

            ChannelProfileInfo(
                name = resolvedName.ifBlank { "YouTube Channel" },
                handle = resolvedHandle.ifBlank { cleanHandle },
                channelId = resolvedId,
                avatarUrl = resolvedAvatar,
                bannerUrl = bannerUrl,
                subscribers = resolvedSubscribers,
                description = resolvedDesc.ifBlank { "All videos, Shorts, live streams, and playlists from $resolvedName." },
                videos = videos,
                videosContinuation = videosCont,
                shorts = shorts,
                shortsContinuation = shortsCont,
                liveStreams = liveStreams,
                liveContinuation = liveCont,
                playlists = playlists,
                apiKey = videosPage?.apiKey.orEmpty(),
                clientVersion = videosPage?.clientVersion ?: "2.20260401.01.00"
            )
        }
    }

    suspend fun fetchMoreChannelItems(
        continuationToken: String,
        apiKey: String,
        clientVersion: String,
        tab: String,
        channelName: String,
        channelAvatar: String
    ): ContinuationBatch = withContext(Dispatchers.IO) {
        if (continuationToken.isBlank() || apiKey.isBlank()) return@withContext ContinuationBatch()
        val conn = (URL("https://www.youtube.com/youtubei/v1/browse?key=$apiKey").openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            connectTimeout = 9000
            readTimeout = 9000
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty(
                "User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"
            )
        }
        val payload = JSONObject().apply {
            put("context", JSONObject().apply {
                put("client", JSONObject().apply {
                    put("clientName", "WEB")
                    put("clientVersion", clientVersion.ifBlank { "2.20260401.01.00" })
                })
            })
            put("continuation", continuationToken)
        }
        conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
        val responseText = conn.inputStream.bufferedReader().use { it.readText() }
        val json = JSONObject(responseText)
        val items = if (tab == "shorts") {
            parseShortsFromJson(json, channelName, channelAvatar)
        } else {
            parseLockupVideos(json, channelName, channelAvatar, isLiveTab = (tab == "live"))
        }
        val nextToken = extractContinuationToken(json)
        ContinuationBatch(items = items, continuation = nextToken)
    }

    suspend fun fetchPlaylistVideos(playlistId: String): List<YouTubeFeedItem> = withContext(Dispatchers.IO) {
        val clean = playlistId.trim()
        if (clean.isBlank()) return@withContext emptyList()
        val page = runCatching {
            fetchYouTubePageData("https://www.youtube.com/playlist?list=${URLEncoder.encode(clean, "UTF-8")}")
        }.getOrNull() ?: return@withContext emptyList()
        parseLockupVideos(page.initialData, "Playlist", "")
    }
}
