package com.bramble.kidsafe.media

import android.annotation.SuppressLint
import android.content.Intent
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.ThumbUp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import com.bramble.kidsafe.data.YouTubeFeedItem
import com.bramble.kidsafe.data.YouTubeRepository
import com.bramble.kidsafe.ui.theme.*

@Composable
fun ChannelAvatarBadge(
    name: String,
    avatarUrl: String,
    sizeDp: Int = 36
) {
    if (avatarUrl.isNotBlank()) {
        AsyncImage(
            model = avatarUrl,
            contentDescription = name,
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .size(sizeDp.dp)
                .clip(CircleShape)
                .background(BrambleDeepPine)
        )
    } else {
        Box(
            modifier = Modifier
                .size(sizeDp.dp)
                .clip(CircleShape)
                .background(BrambleForestGreen),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = name.take(2).uppercase(),
                color = BrambleWarmIvory,
                fontSize = (sizeDp / 3).sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

/**
 * Native Jetpack Compose YouTube Watch Screen
 * Supports standard 16:9 playback, real channel profile pictures, Subscribe, Like, Save, Share, and Up Next.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun YouTubeWatchScreen(
    video: YouTubeFeedItem,
    isLiked: Boolean,
    isSaved: Boolean,
    isSubscribed: Boolean,
    defaultPrivatePlayer: Boolean = false,
    darkMode: Boolean = false,
    onToggleLike: () -> Unit,
    onToggleSave: () -> Unit,
    onToggleSubscribe: () -> Unit,
    onOpenChannel: (String) -> Unit = {},
    onSelectVideo: (YouTubeFeedItem) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    var upNext by remember(video.videoId) { mutableStateOf<List<YouTubeFeedItem>>(emptyList()) }
    var expandDesc by remember(video.videoId) { mutableStateOf(false) }

    LaunchedEffect(video.videoId) {
        upNext = runCatching {
            YouTubeRepository.searchLiveYouTube(video.channelTitle)
                .filter { it.videoId != video.videoId }
        }.getOrDefault(emptyList())
    }

    val bgColor = if (darkMode) BrambleDeepPine else BrambleWarmIvory
    val cardColor = if (darkMode) BrambleForestGreen else Color.White
    val textPrimary = if (darkMode) BrambleWarmIvory else BrambleForestGreen
    val textSecondary = if (darkMode) Color(0xFFC7D2B7) else Color(0xFF536B5E)
    val embedHost = if (defaultPrivatePlayer) "https://www.youtube-nocookie.com" else "https://www.youtube.com"

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(bgColor)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .background(if (darkMode) BrambleForestGreen else Color(0xFFFAF8F2))
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    tint = textPrimary
                )
            }
            Text(
                text = video.channelTitle,
                color = textPrimary,
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .background(Color.Black)
        ) {
            AndroidView(
                factory = { ctx ->
                    WebView(ctx).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.mediaPlaybackRequiresUserGesture = false
                        settings.cacheMode = WebSettings.LOAD_DEFAULT
                        webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(
                                view: WebView?,
                                request: WebResourceRequest?
                            ): Boolean {
                                val url = request?.url?.toString().orEmpty()
                                return !url.contains("youtube.com") && !url.contains("youtube-nocookie.com")
                            }
                        }
                    }
                },
                update = { webView ->
                    val embedUrl =
                        "$embedHost/embed/${video.videoId}?autoplay=1&controls=1&rel=0&modestbranding=1&playsinline=1"
                    if (webView.url != embedUrl) {
                        webView.loadUrl(embedUrl)
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = video.title,
                        color = textPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        lineHeight = 24.sp
                    )
                    Text(
                        text = "${video.views} views · ${video.publishedText}",
                        color = textSecondary,
                        fontSize = 12.sp
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .weight(1f)
                                .clickable { onOpenChannel(video.channelTitle) }
                        ) {
                            ChannelAvatarBadge(
                                name = video.channelTitle,
                                avatarUrl = video.channelAvatarUrl,
                                sizeDp = 38
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Text(
                                text = video.channelTitle,
                                color = textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        Button(
                            onClick = onToggleSubscribe,
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (isSubscribed) Color(0xFFC7D2B7) else if (darkMode) BrambleAccentLime else BrambleForestGreen,
                                contentColor = if (isSubscribed || darkMode) BrambleDeepPine else BrambleWarmIvory
                            ),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp)
                        ) {
                            Text(
                                text = if (isSubscribed) "Subscribed" else "Subscribe",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        OutlinedButton(onClick = onToggleLike, shape = RoundedCornerShape(999.dp)) {
                            Icon(
                                imageVector = if (isLiked) Icons.Filled.ThumbUp else Icons.Outlined.ThumbUp,
                                contentDescription = "Like",
                                tint = textPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (isLiked) "Liked" else "Like", color = textPrimary, fontSize = 12.sp)
                        }

                        OutlinedButton(onClick = onToggleSave, shape = RoundedCornerShape(999.dp)) {
                            Icon(
                                imageVector = if (isSaved) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                                contentDescription = "Save",
                                tint = textPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (isSaved) "Saved" else "Save", color = textPrimary, fontSize = 12.sp)
                        }

                        OutlinedButton(
                            onClick = {
                                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_TEXT, "https://www.youtube.com/watch?v=${video.videoId}")
                                }
                                context.startActivity(Intent.createChooser(shareIntent, "Share video"))
                            },
                            shape = RoundedCornerShape(999.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Share,
                                contentDescription = "Share",
                                tint = textPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Share", color = textPrimary, fontSize = 12.sp)
                        }
                    }

                    Surface(
                        color = cardColor,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { expandDesc = !expandDesc }
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = "Description",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = textSecondary
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = video.description,
                                fontSize = 13.sp,
                                color = textPrimary,
                                maxLines = if (expandDesc) 20 else 2,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Up next",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = textPrimary
                    )
                }
            }

            items(upNext, key = { it.videoId }) { next ->
                Surface(
                    color = cardColor,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelectVideo(next) }
                ) {
                    Row(modifier = Modifier.padding(8.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(
                            modifier = Modifier
                                .width(136.dp)
                                .aspectRatio(16f / 9f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(BrambleDeepPine)
                        ) {
                            AsyncImage(
                                model = next.thumbnailUrl,
                                contentDescription = next.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                            Text(
                                text = next.duration,
                                color = Color.White,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .padding(4.dp)
                                    .background(Color.Black.copy(alpha = 0.8f), RoundedCornerShape(4.dp))
                                    .padding(horizontal = 5.dp, vertical = 1.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = next.title,
                                color = textPrimary,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "${next.channelTitle} · ${next.views} views",
                                color = textSecondary,
                                fontSize = 11.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Vertical 9:16 Native YouTube Shorts Player
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun YouTubeShortsScreen(
    shorts: List<YouTubeFeedItem>,
    initialIndex: Int,
    likedIds: Set<String>,
    savedIds: Set<String>,
    defaultPrivatePlayer: Boolean = false,
    onToggleLike: (YouTubeFeedItem) -> Unit,
    onToggleSave: (YouTubeFeedItem) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    var index by remember(initialIndex) {
        mutableStateOf(initialIndex.coerceIn(0, (shorts.size - 1).coerceAtLeast(0)))
    }
    val current = shorts.getOrNull(index) ?: return
    val embedHost = if (defaultPrivatePlayer) "https://www.youtube-nocookie.com" else "https://www.youtube.com"

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BrambleDeepPine)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    tint = BrambleWarmIvory
                )
            }
            Text(
                text = "Shorts · ${index + 1}/${shorts.size}",
                color = BrambleWarmIvory,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold
            )
            Row {
                IconButton(
                    onClick = { if (index > 0) index-- },
                    enabled = index > 0
                ) {
                    Icon(
                        imageVector = Icons.Default.KeyboardArrowUp,
                        contentDescription = "Previous Short",
                        tint = BrambleWarmIvory
                    )
                }
                IconButton(
                    onClick = { if (index < shorts.lastIndex) index++ },
                    enabled = index < shorts.lastIndex
                ) {
                    Icon(
                        imageVector = Icons.Default.KeyboardArrowDown,
                        contentDescription = "Next Short",
                        tint = BrambleWarmIvory
                    )
                }
            }
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .aspectRatio(9f / 16f)
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color.Black)
            ) {
                AndroidView(
                    factory = { ctx ->
                        WebView(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            settings.mediaPlaybackRequiresUserGesture = false
                            webViewClient = WebViewClient()
                        }
                    },
                    update = { webView ->
                        val url =
                            "$embedHost/embed/${current.videoId}?autoplay=1&controls=1&loop=1&playlist=${current.videoId}&playsinline=1&rel=0"
                        if (webView.url != url) {
                            webView.loadUrl(url)
                        }
                    },
                    modifier = Modifier.fillMaxSize()
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = current.title,
                    color = BrambleWarmIvory,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${current.channelTitle} · ${current.views} views",
                    color = Color(0xFFC7D2B7),
                    fontSize = 12.sp
                )
            }
            Row {
                IconButton(onClick = { onToggleLike(current) }) {
                    Icon(
                        imageVector = if (likedIds.contains(current.videoId)) Icons.Filled.ThumbUp else Icons.Outlined.ThumbUp,
                        contentDescription = "Like",
                        tint = if (likedIds.contains(current.videoId)) BrambleAccentLime else BrambleWarmIvory
                    )
                }
                IconButton(onClick = { onToggleSave(current) }) {
                    Icon(
                        imageVector = if (savedIds.contains(current.videoId)) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                        contentDescription = "Save",
                        tint = BrambleWarmIvory
                    )
                }
                IconButton(onClick = {
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, "https://www.youtube.com/shorts/${current.videoId}")
                    }
                    context.startActivity(Intent.createChooser(shareIntent, "Share Short"))
                }) {
                    Icon(
                        imageVector = Icons.Filled.Share,
                        contentDescription = "Share",
                        tint = BrambleWarmIvory
                    )
                }
            }
        }
    }
}
