package io.github.ceniorpomidor.workcalendar.ui.windows

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontSynthesis
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.ceniorpomidor.workcalendar.R

/** Null outside the Windows desktop. Both variants use the same inset and raised controls. */
internal val LocalWindows = staticCompositionLocalOf<WindowsPalette?> { null }

@Immutable
internal class WindowsPalette(val dark: Boolean) {
    private fun tone(day: Long, night: Long) = Color(if (dark) night else day)
    val press = WindowsPress(this)
    val face = tone(0xFFDCE0E3, 0xFF40464A)
    val light = tone(0xFFF9FBFC, 0xFF737C82)
    val edge = tone(0xFF91999F, 0xFF25292D)
    val shadow = tone(0xFF515A61, 0xFF101416)
    val well = tone(0xFFF8FAFB, 0xFF252A2E)
    val text = tone(0xFF101419, 0xFFF7F9FA)
    val muted = tone(0xFF394550, 0xFFD5DFE5)
    val blue = tone(0xFF004D9D, 0xFF003586)
    val selection = tone(0xFF005DB5, 0xFF0067BA)
    val header = Brush.horizontalGradient(listOf(blue, tone(0xFF006ABB, 0xFF0062B4), tone(0xFF329CE4, 0xFF2688C8)))
    val weekday = tone(0xFFB6D1F3, 0xFF465F85)
    val desktop = tone(0xFF5FD8D4, 0xFF202C30)
    val glass = tone(0xFFC9EAE9, 0xFF424D53)
    val link = tone(0xFF003E88, 0xFFB2DCFF)
    val scheme: ColorScheme = (if (dark) darkColorScheme() else lightColorScheme()).copy(
        primary = link, onPrimary = well, primaryContainer = weekday, onPrimaryContainer = text,
        secondary = link, onSecondary = well, secondaryContainer = selection, onSecondaryContainer = Color.White,
        tertiary = link, onTertiary = well, tertiaryContainer = weekday, onTertiaryContainer = text,
        background = face, onBackground = text, surface = face, onSurface = text,
        surfaceDim = edge, surfaceBright = light, surfaceTint = Color.Transparent,
        surfaceVariant = well, onSurfaceVariant = muted, outline = muted, outlineVariant = edge,
        surfaceContainerLowest = well, surfaceContainerLow = face, surfaceContainer = face,
        surfaceContainerHigh = face, surfaceContainerHighest = well,
        inverseSurface = text, inverseOnSurface = well, inversePrimary = weekday,
    )
}

internal val LightWindows = WindowsPalette(false)
internal val DarkWindows = WindowsPalette(true)
private val square = RoundedCornerShape(0.dp)
internal val WindowsShapes = Shapes(square, square, square, square, square)
internal val WindowsFont = FontFamily(Font(R.font.windows_pixeloid_mono))

private fun face(size: Int, line: Int, bold: Boolean = false) = TextStyle(
    fontFamily = WindowsFont,
    fontSynthesis = FontSynthesis.None,
    fontSize = size.sp,
    lineHeight = line.sp,
    fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal,
    letterSpacing = 0.sp,
)

internal val WindowsTypography = Typography(
    displayLarge = face(50, 60, true), displayMedium = face(40, 50, true), displaySmall = face(32, 40, true),
    headlineLarge = face(28, 36, true), headlineMedium = face(24, 32, true), headlineSmall = face(19, 26, true),
    titleLarge = face(18, 24, true), titleMedium = face(15, 20, true), titleSmall = face(14, 19, true),
    bodyLarge = face(15, 21), bodyMedium = face(14, 20), bodySmall = face(12, 17),
    labelLarge = face(14, 19), labelMedium = face(12, 16), labelSmall = face(11, 15),
)
