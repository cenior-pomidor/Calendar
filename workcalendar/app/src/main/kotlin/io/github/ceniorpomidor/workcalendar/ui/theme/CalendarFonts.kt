package io.github.ceniorpomidor.workcalendar.ui.theme

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.Typeface
import io.github.ceniorpomidor.workcalendar.R
import io.github.ceniorpomidor.workcalendar.data.repo.importedFontFile
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarFont
import io.github.ceniorpomidor.workcalendar.domain.model.ImportedCalendarFont

@Composable
internal fun calendarFontFamily(font: CalendarFont, imported: ImportedCalendarFont? = null): FontFamily {
    val context = LocalContext.current
    return remember(context, font, imported) {
        val file = imported?.let { importedFontFile(context, it.id) }
        if (file?.isFile == true) {
            try {
                return@remember FontFamily(Typeface(android.graphics.Typeface.createFromFile(file)))
            } catch (_: RuntimeException) {
                // A missing or unreadable local file must not prevent opening the calendar.
            }
        }
        val id = font.resourceName?.let { context.resources.getIdentifier(it, "font", context.packageName) } ?: 0
        FontFamily(Font(if (id == 0) R.font.calendar_inter else id))
    }
}
