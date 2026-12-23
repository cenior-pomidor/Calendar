package io.github.ceniorpomidor.workcalendar.ui.calendar

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.TextStyle
import io.github.ceniorpomidor.workcalendar.ui.windows.DarkWindows
import io.github.ceniorpomidor.workcalendar.ui.windows.DarkWindowsStatus
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class WindowsContrastTest {
    private val style = with(DarkWindows) {
        CalendarStyle(false, false, face, face, well, text, link, TextStyle.Default, this)
    }

    private fun assertContrast(foreground: Color, background: Color) {
        val a = foreground.luminance()
        val b = background.luminance()
        val contrast = (maxOf(a, b) + 0.05f) / (minOf(a, b) + 0.05f)
        assertTrue(contrast >= 4.5f, "Contrast $contrast for $foreground on $background")
    }

    @Test
    fun distinctFillsAndReadableDayLabels() {
        val fills = CalendarMark.entries.map { it.fill(style) } + style.paper
        assertEquals(fills.size, fills.distinct().size)
        for (mark in CalendarMark.entries) assertContrast(mark.labelColor(style), mark.fill(style))
        for (fill in fills) {
            assertContrast(style.ink, fill)
            assertContrast(style.secondaryInk, fill)
            assertContrast(style.holiday, fill)
            assertContrast(DarkWindows.link, fill)
            assertContrast(DarkWindows.selectionBorder, fill)
        }
        assertContrast(Color.White, DarkWindows.selection)
    }

    @Test
    fun payoutAndNoteBadgesStayVisibleOnShiftDays() {
        with(DarkWindowsStatus) {
            assertContrast(onPayday, payday)
            assertContrast(style.paper, paydayAccent)
            for (mark in CalendarMark.entries) {
                assertContrast(paydayAccent, mark.fill(style))
                assertContrast(DarkWindows.note, mark.fill(style))
            }
        }
    }
}
