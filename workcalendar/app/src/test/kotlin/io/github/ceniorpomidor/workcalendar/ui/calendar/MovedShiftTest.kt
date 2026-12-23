package io.github.ceniorpomidor.workcalendar.ui.calendar

import io.github.ceniorpomidor.workcalendar.domain.model.Shift
import io.github.ceniorpomidor.workcalendar.domain.model.ShiftStatus
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.time.LocalDate

class MovedShiftTest {
    private val date = LocalDate.of(2026, 12, 25)
    private val shift = Shift(date = date, plannedStart = date.atTime(9, 0), plannedEnd = date.plusDays(1).atTime(9, 0))

    @Test
    fun onlyHistoryRecordsAreHidden() {
        val original = shift.copy(status = ShiftStatus.MOVED, movedToDate = date.minusDays(1))
        assertTrue(original.isVisible)
        assertFalse(original.shownOnCalendar)
        assertFalse(shift.copy(status = ShiftStatus.DELETED).shownOnCalendar)
        assertTrue(shift.copy(status = ShiftStatus.CANCELLED).shownOnCalendar)
        assertEquals(listOf(shift), listOf(original, shift).filter { it.shownOnCalendar })
    }

    @Test
    fun transferIsIndependentOfPersonalNote() {
        val moved = shift.copy(movedFromDate = date.plusDays(1))
        val day = DayInfo(
            date = date, shifts = listOf(moved), absence = null, holidayName = null,
            specialDayOff = false, publicHoliday = false, note = "Забрать ключи",
            state = DayState.PLANNED, lines = emptyList(), earned = null, hasExtra = false,
        )
        assertEquals("Забрать ключи", day.note)
        assertEquals(listOf("Смена перенесена с 26.12.2026"), day.transferNotes)
        assertEquals(day.transferNotes, day.copy(note = null).transferNotes)
        assertTrue(day.copy(shifts = listOf(shift)).transferNotes.isEmpty())
        assertEquals(listOf("Смена перенесена с 01.01.2027"), day.copy(shifts = listOf(moved.copy(movedFromDate = date.plusDays(7)))).transferNotes)
    }
}
