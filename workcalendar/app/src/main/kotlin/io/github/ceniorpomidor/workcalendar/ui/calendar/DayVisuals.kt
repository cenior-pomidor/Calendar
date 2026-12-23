package io.github.ceniorpomidor.workcalendar.ui.calendar

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kizitonwose.calendar.core.CalendarDay
import com.kizitonwose.calendar.core.DayPosition
import io.github.ceniorpomidor.workcalendar.domain.model.AbsenceType
import io.github.ceniorpomidor.workcalendar.domain.model.Money
import io.github.ceniorpomidor.workcalendar.domain.model.PayoutKind
import io.github.ceniorpomidor.workcalendar.domain.model.ShiftDisplayState
import io.github.ceniorpomidor.workcalendar.domain.pay.PayoutInstance
import io.github.ceniorpomidor.workcalendar.domain.util.Formats
import io.github.ceniorpomidor.workcalendar.ui.theme.AppIcons
import io.github.ceniorpomidor.workcalendar.ui.theme.StatusPalette
import io.github.ceniorpomidor.workcalendar.ui.windows.AlertDialog
import io.github.ceniorpomidor.workcalendar.ui.windows.DarkWindowsStatus
import io.github.ceniorpomidor.workcalendar.ui.windows.Icon
import io.github.ceniorpomidor.workcalendar.ui.windows.TextButton
import io.github.ceniorpomidor.workcalendar.ui.windows.WindowsFont
import io.github.ceniorpomidor.workcalendar.ui.windows.windowShape
import java.time.DayOfWeek
import java.time.LocalDate

fun ShiftDisplayState.colors(p: StatusPalette): Pair<Color, Color> = when (this) {
    ShiftDisplayState.UPCOMING -> p.planned to p.onPlanned
    ShiftDisplayState.IN_PROGRESS -> p.inProgress to p.onInProgress
    ShiftDisplayState.AWAITING_CONFIRMATION -> p.awaiting to p.onAwaiting
    ShiftDisplayState.CONFIRMED -> p.confirmed to p.onConfirmed
    ShiftDisplayState.MISSED -> p.missed to p.onMissed
    ShiftDisplayState.CANCELLED, ShiftDisplayState.MOVED, ShiftDisplayState.DELETED -> p.cancelled to p.onCancelled
    ShiftDisplayState.COVERED -> p.vacation to p.onVacation
}

fun ShiftDisplayState.title(): String = when (this) {
    ShiftDisplayState.UPCOMING -> "Запланирована"
    ShiftDisplayState.IN_PROGRESS -> "Идёт сейчас"
    ShiftDisplayState.AWAITING_CONFIRMATION -> "Завершена, часы не отмечены"
    ShiftDisplayState.CONFIRMED -> "Часы подтверждены"
    ShiftDisplayState.MISSED -> "Не состоялась"
    ShiftDisplayState.CANCELLED -> "Отменена"
    ShiftDisplayState.MOVED -> "Перенесена"
    ShiftDisplayState.COVERED -> "Заменена отсутствием"
    ShiftDisplayState.DELETED -> "Удалена"
}

/** Compact amount for calendar cells: 850, 2,4к, 12к. */
fun compactMoney(value: Money): String {
    val rubles = value.kopecks / 100
    return when {
        rubles < 1000 -> rubles.toString()
        rubles < 10_000 -> "${rubles / 1000},${(rubles % 1000) / 100}к"
        else -> "${rubles / 1000}к"
    }
}

