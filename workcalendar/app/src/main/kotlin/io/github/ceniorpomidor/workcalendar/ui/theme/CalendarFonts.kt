package io.github.ceniorpomidor.workcalendar.ui.theme

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import io.github.ceniorpomidor.workcalendar.R
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarFont

/** Optional user-supplied fonts are bundled only in local test builds. */
@Composable
internal fun calendarFontFamily(font: CalendarFont): FontFamily {
    val context = LocalContext.current
    return remember(context, font) {
        val id = font.resourceName?.let { context.resources.getIdentifier(it, "font", context.packageName) } ?: 0
        FontFamily(Font(if (id == 0) R.font.calendar_inter else id))
    }
}
