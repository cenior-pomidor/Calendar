package io.github.ceniorpomidor.workcalendar.ui.calendar

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.ceniorpomidor.workcalendar.data.repo.importedFontFile
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarFont
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarSettings
import io.github.ceniorpomidor.workcalendar.domain.util.Formats
import io.github.ceniorpomidor.workcalendar.ui.theme.calendarFontFamily
import io.github.ceniorpomidor.workcalendar.ui.windows.DarkWindowsStatus
import io.github.ceniorpomidor.workcalendar.ui.windows.LocalWindows
import io.github.ceniorpomidor.workcalendar.ui.windows.WindowsFont
import io.github.ceniorpomidor.workcalendar.ui.windows.WindowsPalette
import io.github.ceniorpomidor.workcalendar.ui.windows.bevel
import java.time.DayOfWeek
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale

@Immutable
internal data class CalendarStyle(
    val custom: Boolean,
    val englishOnly: Boolean,
    val background: Color,
    val backgroundEnd: Color,
    val paper: Color,
    val ink: Color,
    val accent: Color,
    val titleStyle: TextStyle,
    val windows: WindowsPalette? = null,
) {
    val darkWindows get() = windows?.dark == true
    val markerFont get() = if (windows == null) null else WindowsFont
    val dark get() = paper.luminance() < 0.4f
    val rule get() = ink.copy(alpha = 0.13f)
    val secondaryInk get() = if (darkWindows) Color(0xFFE2ECFA) else lerp(ink, paper, 0.18f)
    val holiday get() = when {
        darkWindows -> DarkWindowsStatus.holiday
        dark -> Color(0xFFFFC8BC)
        else -> Color(0xFF853C36)
    }
    val onAccent get() = if (dark) Color(0xFF15191D) else Color.White
    val weekdayStyle get() = titleStyle.copy(fontSize = if (windows != null) 13.sp else if (!custom) 11.sp else 14.sp)

    fun dateStyle(small: Boolean) = titleStyle.copy(
        fontSize = if (small) 12.sp else if (!custom) 16.sp else 22.sp,
        fontFeatureSettings = "tnum",
    )

    fun monthTitle(month: YearMonth): String = if (englishOnly) {
        month.format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH))
    } else Formats.monthTitle(month)

    fun weekday(day: DayOfWeek): String = if (englishOnly) {
        day.getDisplayName(java.time.format.TextStyle.SHORT, Locale.ENGLISH)
    } else Formats.weekdayShort(day)
}

@Composable
internal fun calendarStyle(settings: CalendarSettings): CalendarStyle {
    LocalWindows.current?.let { w ->
        val title = MaterialTheme.typography.titleLarge.copy(lineHeight = androidx.compose.ui.unit.TextUnit.Unspecified)
        return CalendarStyle(false, false, w.face, w.face, w.well, w.text, w.link, title, w)
    }
    val context = LocalContext.current
    val imported = settings.importedFonts.firstOrNull {
        it.id == settings.customFontId && importedFontFile(context, it.id)?.isFile == true
    }
    val font = if (settings.customFontId != null && imported == null) CalendarFont.STANDARD else settings.font
    val custom = imported != null || font != CalendarFont.STANDARD
    val scheme = MaterialTheme.colorScheme
    val type = TextStyle(
        fontFamily = calendarFontFamily(font, imported),
        fontSize = if (!custom) 22.sp else 30.sp,
        platformStyle = PlatformTextStyle(includeFontPadding = false),
    )
    return CalendarStyle(custom, imported?.englishOnly ?: font.englishOnly, scheme.surface, scheme.surfaceContainer, scheme.surface, scheme.onSurface, scheme.primary, type)
}

internal fun Modifier.calendarBackdrop(style: CalendarStyle): Modifier =
    if (style.windows != null) this else background(Brush.verticalGradient(listOf(style.background, style.backgroundEnd)))

internal fun Modifier.calendarSheet(style: CalendarStyle, textured: Boolean = false): Modifier {
    style.windows?.let { w ->
        return if (textured) background(w.well).bevel(w, inset = true).padding(2.dp)
        else bevel(w, inset = true).padding(2.dp)
    }
    val shape = RoundedCornerShape(12.dp)
    return clip(shape).background(style.paper).border(1.dp, style.rule, shape)
}

@Composable
internal fun CalendarDate(
    number: Int,
    style: CalendarStyle,
    today: Boolean,
    holiday: Boolean,
    small: Boolean,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
) {
    val type = style.dateStyle(small)
    Box(modifier, contentAlignment = Alignment.Center) {
        val w = style.windows
        val badge = if (w != null) {
            when {
                selected -> Modifier.background(w.selection).padding(horizontal = if (w.dark) 1.dp else 5.dp)
                today -> Modifier.border(1.dp, w.link).padding(horizontal = if (w.dark) 1.dp else 4.dp)
                else -> Modifier
            }
        } else if (today) Modifier.background(style.accent, CircleShape).padding(horizontal = 4.dp) else Modifier
        BasicText(
            number.toString(),
            modifier = badge,
            style = type.copy(color = when {
                w != null && selected -> Color.White
                w != null && today -> w.link
                today -> style.onAccent
                holiday -> style.holiday
                else -> style.ink
            }),
            maxLines = 1,
            softWrap = false,
            autoSize = TextAutoSize.StepBased(8.sp, type.fontSize, 1.sp),
        )
    }
}
