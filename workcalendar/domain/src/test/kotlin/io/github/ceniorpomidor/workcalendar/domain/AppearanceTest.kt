package io.github.ceniorpomidor.workcalendar.domain

import io.github.ceniorpomidor.workcalendar.domain.backup.BackupCodec
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarFont
import io.github.ceniorpomidor.workcalendar.domain.color.ThemeColors
import io.github.ceniorpomidor.workcalendar.domain.color.Tones
import io.github.ceniorpomidor.workcalendar.domain.model.ColorPalette
import io.github.ceniorpomidor.workcalendar.domain.model.NavItem
import io.github.ceniorpomidor.workcalendar.domain.model.ThemeMode
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class AppearanceTest {
    private fun ThemeColors.pairs(): Map<String, Pair<Int, Int>> = mapOf(
        "primary" to (onPrimary to primary),
        "primaryContainer" to (onPrimaryContainer to primaryContainer),
        "secondaryContainer" to (onSecondaryContainer to secondaryContainer),
        "tertiaryContainer" to (onTertiaryContainer to tertiaryContainer),
        "surface" to (onSurface to surface),
        "surfaceVariant" to (onSurfaceVariant to surfaceContainerHighest),
        "inverse" to (inverseOnSurface to inverseSurface),
    )

    @Test
    fun `Windows mode round trips without replacing the ordinary font or palette`() {
        val old = BackupCodec.decode(
            """{"settings":{"theme":"SYSTEM","calendar":{"font":"INNER_CITY"},"appearance":{"palette":"CUSTOM","customHue":55,"pureBlack":true}}}""",
        )
        assertEquals(false, old.settings.appearance.windowsDark)
        for (dark in listOf(true, false)) {
            val windows = old.settings.copy(theme = ThemeMode.WINDOWS, appearance = old.settings.appearance.copy(windowsDark = dark))
            val restored = BackupCodec.decode(BackupCodec.encode(old.copy(settings = windows))).settings
            assertEquals(ThemeMode.WINDOWS, restored.theme)
            assertEquals(dark, restored.appearance.windowsDark)
            assertEquals(CalendarFont.INNER_CITY, restored.calendar.font)
            assertEquals(ColorPalette.CUSTOM, restored.appearance.palette)
            assertEquals(55, restored.appearance.customHue)
            assertTrue(restored.appearance.pureBlack)
            val system = restored.copy(theme = ThemeMode.SYSTEM)
            assertEquals(system, BackupCodec.decode(BackupCodec.encode(old.copy(settings = system))).settings)
        }
    }

    @Test
    fun `retired calendar styles keep the rest of the saved settings`() {
        for (name in listOf("OFFICE", "BANDS", "COMIC", "AURORA", "CLASSIC", "GRAFFITI")) {
            val json = """{"settings":{"calendar":{"art":"$name","showHolidays":false}}}"""
            val backup = BackupCodec.decode(json)
            assertEquals(CalendarFont.STANDARD, backup.settings.calendar.font)
            assertEquals(false, backup.settings.calendar.showHolidays)
            assertEquals(backup, BackupCodec.decode(BackupCodec.encode(backup)))
        }
    }

    @Test
    fun `calendar font survives backup round trip`() {
        for (font in CalendarFont.entries) {
            val backup = BackupCodec.decode("""{"settings":{"calendar":{"font":"${font.name}"}}}""")
            assertEquals(font, backup.settings.calendar.font)
            assertEquals(backup, BackupCodec.decode(BackupCodec.encode(backup)))
        }
    }

    @Test
    fun `removed built in fonts preserve the other settings`() {
        for (name in listOf("RUTHLESS", "URBAN_DECAY")) {
            val backup = BackupCodec.decode("""{"settings":{"calendar":{"font":"$name","showHolidays":false}}}""")
            assertEquals(CalendarFont.STANDARD, backup.settings.calendar.font)
            assertEquals(false, backup.settings.calendar.showHolidays)
        }
    }

    @Test
    fun `deleting the selected imported font returns to standard`() {
        val a = io.github.ceniorpomidor.workcalendar.domain.model.ImportedCalendarFont("a".repeat(64), "Example", false)
        val b = a.copy(id = "b".repeat(64))
        val calendar = io.github.ceniorpomidor.workcalendar.domain.model.CalendarSettings(
            font = CalendarFont.INNER_CITY, importedFonts = listOf(a, b), customFontId = a.id,
        )
        val otherDeleted = calendar.withoutImportedFont(b.id)
        assertEquals(a.id, otherDeleted.customFontId)
        val selectedDeleted = calendar.withoutImportedFont(a.id)
        assertEquals(null, selectedDeleted.customFontId)
        assertEquals(CalendarFont.STANDARD, selectedDeleted.font)
        assertEquals(listOf(b), selectedDeleted.importedFonts)
        val saved = BackupCodec.decode(BackupCodec.encode(
            io.github.ceniorpomidor.workcalendar.domain.backup.BackupFile(
                settings = io.github.ceniorpomidor.workcalendar.domain.model.AppSettings(calendar = calendar),
            ),
        ))
        assertEquals(calendar, saved.settings.calendar)
    }

    @Test
    fun `text is readable in every palette`() {
        for (palette in ColorPalette.entries) {
            for (dark in listOf(false, true)) {
                for (black in listOf(false, true)) {
                    val colors = ThemeColors.of(palette, customHue = 123, dark = dark, pureBlack = black)
                    for ((role, pair) in colors.pairs()) {
                        val contrast = Tones.contrast(pair.first, pair.second)
                        assertTrue(contrast >= 4.5, "$palette dark=$dark black=$black $role: $contrast")
                    }
                }
            }
        }
    }

    @Test
    fun `tones have the requested lightness`() {
        for (hue in 0 until 360 step 15) {
            for (tone in listOf(10, 30, 40, 80, 90, 98)) {
                val color = Tones.color(tone.toDouble(), hue.toDouble(), 0.12)
                assertEquals(tone.toDouble(), Tones.tone(color), 0.7, "hue $hue tone $tone")
            }
        }
        val graphite = ThemeColors.of(ColorPalette.GRAPHITE, 0, dark = false).primary
        assertEquals(graphite shr 16 and 0xFF, graphite and 0xFF)
        assertEquals(0xFF000000.toInt(), ThemeColors.of(ColorPalette.BLUE, 0, dark = true, pureBlack = true).background)
    }

    @Test
    fun `bottom bar always has the calendar and settings and at most five items`() {
        assertEquals(listOf(NavItem.CALENDAR, NavItem.SETTINGS), NavItem.normalize(emptyList()))
        assertEquals(
            listOf(NavItem.CALENDAR, NavItem.ALARM, NavItem.FINANCE, NavItem.SETTINGS),
            NavItem.normalize(listOf(NavItem.ALARM, NavItem.FINANCE, NavItem.ALARM)),
        )
        assertEquals(
            listOf(NavItem.SETTINGS, NavItem.CALENDAR, NavItem.FINANCE, NavItem.STATS, NavItem.HISTORY),
            NavItem.normalize(listOf(NavItem.SETTINGS, NavItem.CALENDAR, NavItem.FINANCE, NavItem.STATS, NavItem.HISTORY, NavItem.SEARCH)),
        )
    }
}
