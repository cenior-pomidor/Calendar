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
import io.github.ceniorpomidor.workcalendar.ui.theme.StatusPalette

/** Null outside the Windows desktop. Both variants use the same inset and raised controls. */
internal val LocalWindows = staticCompositionLocalOf<WindowsPalette?> { null }

@Immutable
internal class WindowsPalette(val dark: Boolean) {
    private fun tone(day: Long, night: Long) = Color(if (dark) night else day)
    val press = WindowsPress(this)
    val face = tone(0xFFDCE0E3, 0xFF1A2029)
    val light = tone(0xFFF9FBFC, 0xFF566579)
    val edge = tone(0xFF91999F, 0xFF0D1016)
    val shadow = tone(0xFF515A61, 0xFF020409)
    val well = tone(0xFFF8FAFB, 0xFF080C13)
    val text = tone(0xFF101419, 0xFFF5F9FF)
    val muted = tone(0xFF394550, 0xFFCED8E6)
    val blue = tone(0xFF004D9D, 0xFF071D47)
    val selection = tone(0xFF005DB5, 0xFF064D9F)
    val header = Brush.horizontalGradient(listOf(blue, tone(0xFF006ABB, 0xFF083972), tone(0xFF329CE4, 0xFF07548F)))
    val weekday = tone(0xFFB6D1F3, 0xFF162B47)
    val desktop = tone(0xFF5FD8D4, 0xFF060B10)
    val glass = tone(0xFFC9EAE9, 0xFF192631)
    val link = tone(0xFF003E88, 0xFF91CDFF)
    val selectionBorder = if (dark) Color(0xFF80D5FF) else selection
    val note = tone(0xFFFFF17B, 0xFFFFAADD)
    val scheme: ColorScheme = (if (dark) darkColorScheme() else lightColorScheme()).copy(
        primary = link, onPrimary = well, primaryContainer = weekday, onPrimaryContainer = text,
        secondary = link, onSecondary = well, secondaryContainer = selection, onSecondaryContainer = Color.White,
        tertiary = link, onTertiary = well, tertiaryContainer = weekday, onTertiaryContainer = text,
        background = face, onBackground = text, surface = face, onSurface = text,
        surfaceDim = edge, surfaceBright = light, surfaceTint = Color.Transparent,
        surfaceVariant = well, onSurfaceVariant = muted, outline = muted, outlineVariant = if (dark) light else edge,
        surfaceContainerLowest = well, surfaceContainerLow = face, surfaceContainer = face,
        surfaceContainerHigh = face, surfaceContainerHighest = well,
        inverseSurface = text, inverseOnSurface = well, inversePrimary = weekday,
    )
}

internal val LightWindows = WindowsPalette(false)
internal val DarkWindows = WindowsPalette(true)

/** Opaque fills with matching light labels, shared by calendar days, details and finance. */
internal val DarkWindowsStatus = StatusPalette(
    planned = Color(0xFF103761), onPlanned = Color(0xFFA3D8FF),
    inProgress = Color(0xFF004853), onInProgress = Color(0xFF7CFFFF),
    awaiting = Color(0xFF573108), onAwaiting = Color(0xFFFFCF78),
    confirmed = Color(0xFF09432D), onConfirmed = Color(0xFF94F5B7),
    missed = Color(0xFF561A21), onMissed = Color(0xFFFFB2AD),
    cancelled = Color(0xFF292E39), onCancelled = Color(0xFFD4DCE9),
    extra = Color(0xFF3D2365), onExtra = Color(0xFFE0C2FF),
    vacation = Color(0xFF334315), onVacation = Color(0xFFD8F78C),
    sick = Color(0xFF521C3B), onSick = Color(0xFFFFB8DF),
    otherAbsence = Color(0xFF253743), onOtherAbsence = Color(0xFFBFE4EF),
    holiday = Color(0xFFFFACA7),
    positive = Color(0xFF85EDAB), negative = Color(0xFFFF9E9A),
    payday = Color(0xFF291E06), onPayday = Color(0xFFFFE08D), paydayAccent = Color(0xFFFFD052),
)

private val square = RoundedCornerShape(0.dp)
internal val WindowsShapes = Shapes(square, square, square, square, square)
internal val WindowsFont = FontFamily(Font(R.font.windows_ark_pixel))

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