internal enum class CalendarMark(
    val label: String,
    val description: String,
    private val dayInk: Long,
    private val nightInk: Long,
    private val paint: Long,
) {
    SHIFT("Смена", "Смена запланирована", 0xFF355775, 0xFFB7CDE2, 0xFF9CC2DC),
    STARTED("Идёт", "Смена идёт сейчас", 0xFF23635C, 0xFFA0D8CE, 0xFF84C4BC),
    AWAITING("Часы?", "Смена окончена, часы ещё не отмечены", 0xFF7A511E, 0xFFE5C18C, 0xFFE7BB81),
    CONFIRMED("Учтено", "Часы подтверждены", 0xFF3D6144, 0xFFBCD5AC, 0xFFA3C59F),
    EXTRA("Доп.", "Дополнительная смена", 0xFF685182, 0xFFCCBAE2, 0xFFB8A8CF),
    MISSED("Пропуск", "Смена не состоялась", 0xFF873F37, 0xFFE2A8A0, 0xFFDEA096),
    CANCELLED("Отмена", "Смена отменена", 0xFF5D575F, 0xFFCEC5CF, 0xFFC3B9BF),
    MOVED("Перенос", "Смена перенесена", 0xFF545682, 0xFFC4C4E2, 0xFFADAFD1),
    VACATION("Отпуск", "Отпуск", 0xFF506133, 0xFFD0D8A7, 0xFFBDCA8B),
    UNPAID("Б/с", "Отпуск за свой счёт", 0xFF735741, 0xFFE1C6AB, 0xFFD3B695),
    SICK("Больн.", "Больничный", 0xFF834963, 0xFFE6B7C8, 0xFFD9A7BF),
    ABSENCE("Отсут.", "Другое отсутствие", 0xFF575C66, 0xFFD2D3DF, 0xFFB5BDC4),
    ;

    fun ink(style: CalendarStyle) = Color(if (style.dark) nightInk else dayInk)

    // Distinct opaque paints keep neighbouring shifts recognisable even on a black display.
    val windowsNight by lazy {
        with(DarkWindowsStatus) {
            when (this@CalendarMark) {
                SHIFT -> planned to onPlanned
                STARTED -> inProgress to onInProgress
                AWAITING -> awaiting to onAwaiting
                CONFIRMED -> confirmed to onConfirmed
                EXTRA -> extra to onExtra
                MISSED -> missed to onMissed
                CANCELLED -> cancelled to onCancelled
                MOVED -> Color(0xFF282E63) to Color(0xFFC7CEFF)
                VACATION -> vacation to onVacation
                UNPAID -> Color(0xFF492B20) to Color(0xFFFFC5A3)
                SICK -> sick to onSick
                ABSENCE -> otherAbsence to onOtherAbsence
            }
        }
    }

    fun fill(style: CalendarStyle) = if (style.darkWindows) windowsNight.first
        else lerp(style.paper, Color(paint), if (style.dark) 0.30f else 0.80f).copy(alpha = 1f)

    fun labelColor(style: CalendarStyle) = if (style.darkWindows) windowsNight.second else style.ink
}

internal fun DayInfo?.calendarMark(): CalendarMark? = when (this?.state) {
    DayState.OFF, null -> null
    DayState.PLANNED -> CalendarMark.SHIFT
    DayState.IN_PROGRESS -> CalendarMark.STARTED
    DayState.AWAITING -> CalendarMark.AWAITING
    DayState.CONFIRMED -> CalendarMark.CONFIRMED
    DayState.EXTRA -> CalendarMark.EXTRA
    DayState.MISSED -> CalendarMark.MISSED
    DayState.CANCELLED -> CalendarMark.CANCELLED
    DayState.MOVED -> CalendarMark.MOVED
    DayState.VACATION -> if (absence?.type == AbsenceType.UNPAID) CalendarMark.UNPAID else CalendarMark.VACATION
    DayState.SICK -> CalendarMark.SICK
    DayState.OTHER_ABSENCE -> CalendarMark.ABSENCE
}

private val markerText = TextStyle(
    fontSize = 9.sp,
    lineHeight = 11.sp,
    fontWeight = FontWeight.SemiBold,
    platformStyle = PlatformTextStyle(includeFontPadding = false),
)

private val tagShape = RoundedCornerShape(4.dp)

/** Height of [WeekHeader]; the calendar layout reserves exactly this space. */
internal val WEEK_HEADER_HEIGHT = 26.dp

