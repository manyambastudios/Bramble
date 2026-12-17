package com.bramble.kidsafe.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Subscriptions
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.bramble.kidsafe.data.ChannelProfileInfo
import com.bramble.kidsafe.data.ChannelSummary
import com.bramble.kidsafe.data.PlaylistSummary
import com.bramble.kidsafe.data.YouTubeFeedItem
import com.bramble.kidsafe.data.YouTubeRepository
import com.bramble.kidsafe.media.ChannelAvatarBadge
import com.bramble.kidsafe.media.YouTubeShortsScreen
import com.bramble.kidsafe.media.YouTubeWatchScreen
import com.bramble.kidsafe.ui.theme.*
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

private data class OpenChannelTarget(
    val name: String,
    val handle: String = "",
    val channelId: String = ""
)

/**
 * Pure YouTube-Familiar Native Jetpack Compose Bramble App (Kids & Teenagers)
 * - Live real YouTube Home, Shorts, Search (Channels + Videos + Shorts), and Full Channel Pages
 * - Full Channel view shows Banner, Profile Picture, Home / Videos / Shorts / Live / Playlists + Pagination
 * - Closing any channel immediately cancels fetches and releases channel data from memory; reopening loads fresh
 * - Zero Browser tab, Apps tab, Requests tab, fake videos, or Parent Dashboard UI
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BrambleVideosScreen() {
    val scope = rememberCoroutineScope()
    val categories = remember {
        listOf(
            "All",
            "Science & Tech",
            "Sports & Soccer",
            "Space",
            "Coding",
            "Gaming",
            "Music & Hymns",
            "Wildlife",
            "Faith & Study"
        )
    }
    var subscribedChannels by remember {
        mutableStateOf(
            listOf(
                "Mark Rober",
                "MrBeast",
                "Kurzgesagt",
                "UEFA",
                "SciShow Kids",
                "Seed of Life Tabernacle",
                "Nat Geo Kids"
            )
        )
    }
    // Lightweight avatar URLs only for directory strip (no heavy channel video dumps kept when closed)
    val channelAvatarCache = remember { mutableStateMapOf<String, String>() }

    var selectedTab by remember { mutableStateOf(0) }
    var selectedCategory by remember { mutableStateOf("All") }
    var feedVideos by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var homeShorts by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var shortsGrid by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var isLoading by remember { mutableStateOf(true) }

    // Search state (returns real Channels + Videos + Shorts)
    var searchQuery by remember { mutableStateOf("") }
    var searchChannels by remember { mutableStateOf<List<ChannelSummary>>(emptyList()) }
    var searchResults by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var searchShorts by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var isSearching by remember { mutableStateOf(false) }

    // Full Channel View state (explicitly nulled on close to free memory)
    var openedChannelTarget by remember { mutableStateOf<OpenChannelTarget?>(null) }
    var channelProfile by remember { mutableStateOf<ChannelProfileInfo?>(null) }
    var channelTab by remember { mutableStateOf("Home") }
    var loadingChannel by remember { mutableStateOf(false) }
    var loadingMoreChannel by remember { mutableStateOf(false) }
    var activePlaylist by remember { mutableStateOf<PlaylistSummary?>(null) }
    var playlistVideos by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var loadingPlaylist by remember { mutableStateOf(false) }
    var channelLoadJob by remember { mutableStateOf<Job?>(null) }
    var channelLookupInput by remember { mutableStateOf("") }

    var savedVideos by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var historyVideos by remember { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var likedIds by remember { mutableStateOf<Set<String>>(emptySet()) }

    var darkMode by remember { mutableStateOf(false) }
    var defaultPrivatePlayer by remember { mutableStateOf(false) }
    var showSettingsSheet by remember { mutableStateOf(false) }

    var watchingVideo by remember { mutableStateOf<YouTubeFeedItem?>(null) }
    var activeShortsStart by remember { mutableStateOf<Pair<List<YouTubeFeedItem>, Int>?>(null) }

    val closeChannelAndFreeSpace: () -> Unit = {
        channelLoadJob?.cancel()
        channelLoadJob = null
        openedChannelTarget = null
        channelProfile = null
        activePlaylist = null
        playlistVideos = emptyList()
        loadingChannel = false
        loadingMoreChannel = false
        loadingPlaylist = false
    }

    val openFullChannel: (String, String, String) -> Unit = { name, handle, channelId ->
        channelLoadJob?.cancel()
        watchingVideo = null
        activeShortsStart = null
        channelProfile = null
        activePlaylist = null
        playlistVideos = emptyList()
        channelTab = "Home"
        openedChannelTarget = OpenChannelTarget(name = name, handle = handle, channelId = channelId)
        loadingChannel = true

        channelLoadJob = scope.launch {
            val loaded = runCatching {
                YouTubeRepository.fetchFullChannelProfile(name = name, handle = handle, channelId = channelId)
            }.getOrNull()
            if (openedChannelTarget != null) {
                channelProfile = loaded
                if (loaded != null && loaded.avatarUrl.isNotBlank()) {
                    channelAvatarCache[loaded.name] = loaded.avatarUrl
                    channelAvatarCache[name] = loaded.avatarUrl
                }
                loadingChannel = false
            }
        }
    }

    // Lightweight avatar lookup only for channel directory icons
    LaunchedEffect(subscribedChannels) {
        for (channel in subscribedChannels) {
            if (!channelAvatarCache.containsKey(channel)) {
                val summary = runCatching { YouTubeRepository.fetchChannelSummaryLite(channel) }.getOrNull()
                if (summary != null && summary.avatarUrl.isNotBlank()) {
                    channelAvatarCache[channel] = summary.avatarUrl
                }
            }
        }
    }

    LaunchedEffect(selectedTab, selectedCategory) {
        when (selectedTab) {
            0 -> {
                isLoading = true
                feedVideos = runCatching { YouTubeRepository.fetchCategoryFeed(selectedCategory) }
                    .getOrDefault(emptyList())
                homeShorts = runCatching { YouTubeRepository.fetchLiveShorts(selectedCategory) }
                    .getOrDefault(emptyList())
                isLoading = false
            }
            1 -> {
                isLoading = true
                shortsGrid = runCatching { YouTubeRepository.fetchLiveShorts(selectedCategory) }
                    .getOrDefault(emptyList())
                isLoading = false
            }
        }
    }

    val openVideo: (YouTubeFeedItem) -> Unit = { item ->
        watchingVideo = item
        historyVideos = listOf(item) + historyVideos.filter { it.videoId != item.videoId }
    }

    val toggleSave: (YouTubeFeedItem) -> Unit = { item ->
        savedVideos = if (savedVideos.any { it.videoId == item.videoId }) {
            savedVideos.filter { it.videoId != item.videoId }
        } else {
            listOf(item) + savedVideos
        }
    }

    val toggleLike: (YouTubeFeedItem) -> Unit = { item ->
        likedIds = if (likedIds.contains(item.videoId)) likedIds - item.videoId else likedIds + item.videoId
    }

    val activeShorts = activeShortsStart
    if (activeShorts != null) {
        YouTubeShortsScreen(
            shorts = activeShorts.first,
            initialIndex = activeShorts.second,
            likedIds = likedIds,
            savedIds = savedVideos.map { it.videoId }.toSet(),
            defaultPrivatePlayer = defaultPrivatePlayer,
            onToggleLike = toggleLike,
            onToggleSave = toggleSave,
            onBack = { activeShortsStart = null }
        )
        return
    }

    val activeWatch = watchingVideo
    if (activeWatch != null) {
        YouTubeWatchScreen(
            video = activeWatch,
            isLiked = likedIds.contains(activeWatch.videoId),
            isSaved = savedVideos.any { it.videoId == activeWatch.videoId },
            isSubscribed = subscribedChannels.any { it.equals(activeWatch.channelTitle, ignoreCase = true) },
            defaultPrivatePlayer = defaultPrivatePlayer,
            darkMode = darkMode,
            onToggleLike = { toggleLike(activeWatch) },
            onToggleSave = { toggleSave(activeWatch) },
            onToggleSubscribe = {
                val exists = subscribedChannels.any { it.equals(activeWatch.channelTitle, ignoreCase = true) }
                subscribedChannels = if (exists) {
                    subscribedChannels.filterNot { it.equals(activeWatch.channelTitle, ignoreCase = true) }
                } else {
                    listOf(activeWatch.channelTitle) + subscribedChannels
                }
            },
            onOpenChannel = { chName -> openFullChannel(chName, "", "") },
            onSelectVideo = openVideo,
            onBack = { watchingVideo = null }
        )
        return
    }

    val bgColor = if (darkMode) BrambleDeepPine else BrambleWarmIvory
    val surfaceColor = if (darkMode) BrambleForestGreen else Color(0xFFFAF8F2)
    val cardColor = if (darkMode) BrambleForestGreen else Color.White
    val textPrimary = if (darkMode) BrambleWarmIvory else BrambleForestGreen
    val textSecondary = if (darkMode) Color(0xFFC7D2B7) else Color(0xFF536B5E)

    // Full YouTube Channel Overlay View
    val targetChannel = openedChannelTarget
    if (targetChannel != null) {
        val info = channelProfile
        val displayName = info?.name ?: targetChannel.name
        val isSub = subscribedChannels.any { it.equals(displayName, ignoreCase = true) }
        val channelTabs = listOf("Home", "Videos", "Shorts", "Live", "Playlists")

        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(bgColor)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp)
                    .background(surfaceColor)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    IconButton(onClick = closeChannelAndFreeSpace) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Close channel",
                            tint = textPrimary
                        )
                    }
                    Text(
                        text = displayName,
                        color = textPrimary,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                IconButton(onClick = closeChannelAndFreeSpace) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Close channel",
                        tint = textPrimary
                    )
                }
            }

            if (loadingChannel && info == null) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = textPrimary)
                }
            } else if (info != null) {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = 28.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    item {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            if (info.bannerUrl.isNotBlank()) {
                                AsyncImage(
                                    model = info.bannerUrl,
                                    contentDescription = "${info.name} banner",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(128.dp)
                                        .background(BrambleDeepPine)
                                )
                            }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(16.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                ChannelAvatarBadge(
                                    name = info.name,
                                    avatarUrl = info.avatarUrl,
                                    sizeDp = 64
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = info.name,
                                        color = textPrimary,
                                        fontSize = 19.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                    Text(
                                        text = "${info.handle} · ${info.subscribers}",
                                        color = textSecondary,
                                        fontSize = 12.sp
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = info.description,
                                        color = textSecondary,
                                        fontSize = 12.sp,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Button(
                                    onClick = {
                                        subscribedChannels = if (isSub) {
                                            subscribedChannels.filterNot { it.equals(info.name, ignoreCase = true) }
                                        } else {
                                            listOf(info.name) + subscribedChannels
                                        }
                                    },
                                    shape = RoundedCornerShape(999.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = if (isSub) Color(0xFFC7D2B7) else if (darkMode) BrambleAccentLime else BrambleForestGreen,
                                        contentColor = if (isSub || darkMode) BrambleDeepPine else BrambleWarmIvory
                                    )
                                ) {
                                    Text(if (isSub) "Subscribed" else "Subscribe", fontWeight = FontWeight.Bold)
                                }
                            }

                            Spacer(modifier = Modifier.height(12.dp))
                            LazyRow(
                                contentPadding = PaddingValues(horizontal = 16.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                items(channelTabs) { tabName ->
                                    val active = channelTab == tabName
                                    Surface(
                                        color = if (active) (if (darkMode) BrambleAccentLime else BrambleForestGreen) else cardColor,
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier.clickable {
                                            channelTab = tabName
                                            activePlaylist = null
                                            playlistVideos = emptyList()
                                        }
                                    ) {
                                        Text(
                                            text = tabName,
                                            color = if (active) (if (darkMode) BrambleDeepPine else BrambleWarmIvory) else textPrimary,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                        )
                                    }
                                }
                            }
                            HorizontalDivider(modifier = Modifier.padding(top = 10.dp))
                        }
                    }

                    when (channelTab) {
                        "Home" -> {
                            if (info.shorts.isNotEmpty()) {
                                item {
                                    Column {
                                        Text(
                                            text = "Shorts",
                                            color = textPrimary,
                                            fontSize = 16.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
                                        )
                                        LazyRow(
                                            contentPadding = PaddingValues(horizontal = 16.dp),
                                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            itemsIndexed(info.shorts.take(10)) { idx, item ->
                                                Column(
                                                    modifier = Modifier
                                                        .width(124.dp)
                                                        .clickable { activeShortsStart = info.shorts to idx }
                                                ) {
                                                    AsyncImage(
                                                        model = item.thumbnailUrl,
                                                        contentDescription = item.title,
                                                        contentScale = ContentScale.Crop,
                                                        modifier = Modifier
                                                            .fillMaxWidth()
                                                            .aspectRatio(9f / 16f)
                                                            .clip(RoundedCornerShape(12.dp))
                                                            .background(BrambleDeepPine)
                                                    )
                                                    Spacer(modifier = Modifier.height(6.dp))
                                                    Text(
                                                        text = item.title,
                                                        color = textPrimary,
                                                        fontSize = 12.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        maxLines = 2,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            items(info.videos.take(12), key = { "ch_home_${it.videoId}" }) { video ->
                                YouTubeVideoRow(
                                    video = video,
                                    isSaved = savedVideos.any { it.videoId == video.videoId },
                                    textPrimary = textPrimary,
                                    textSecondary = textSecondary,
                                    onSelect = openVideo,
                                    onToggleSave = toggleSave
                                )
                            }
                        }

                        "Videos" -> {
                            items(info.videos, key = { "ch_vid_${it.videoId}" }) { video ->
                                YouTubeVideoRow(
                                    video = video,
                                    isSaved = savedVideos.any { it.videoId == video.videoId },
                                    textPrimary = textPrimary,
                                    textSecondary = textSecondary,
                                    onSelect = openVideo,
                                    onToggleSave = toggleSave
                                )
                            }
                            if (info.videosContinuation.isNotBlank()) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 16.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        OutlinedButton(
                                            enabled = !loadingMoreChannel,
                                            onClick = {
                                                scope.launch {
                                                    loadingMoreChannel = true
                                                    val next = runCatching {
                                                        YouTubeRepository.fetchMoreChannelItems(
                                                            continuationToken = info.videosContinuation,
                                                            apiKey = info.apiKey,
                                                            clientVersion = info.clientVersion,
                                                            tab = "videos",
                                                            channelName = info.name,
                                                            channelAvatar = info.avatarUrl
                                                        )
                                                    }.getOrNull()
                                                    if (next != null && channelProfile != null) {
                                                        val cur = channelProfile!!
                                                        val existingIds = cur.videos.map { it.videoId }.toSet()
                                                        channelProfile = cur.copy(
                                                            videos = cur.videos + next.items.filterNot { existingIds.contains(it.videoId) },
                                                            videosContinuation = next.continuation
                                                        )
                                                    }
                                                    loadingMoreChannel = false
                                                }
                                            }
                                        ) {
                                            Text(if (loadingMoreChannel) "Loading..." else "Load more videos", color = textPrimary)
                                        }
                                    }
                                }
                            }
                        }

                        "Shorts" -> {
                            items(info.shorts.chunked(2)) { pair ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    pair.forEach { shortItem ->
                                        val sIdx = info.shorts.indexOfFirst { it.videoId == shortItem.videoId }.coerceAtLeast(0)
                                        Column(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clickable { activeShortsStart = info.shorts to sIdx }
                                        ) {
                                            AsyncImage(
                                                model = shortItem.thumbnailUrl,
                                                contentDescription = shortItem.title,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .aspectRatio(9f / 16f)
                                                    .clip(RoundedCornerShape(12.dp))
                                                    .background(BrambleDeepPine)
                                            )
                                            Spacer(modifier = Modifier.height(6.dp))
                                            Text(
                                                text = shortItem.title,
                                                color = textPrimary,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 2,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                    if (pair.size == 1) Spacer(modifier = Modifier.weight(1f))
                                }
                            }
                            if (info.shortsContinuation.isNotBlank()) {
                                item {
                                    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                                        OutlinedButton(
                                            enabled = !loadingMoreChannel,
                                            onClick = {
                                                scope.launch {
                                                    loadingMoreChannel = true
                                                    val next = runCatching {
                                                        YouTubeRepository.fetchMoreChannelItems(
                                                            continuationToken = info.shortsContinuation,
                                                            apiKey = info.apiKey,
                                                            clientVersion = info.clientVersion,
                                                            tab = "shorts",
                                                            channelName = info.name,
                                                            channelAvatar = info.avatarUrl
                                                        )
                                                    }.getOrNull()
                                                    if (next != null && channelProfile != null) {
                                                        val cur = channelProfile!!
                                                        val existingIds = cur.shorts.map { it.videoId }.toSet()
                                                        channelProfile = cur.copy(
                                                            shorts = cur.shorts + next.items.filterNot { existingIds.contains(it.videoId) },
                                                            shortsContinuation = next.continuation
                                                        )
                                                    }
                                                    loadingMoreChannel = false
                                                }
                                            }
                                        ) {
                                            Text(if (loadingMoreChannel) "Loading..." else "Load more Shorts", color = textPrimary)
                                        }
                                    }
                                }
                            }
                        }

                        "Live" -> {
                            if (info.liveStreams.isEmpty()) {
                                item {
                                    Text(
                                        text = "No live streams found on this channel.",
                                        color = textSecondary,
                                        fontSize = 14.sp,
                                        modifier = Modifier.padding(16.dp)
                                    )
                                }
                            } else {
                                items(info.liveStreams, key = { "ch_live_${it.videoId}" }) { video ->
                                    YouTubeVideoRow(
                                        video = video,
                                        isSaved = savedVideos.any { it.videoId == video.videoId },
                                        textPrimary = textPrimary,
                                        textSecondary = textSecondary,
                                        onSelect = openVideo,
                                        onToggleSave = toggleSave
                                    )
                                }
                            }
                            if (info.liveContinuation.isNotBlank()) {
                                item {
                                    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                                        OutlinedButton(
                                            enabled = !loadingMoreChannel,
                                            onClick = {
                                                scope.launch {
                                                    loadingMoreChannel = true
                                                    val next = runCatching {
                                                        YouTubeRepository.fetchMoreChannelItems(
                                                            continuationToken = info.liveContinuation,
                                                            apiKey = info.apiKey,
                                                            clientVersion = info.clientVersion,
                                                            tab = "live",
                                                            channelName = info.name,
                                                            channelAvatar = info.avatarUrl
                                                        )
                                                    }.getOrNull()
                                                    if (next != null && channelProfile != null) {
                                                        val cur = channelProfile!!
                                                        val existingIds = cur.liveStreams.map { it.videoId }.toSet()
                                                        channelProfile = cur.copy(
                                                            liveStreams = cur.liveStreams + next.items.filterNot { existingIds.contains(it.videoId) },
                                                            liveContinuation = next.continuation
                                                        )
                                                    }
                                                    loadingMoreChannel = false
                                                }
                                            }
                                        ) {
                                            Text(if (loadingMoreChannel) "Loading..." else "Load more live streams", color = textPrimary)
                                        }
                                    }
                                }
                            }
                        }

                        "Playlists" -> {
                            val openPl = activePlaylist
                            if (openPl != null) {
                                item {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 16.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(
                                            text = openPl.title,
                                            color = textPrimary,
                                            fontSize = 16.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.weight(1f)
                                        )
                                        TextButton(onClick = {
                                            activePlaylist = null
                                            playlistVideos = emptyList()
                                        }) {
                                            Text("Back to playlists", color = textPrimary)
                                        }
                                    }
                                }
                                if (loadingPlaylist) {
                                    item {
                                        Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                                            CircularProgressIndicator(color = textPrimary)
                                        }
                                    }
                                } else {
                                    items(playlistVideos, key = { "pl_vid_${it.videoId}" }) { video ->
                                        YouTubeVideoRow(
                                            video = video,
                                            isSaved = savedVideos.any { it.videoId == video.videoId },
                                            textPrimary = textPrimary,
                                            textSecondary = textSecondary,
                                            onSelect = openVideo,
                                            onToggleSave = toggleSave
                                        )
                                    }
                                }
                            } else if (info.playlists.isEmpty()) {
                                item {
                                    Text(
                                        text = "No playlists found on this channel.",
                                        color = textSecondary,
                                        fontSize = 14.sp,
                                        modifier = Modifier.padding(16.dp)
                                    )
                                }
                            } else {
                                items(info.playlists, key = { it.playlistId }) { pl ->
                                    Surface(
                                        color = cardColor,
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 16.dp)
                                            .clickable {
                                                activePlaylist = pl
                                                playlistVideos = emptyList()
                                                loadingPlaylist = true
                                                scope.launch {
                                                    playlistVideos = runCatching {
                                                        YouTubeRepository.fetchPlaylistVideos(pl.playlistId)
                                                    }.getOrDefault(emptyList())
                                                    loadingPlaylist = false
                                                }
                                            }
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(10.dp),
                                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .width(128.dp)
                                                    .aspectRatio(16f / 9f)
                                                    .clip(RoundedCornerShape(8.dp))
                                                    .background(BrambleDeepPine)
                                            ) {
                                                if (pl.thumbnailUrl.isNotBlank()) {
                                                    AsyncImage(
                                                        model = pl.thumbnailUrl,
                                                        contentDescription = pl.title,
                                                        contentScale = ContentScale.Crop,
                                                        modifier = Modifier.fillMaxSize()
                                                    )
                                                }
                                                Icon(
                                                    imageVector = Icons.Default.PlayArrow,
                                                    contentDescription = null,
                                                    tint = Color.White,
                                                    modifier = Modifier.align(Alignment.Center)
                                                )
                                            }
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = pl.title,
                                                    color = textPrimary,
                                                    fontSize = 14.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Spacer(modifier = Modifier.height(4.dp))
                                                Text(
                                                    text = pl.videoCountText,
                                                    color = textSecondary,
                                                    fontSize = 12.sp
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        return
    }

    if (showSettingsSheet) {
        AlertDialog(
            onDismissRequest = { showSettingsSheet = false },
            containerColor = surfaceColor,
            title = {
                Column {
                    Text("bramble", fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = textPrimary)
                    Text("A safer space to grow.", fontSize = 12.sp, color = textSecondary)
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Dark theme", color = textPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Switch(checked = darkMode, onCheckedChange = { darkMode = it })
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Private YouTube player", color = textPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Switch(checked = defaultPrivatePlayer, onCheckedChange = { defaultPrivatePlayer = it })
                    }
                    HorizontalDivider()
                    TextButton(onClick = { historyVideos = emptyList() }) {
                        Text("Clear Watch History", color = textPrimary)
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = { showSettingsSheet = false },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (darkMode) BrambleAccentLime else BrambleForestGreen,
                        contentColor = if (darkMode) BrambleDeepPine else BrambleWarmIvory
                    )
                ) {
                    Text("Done")
                }
            }
        )
    }

    Scaffold(
        containerColor = bgColor,
        topBar = {
            Column(modifier = Modifier.background(surfaceColor)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp)
                        .padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "bramble",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = textPrimary
                    )
                    Row {
                        IconButton(onClick = { selectedTab = 3 }) {
                            Icon(Icons.Default.Search, contentDescription = "Search", tint = textPrimary)
                        }
                        IconButton(onClick = { showSettingsSheet = true }) {
                            Icon(Icons.Default.Settings, contentDescription = "Settings", tint = textPrimary)
                        }
                    }
                }

                if (selectedTab == 0 || selectedTab == 1) {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(categories) { cat ->
                            val active = cat == selectedCategory
                            Surface(
                                color = if (active) (if (darkMode) BrambleAccentLime else BrambleForestGreen) else cardColor,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.clickable { selectedCategory = cat }
                            ) {
                                Text(
                                    text = cat,
                                    color = if (active) (if (darkMode) BrambleDeepPine else BrambleWarmIvory) else textPrimary,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp)
                                )
                            }
                        }
                    }
                }
            }
        },
        bottomBar = {
            NavigationBar(containerColor = surfaceColor) {
                NavigationBarItem(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    icon = { Icon(Icons.Default.Home, contentDescription = "Home") },
                    label = { Text("Home", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    icon = { Icon(Icons.Default.Bolt, contentDescription = "Shorts") },
                    label = { Text("Shorts", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = selectedTab == 2,
                    onClick = { selectedTab = 2 },
                    icon = { Icon(Icons.Default.Subscriptions, contentDescription = "Channels") },
                    label = { Text("Channels", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = selectedTab == 3,
                    onClick = { selectedTab = 3 },
                    icon = { Icon(Icons.Default.Search, contentDescription = "Search") },
                    label = { Text("Search", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = selectedTab == 4,
                    onClick = { selectedTab = 4 },
                    icon = { Icon(Icons.Default.Person, contentDescription = "You") },
                    label = { Text("You", fontSize = 10.sp) }
                )
            }
        }
    ) { padding ->
        when (selectedTab) {
            0 -> {
                if (isLoading) {
                    Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = textPrimary)
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize().padding(padding),
                        verticalArrangement = Arrangement.spacedBy(18.dp),
                        contentPadding = PaddingValues(bottom = 24.dp)
                    ) {
                        items(feedVideos.take(4), key = { it.videoId }) { video ->
                            YouTubeVideoRow(
                                video = video,
                                isSaved = savedVideos.any { it.videoId == video.videoId },
                                textPrimary = textPrimary,
                                textSecondary = textSecondary,
                                onSelect = openVideo,
                                onOpenChannel = { openFullChannel(video.channelTitle, "", "") },
                                onToggleSave = toggleSave
                            )
                        }
                        if (homeShorts.isNotEmpty()) {
                            item {
                                Column(modifier = Modifier.padding(vertical = 4.dp)) {
                                    Text(
                                        text = "Shorts",
                                        color = textPrimary,
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                                    )
                                    LazyRow(
                                        contentPadding = PaddingValues(horizontal = 14.dp),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        itemsIndexed(homeShorts) { idx, item ->
                                            Column(
                                                modifier = Modifier
                                                    .width(128.dp)
                                                    .clickable { activeShortsStart = homeShorts to idx }
                                            ) {
                                                AsyncImage(
                                                    model = item.thumbnailUrl,
                                                    contentDescription = item.title,
                                                    contentScale = ContentScale.Crop,
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .aspectRatio(9f / 16f)
                                                        .clip(RoundedCornerShape(12.dp))
                                                        .background(BrambleDeepPine)
                                                )
                                                Spacer(modifier = Modifier.height(6.dp))
                                                Text(
                                                    text = item.title,
                                                    color = textPrimary,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        items(feedVideos.drop(4), key = { it.videoId }) { video ->
                            YouTubeVideoRow(
                                video = video,
                                isSaved = savedVideos.any { it.videoId == video.videoId },
                                textPrimary = textPrimary,
                                textSecondary = textSecondary,
                                onSelect = openVideo,
                                onOpenChannel = { openFullChannel(video.channelTitle, "", "") },
                                onToggleSave = toggleSave
                            )
                        }
                    }
                }
            }

            1 -> {
                if (isLoading) {
                    Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = textPrimary)
                    }
                } else {
                    LazyVerticalGrid(
                        columns = GridCells.Fixed(2),
                        modifier = Modifier.fillMaxSize().padding(padding),
                        contentPadding = PaddingValues(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        itemsIndexed(shortsGrid) { idx, item ->
                            Column(
                                modifier = Modifier.clickable {
                                    activeShortsStart = shortsGrid to idx
                                }
                            ) {
                                AsyncImage(
                                    model = item.thumbnailUrl,
                                    contentDescription = item.title,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .aspectRatio(9f / 16f)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(BrambleDeepPine)
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = item.title,
                                    color = textPrimary,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }

            2 -> {
                // Lightweight Subscriptions & Channel Directory (channel dumps only load while opened)
                LazyColumn(
                    modifier = Modifier.fillMaxSize().padding(padding),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(16.dp)
                ) {
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedTextField(
                                value = channelLookupInput,
                                onValueChange = { channelLookupInput = it },
                                placeholder = { Text("Open or follow any channel...") },
                                singleLine = true,
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.weight(1f)
                            )
                            Button(
                                onClick = {
                                    val q = channelLookupInput.trim()
                                    if (q.isNotBlank()) {
                                        if (!subscribedChannels.any { it.equals(q, ignoreCase = true) }) {
                                            subscribedChannels = listOf(q) + subscribedChannels
                                        }
                                        openFullChannel(q, "", "")
                                        channelLookupInput = ""
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = BrambleForestGreen)
                            ) {
                                Text("Open")
                            }
                        }
                    }

                    item {
                        Text(
                            text = "Subscriptions — Tap any channel to load all videos, Shorts, live streams & playlists",
                            color = textSecondary,
                            fontSize = 12.sp
                        )
                    }

                    items(subscribedChannels, key = { "sub_dir_$it" }) { chName ->
                        Surface(
                            color = cardColor,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { openFullChannel(chName, "", "") }
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                ChannelAvatarBadge(
                                    name = chName,
                                    avatarUrl = channelAvatarCache[chName].orEmpty(),
                                    sizeDp = 46
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(chName, color = textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                    Text("View channel", color = textSecondary, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }

            3 -> {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .padding(top = 12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            placeholder = { Text("Search YouTube channels & videos...") },
                            singleLine = true,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(1f)
                        )
                        Button(
                            onClick = {
                                scope.launch {
                                    isSearching = true
                                    val bundle = runCatching {
                                        YouTubeRepository.fetchSearchBundle(searchQuery)
                                    }.getOrNull()
                                    searchChannels = bundle?.channels.orEmpty()
                                    searchResults = bundle?.videos.orEmpty()
                                    searchShorts = bundle?.shorts.orEmpty()
                                    isSearching = false
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = BrambleForestGreen)
                        ) {
                            Text("Search")
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    if (isSearching) {
                        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(color = textPrimary)
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.spacedBy(18.dp),
                            contentPadding = PaddingValues(bottom = 24.dp)
                        ) {
                            if (searchChannels.isNotEmpty()) {
                                item {
                                    Text(
                                        text = "Channels",
                                        color = textPrimary,
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 16.dp)
                                    )
                                }
                                items(searchChannels, key = { "sr_ch_${it.channelId}_${it.handle}" }) { ch ->
                                    Surface(
                                        color = cardColor,
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 16.dp)
                                            .clickable { openFullChannel(ch.name, ch.handle, ch.channelId) }
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(12.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                                        ) {
                                            ChannelAvatarBadge(
                                                name = ch.name,
                                                avatarUrl = ch.avatarUrl,
                                                sizeDp = 50
                                            )
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(ch.name, color = textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                                Text("${ch.handle} · ${ch.subscribers}", color = textSecondary, fontSize = 12.sp)
                                            }
                                            Text(
                                                text = "View",
                                                color = if (darkMode) BrambleAccentLime else BrambleForestGreen,
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }
                            }

                            if (searchShorts.isNotEmpty()) {
                                item {
                                    LazyRow(
                                        contentPadding = PaddingValues(horizontal = 16.dp),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        itemsIndexed(searchShorts) { idx, item ->
                                            Column(
                                                modifier = Modifier
                                                    .width(120.dp)
                                                    .clickable { activeShortsStart = searchShorts to idx }
                                            ) {
                                                AsyncImage(
                                                    model = item.thumbnailUrl,
                                                    contentDescription = item.title,
                                                    contentScale = ContentScale.Crop,
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .aspectRatio(9f / 16f)
                                                        .clip(RoundedCornerShape(10.dp))
                                                        .background(BrambleDeepPine)
                                                )
                                                Spacer(modifier = Modifier.height(4.dp))
                                                Text(
                                                    text = item.title,
                                                    color = textPrimary,
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            items(searchResults, key = { "sr_${it.videoId}" }) { video ->
                                YouTubeVideoRow(
                                    video = video,
                                    isSaved = savedVideos.any { it.videoId == video.videoId },
                                    textPrimary = textPrimary,
                                    textSecondary = textSecondary,
                                    onSelect = openVideo,
                                    onOpenChannel = { openFullChannel(video.channelTitle, "", "") },
                                    onToggleSave = toggleSave
                                )
                            }
                        }
                    }
                }
            }

            4 -> {
                LazyColumn(
                    modifier = Modifier.fillMaxSize().padding(padding),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Your Library", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = textPrimary)
                            OutlinedButton(onClick = { showSettingsSheet = true }) {
                                Icon(Icons.Default.Settings, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Settings", color = textPrimary)
                            }
                        }
                    }
                    item {
                        Text("Watch History (${historyVideos.size})", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = textPrimary)
                    }
                    items(historyVideos, key = { "hist_${it.videoId}" }) { video ->
                        YouTubeVideoRow(
                            video = video,
                            isSaved = savedVideos.any { it.videoId == video.videoId },
                            textPrimary = textPrimary,
                            textSecondary = textSecondary,
                            onSelect = openVideo,
                            onOpenChannel = { openFullChannel(video.channelTitle, "", "") },
                            onToggleSave = toggleSave
                        )
                    }
                    item {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Watch Later (${savedVideos.size})", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = textPrimary)
                    }
                    items(savedVideos, key = { "saved_${it.videoId}" }) { video ->
                        YouTubeVideoRow(
                            video = video,
                            isSaved = true,
                            textPrimary = textPrimary,
                            textSecondary = textSecondary,
                            onSelect = openVideo,
                            onOpenChannel = { openFullChannel(video.channelTitle, "", "") },
                            onToggleSave = toggleSave
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun YouTubeVideoRow(
    video: YouTubeFeedItem,
    isSaved: Boolean,
    textPrimary: Color,
    textSecondary: Color,
    onSelect: (YouTubeFeedItem) -> Unit,
    onOpenChannel: () -> Unit = {},
    onToggleSave: (YouTubeFeedItem) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onSelect(video) }
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .background(BrambleDeepPine)
        ) {
            AsyncImage(
                model = video.thumbnailUrl,
                contentDescription = video.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
            Text(
                text = video.duration,
                color = Color.White,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(8.dp)
                    .background(Color.Black.copy(alpha = 0.8f), RoundedCornerShape(6.dp))
                    .padding(horizontal = 6.dp, vertical = 2.dp)
            )
        }
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Top
        ) {
            Box(modifier = Modifier.clickable { onOpenChannel() }) {
                ChannelAvatarBadge(
                    name = video.channelTitle,
                    avatarUrl = video.channelAvatarUrl,
                    sizeDp = 36
                )
            }
            Column(
                modifier = Modifier
                    .weight(1f)
                    .clickable { onSelect(video) }
            ) {
                Text(
                    text = video.title,
                    color = textPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = "${video.channelTitle} · ${video.views} views · ${video.publishedText}",
                    color = textSecondary,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.clickable { onOpenChannel() }
                )
            }
            IconButton(onClick = { onToggleSave(video) }) {
                Icon(
                    imageVector = if (isSaved) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                    contentDescription = "Save video",
                    tint = textPrimary
                )
            }
        }
    }
}
