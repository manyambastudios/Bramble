/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Material 3 Theme Configuration
 * Package: com.bramble.kidsafe.ui.theme
 */

package com.bramble.kidsafe.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

private val LightColorScheme = lightColorScheme(
    primary = BrambleForestGreen,
    onPrimary = BrambleWarmIvory,
    primaryContainer = BrambleSageGreen.copy(alpha = 0.2f),
    onPrimaryContainer = BrambleDeepPine,
    secondary = BrambleSageGreen,
    onSecondary = BrambleDeepPine,
    tertiary = BrambleAccentLime,
    onTertiary = BrambleDeepPine,
    background = BrambleWarmIvory,
    onBackground = BrambleCharcoal,
    surface = BrambleWarmIvory,
    onSurface = BrambleCharcoal,
    surfaceVariant = BrambleWarmIvory,
    onSurfaceVariant = BrambleForestGreen
)

private val DarkColorScheme = darkColorScheme(
    primary = BrambleSageGreen,
    onPrimary = BrambleDeepPine,
    primaryContainer = BrambleForestGreen,
    onPrimaryContainer = BrambleWarmIvory,
    secondary = BrambleAccentLime,
    onSecondary = BrambleDeepPine,
    tertiary = BrambleAccentLime,
    onTertiary = BrambleDeepPine,
    background = BrambleDeepPine,
    onBackground = BrambleWarmIvory,
    surface = BrambleForestGreen,
    onSurface = BrambleWarmIvory,
    surfaceVariant = BrambleDeepPine,
    onSurfaceVariant = BrambleSageGreen
)

@Composable
fun BrambleTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            window.statusBarColor = if (darkTheme) BrambleDeepPine.toArgb() else BrambleForestGreen.toArgb()
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = false
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        content = content
    )
}