@Composable
internal fun WeekHeader(days: List<DayOfWeek>, style: CalendarStyle) {
    Row(
        Modifier.fillMaxWidth().height(WEEK_HEADER_HEIGHT).then(style.windows?.let { Modifier.background(it.weekday) } ?: Modifier).calendarRule(style.rule),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        for (day in days) {
            val weekend = day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY
            Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                Text(
                    style.weekday(day),
                    style = style.weekdayStyle,
                    color = if (weekend) style.holiday else style.windows?.text ?: style.secondaryInk,
                    maxLines = 1,
                )
            }
        }
    }
}

private fun Modifier.calendarRule(color: Color) = drawBehind {
    drawLine(color, Offset(0f, size.height - 0.5.dp.toPx()), Offset(size.width, size.height - 0.5.dp.toPx()), 0.7.dp.toPx())
}

@Composable
internal fun DayCell(
    day: CalendarDay,
    info: DayInfo?,
    selected: Boolean,
    today: LocalDate,
    showHolidays: Boolean,
    compact: Boolean,
    height: Dp,
    style: CalendarStyle,
    onClick: () -> Unit,
    onLongClick: () -> Unit,
) {
    val inMonth = day.position == DayPosition.MonthDate
    val isToday = day.date == today
    val holiday = showHolidays && info?.specialDayOff == true
    val mark = info.calendarMark()
    val hasNote = !info?.note.isNullOrBlank()
    val hasExtra = info?.hasExtra == true && mark != CalendarMark.EXTRA
    val payouts = info?.payouts.orEmpty()
    val payout = payouts.takeIf { it.isNotEmpty() }?.let { payments ->
        val label = payments.singleOrNull()?.rule?.kind?.let(::payoutMark) ?: "₽"
        label to payments.all { it.payment != null }
    }
    val night = style.darkWindows
    val hasStatus = mark != null || (payout != null && !night)
    val small = height < 38.dp
    val density = LocalDensity.current
    val symbolOnly = small || density.fontScale > 1.25f
    val numberHeight = if (small) 16.dp else if (style.windows != null) 20.dp else 23.dp
    val markerHeight = if (small) 11.dp else if (style.windows != null) 12.dp else 14.dp
    val w = style.windows
    // Reserve both corners together so a single payment or note never shifts the date.
    val dateInsets = if (night && (payout != null || hasNote)) Modifier.padding(horizontal = 14.dp) else Modifier
    val shape = if (w == null) RoundedCornerShape(8.dp) else RectangleShape
    val decoration = if (w != null) {
        val fill = mark?.fill(style) ?: w.well
        if (night) Modifier.drawBehind {
            // A one-pixel seam separates consecutive days of the same colour.
            drawRect(fill, size = size.copy(width = (size.width - 1f).coerceAtLeast(0f), height = (size.height - 1f).coerceAtLeast(0f)))
        } else Modifier.background(fill)
    } else Modifier.padding(1.dp).clip(shape)
        .background(mark?.fill(style) ?: Color.Transparent).border(0.7.dp, style.rule, shape)

    Box(
        Modifier
            .fillMaxWidth()
            .height(height)
            .alpha(when {
                inMonth || (night && selected) -> 1f
                night -> .74f
                else -> .58f
            })
            .then(decoration)
            .then(
                when {
                    !selected -> Modifier
                    w != null -> Modifier.border(if (night) 1.5.dp else 1.dp, w.selectionBorder)
                    else -> Modifier.border(1.5.dp, style.accent, shape)
                },
            )
            .semantics {
                this.selected = selected
                contentDescription = if (payout != null) "День выплаты, ${Formats.date(day.date)}" else Formats.dayTitle(day.date)
                val details = buildList {
                    if (isToday) add("Сегодня")
                    if (mark != null) add(mark.description)
                    if (holiday) add(info.holidayName ?: "Праздничный или перенесённый выходной")
                    if (hasExtra) add("Есть дополнительная смена")
                    for (payment in payouts) add(payment.accessibilityLabel())
                    if (hasNote) add("Есть заметка")
                }
                if (details.isNotEmpty()) stateDescription = details.joinToString(". ")
            }
            .combinedClickable(
                onClickLabel = "Выбрать день",
                onLongClickLabel = "Добавить смену",
                onClick = onClick,
                onLongClick = onLongClick,
            ),
    ) {
        Column(
            Modifier.fillMaxWidth().padding(top = if (small) 0.dp else 2.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            CalendarDate(
                number = day.date.dayOfMonth,
                style = style,
                today = isToday,
                selected = selected,
                holiday = holiday,
                small = small,
                modifier = Modifier.fillMaxWidth().height(numberHeight).then(dateInsets),
            )
            if (hasStatus) {
                Row(
                    Modifier.fillMaxWidth().height(markerHeight).padding(horizontal = 1.dp),
                    horizontalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterHorizontally),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (mark != null) {
                        if (w != null) {
                            BasicText(
                                if (night && hasExtra) "+${mark.label}" else mark.label,
                                modifier = Modifier.weight(1f, fill = false),
                                style = markerText.copy(
                                    fontFamily = WindowsFont, fontWeight = FontWeight.Normal, color = mark.labelColor(style),
                                    lineHeight = if (night) TextUnit.Unspecified else markerText.lineHeight,
                                ),
                                maxLines = 1,
                                autoSize = if (night) TextAutoSize.StepBased(4.sp, 11.sp, .5.sp)
                                    else TextAutoSize.StepBased(7.sp, 10.sp, .5.sp),
                            )
                        } else {
                            Text(mark.label, modifier = Modifier.weight(1f, fill = false), style = markerText,
                                color = style.ink, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    if (!night && payout != null) PayoutTag(payout.first, payout.second, style, symbolOnly)
                }
            }
            if (info != null && !small) {
                val lineHeight = with(density) { markerText.lineHeight.toDp() }
                val available = height - numberHeight - (if (hasStatus) markerHeight else 0.dp) - 5.dp
                val lineBudget = (available.value / lineHeight.value).toInt().coerceIn(0, 3)
                val details = when (mark) {
                    CalendarMark.VACATION, CalendarMark.UNPAID, CalendarMark.SICK, CalendarMark.CANCELLED, CalendarMark.MISSED -> emptyList()
                    else -> info.lines
                }
                val showEarnings = height >= 60.dp && info.earned != null && lineBudget > 0
                if (!compact) {
                    val reserved = if (showEarnings) 1 else 0
                    val count = lineBudget - reserved
                    if (w != null && count == 1 && details.size == 2 && details.all { it.length == 5 && it[2] == ':' }) {
                        val range = details.joinToString("–") { it.removeSuffix(":00") }
                        BasicText(
                            range, modifier = Modifier.padding(horizontal = 3.dp),
                            style = markerText.copy(fontFamily = WindowsFont, color = style.secondaryInk, fontWeight = FontWeight.Normal),
                            maxLines = 1, autoSize = TextAutoSize.StepBased(7.sp, 10.sp, .5.sp),
                        )
                    } else {
                        details.take(count).forEach { DayCaption(it, style) }
                    }
                }
                if (showEarnings) {
                    DayCaption(compactMoney(info.earned), style)
                }
            }
        }
        if (night && payout != null) {
            Box(Modifier.align(Alignment.TopStart).padding(start = 2.dp, top = 2.dp)) {
                PayoutTag(payout.first, payout.second, style)
            }
        }
        if (hasExtra && !night) Icon(
            AppIcons.Add,
            contentDescription = null,
            modifier = Modifier.align(Alignment.TopStart).padding(start = 2.dp, top = 2.dp).size(10.dp),
            tint = CalendarMark.EXTRA.ink(style),
        )
        if (hasNote) Icon(
            AppIcons.EditNote,
            contentDescription = null,
            modifier = Modifier.align(Alignment.TopEnd).padding(end = 2.dp, top = 2.dp).size(if (night) 13.dp else 10.dp),
            tint = style.secondaryInk,
        )
    }
}

private fun PayoutInstance.accessibilityLabel(): String =
    if (payment != null) "${rule.name}, сумма внесена" else "${rule.name}, ожидается"

private fun payoutMark(kind: PayoutKind): String = when (kind) {
    PayoutKind.ADVANCE -> "А"
    PayoutKind.SALARY -> "З"
    PayoutKind.OTHER -> "₽"
}

@Composable
private fun DayCaption(text: String, style: CalendarStyle) {
    Text(
        text,
        style = markerText.copy(fontSize = 10.sp, fontWeight = FontWeight.Normal, fontFamily = style.markerFont),
        color = style.secondaryInk,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
}

internal fun payoutInk(style: CalendarStyle) = if (style.dark) Color(0xFFE7C897) else Color(0xFF775123)

@Composable
internal fun PayoutTag(label: String, received: Boolean, style: CalendarStyle, symbolOnly: Boolean = false) {
    if (style.darkWindows) {
        // Keep the actual А / З / ₽ glyph on compact screens. Outline = due, solid = paid.
        val gold = DarkWindowsStatus.paydayAccent
        Box(
            Modifier.size(12.dp).background(if (received) gold else DarkWindowsStatus.payday).border(1.dp, gold),
            contentAlignment = Alignment.Center,
        ) {
            BasicText(
                label, style = markerText.copy(fontFamily = WindowsFont, fontWeight = FontWeight.Normal,
                    lineHeight = TextUnit.Unspecified, color = if (received) style.paper else DarkWindowsStatus.onPayday),
                maxLines = 1, autoSize = TextAutoSize.StepBased(5.sp, 11.sp, .5.sp),
            )
        }
        return
    }
    val badge = windowShape(tagShape)
    val ink = payoutInk(style)
    val fill = if (received) ink else style.paper
    val foreground = if (received) style.onAccent else ink
    Box(
        Modifier.widthIn(min = 13.dp).background(fill, badge).border(0.75.dp, ink.copy(alpha = 0.72f), badge).padding(horizontal = 2.dp),
        contentAlignment = Alignment.Center,
    ) {
        if (symbolOnly) {
            Icon(AppIcons.Wallet, contentDescription = null, modifier = Modifier.size(10.dp), tint = foreground)
        } else {
            Text(label, style = markerText.copy(fontFamily = style.markerFont), color = foreground, maxLines = 1)
        }
    }
}

/** Each item uses the actual marker shown in this theme. */
@Composable
internal fun LegendDialog(style: CalendarStyle, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Обозначения") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                CalendarMark.entries.forEach { mark ->
                    LegendRow(mark.description) {
                        Box(Modifier.size(50.dp, 24.dp).background(mark.fill(style), windowShape(tagShape)), contentAlignment = Alignment.Center) {
                            Text(mark.label, style = markerText.copy(fontFamily = style.markerFont), color = mark.labelColor(style), maxLines = 1)
                        }
                    }
                }
                LegendRow("День аванса") { PayoutTag("А", false, style) }
                LegendRow("День зарплаты") { PayoutTag("З", false, style) }
                LegendRow("Другая выплата или несколько выплат в один день") { PayoutTag("₽", false, style) }
                LegendRow("Сумма выплаты внесена") { PayoutTag("А", true, style) }
                LegendRow("К дню есть заметка") {
                    Icon(AppIcons.EditNote, contentDescription = null, tint = style.secondaryInk, modifier = Modifier.size(18.dp))
                }
                LegendRow("Праздник или перенесённый выходной") {
                    Text("23", color = style.holiday, style = style.dateStyle(small = false))
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Понятно") } },
    )
}

@Composable
private fun LegendRow(label: String, marker: @Composable () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
        Box(Modifier.widthIn(min = 50.dp), contentAlignment = Alignment.Center) { marker() }
        Text(label, style = MaterialTheme.typography.bodyMedium)
    }
}
