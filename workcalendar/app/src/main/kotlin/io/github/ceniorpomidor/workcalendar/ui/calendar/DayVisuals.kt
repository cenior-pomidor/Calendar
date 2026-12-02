package io.github.ceniorpomidor.workcalendar.ui.calendar

import io.github.ceniorpomidor.workcalendar.ui.theme.*
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.style.TextAlign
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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Color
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

    fun fill(style: CalendarStyle) = lerp(style.paper, Color(paint), if (style.dark) 0.30f else 0.80f)
        .copy(alpha = if (style.wall) 0.87f else 1f)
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

private val markerText: TextStyle
    @Composable get() = TextStyle(
    fontFamily = if (LocalSketch.current) Sketch.hand else null,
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
        Modifier.fillMaxWidth().height(WEEK_HEADER_HEIGHT).calendarRule(style.rule),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        for (day in days) {
            val weekend = day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY
            Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                Text(
                    if (style.wall) day.getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.ENGLISH) else Formats.weekdayShort(day),
                    style = if (style.wall) style.weekdayStyle.copy(fontFamily = Sketch.lettering(), fontWeight = FontWeight.Normal) else style.weekdayStyle,
                    color = if (weekend) style.holiday else style.secondaryInk,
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
    firstColumn: Boolean,
    height: Dp,
    style: CalendarStyle,
    onClick: () -> Unit,
    onLongClick: () -> Unit,
    paint: DayPaint?,
    onPaintFinished: (DayPaint) -> Unit,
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
    val hasStatus = mark != null || payout != null
    val small = height < 38.dp
    val density = LocalDensity.current
    val symbolOnly = small || density.fontScale > 1.25f
    val numberHeight = if (small) 16.dp else 23.dp
    val markerHeight = if (small) 11.dp else 14.dp
    val progress = sprayProgress(paint, onPaintFinished)
    val lettering = if (progress == null) Modifier else Modifier.graphicsLayer {
        alpha = ((progress.value - 0.79f) / 0.21f).coerceIn(0f, 1f)
    }
    val seed = day.date.toEpochDay()
    val shape = RoundedCornerShape(8.dp)
    val decoration = if (style.wall) {
        Modifier.clip(RoundedCornerShape(0.dp))
            .dayPaint(style, mark, paint, progress, seed)
            .drawBehind {
                val half = .5.dp.toPx()
                drawLine(style.rule, Offset(size.width - half, 0f), Offset(size.width - half, size.height), 1.dp.toPx())
                drawLine(style.rule, Offset(0f, size.height - half), Offset(size.width, size.height - half), 1.dp.toPx())
                if (firstColumn) drawLine(style.rule, Offset(half, 0f), Offset(half, size.height), 1.dp.toPx())
            }
    } else Modifier.padding(1.dp).clip(shape)
        .dayPaint(style, mark, paint, progress, seed).border(0.7.dp, style.rule, shape)

    Box(
        Modifier
            .fillMaxWidth()
            .height(height)
            .alpha(if (inMonth) 1f else if (style.wall) 1f else .58f)
            .then(decoration)
            .then(if (selected && (!style.wall || !isToday)) Modifier.border(1.5.dp, style.accent, if (style.wall) RoundedCornerShape(0.dp) else shape) else Modifier)
            .semantics {
                this.selected = selected
                contentDescription = if (payout != null) "День выплаты, ${Formats.date(day.date)}" else Formats.dayTitle(day.date)
                val details = buildList {
                    if (isToday) add("Сегодня")
                    if (mark != null) add(mark.description)
                    if (holiday) add(info?.holidayName ?: "Праздничный или перенесённый выходной")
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
        if (style.wall) {
            val weekend = day.date.dayOfWeek.value >= DayOfWeek.SATURDAY.value
            SketchCellLettering(
                day.date.dayOfMonth, mark, payout, info, height, inMonth, weekend || holiday,
                isToday, seed, hasNote, hasExtra, compact, Modifier.then(lettering),
            )
            return@Box
        }
        Column(
            Modifier.fillMaxWidth().then(lettering).padding(top = if (small) 0.dp else 2.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            CalendarDate(
                number = day.date.dayOfMonth,
                style = style,
                today = isToday,
                holiday = holiday,
                small = small,
                modifier = Modifier.fillMaxWidth().height(numberHeight),
            )
            if (hasStatus) {
                Row(
                    Modifier.fillMaxWidth().height(markerHeight).padding(horizontal = 1.dp),
                    horizontalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterHorizontally),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (mark != null) {
                        Text(mark.label, modifier = Modifier.weight(1f, fill = false), style = markerText,
                            color = style.ink, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
                    }
                    if (payout != null) PayoutTag(payout.first, payout.second, style, symbolOnly)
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
                    details.take(lineBudget - reserved).forEach { DayCaption(it, style) }
                }
                if (showEarnings) {
                    info.earned?.let { DayCaption(compactMoney(it), style) }
                }
            }
        }
        if (hasExtra) Icon(
            AppIcons.Add,
            contentDescription = null,
            modifier = Modifier.align(Alignment.TopStart).then(lettering).padding(start = 2.dp, top = 2.dp).size(10.dp),
            tint = CalendarMark.EXTRA.ink(style),
        )
        if (hasNote) Icon(
            AppIcons.EditNote,
            contentDescription = null,
            modifier = Modifier.align(Alignment.TopEnd).then(lettering).padding(end = 2.dp, top = 2.dp).size(10.dp),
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
        style = markerText.copy(fontSize = 10.sp, fontWeight = FontWeight.Normal),
        color = style.secondaryInk,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
}

internal fun payoutInk(style: CalendarStyle) = if (style.dark) Color(0xFFE7C897) else Color(0xFF775123)

@Composable
internal fun PayoutTag(label: String, received: Boolean, style: CalendarStyle, symbolOnly: Boolean = false) {
    val ink = payoutInk(style)
    val fill = when {
        !style.wall -> if (received) ink else style.paper
        received -> Sketch.orange
        label == "З" -> Sketch.pink
        label == "А" -> Color(0xFFFFD766)
        else -> Sketch.lime
    }
    val foreground = if (style.wall) Sketch.ink else if (received) style.onAccent else ink
    Box(
        Modifier.widthIn(min = 13.dp).background(fill, tagShape).border(if (style.wall) 1.dp else 0.75.dp, if (style.wall) Sketch.ink else ink.copy(alpha = 0.72f), tagShape).padding(horizontal = 2.dp),
        contentAlignment = Alignment.Center,
    ) {
        if (symbolOnly && !style.wall) {
            Icon(AppIcons.Wallet, contentDescription = null, modifier = Modifier.size(10.dp), tint = foreground)
        } else {
            Text(label, style = markerText, color = foreground, maxLines = 1)
        }
    }
}

/** Each item uses the actual marker shown in this theme. */
@Composable
internal fun LegendDialog(style: CalendarStyle, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (style.wall) "Legend" else "Обозначения") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                CalendarMark.entries.forEach { mark ->
                    LegendRow(if (style.wall) mark.englishLabel else mark.description) {
                        Box(Modifier.size(50.dp, 24.dp).clip(tagShape).dayPaint(style, mark, null, null), contentAlignment = Alignment.Center) {
                            Text(if (style.wall) mark.englishLabel else mark.label, style = markerText, color = style.ink, maxLines = 1)
                        }
                    }
                }
                LegendRow(if (style.wall) "Advance payday" else "День аванса") { PayoutTag("А", false, style) }
                LegendRow(if (style.wall) "Salary payday" else "День зарплаты") { PayoutTag("З", false, style) }
                LegendRow(if (style.wall) "Other payment or several payments" else "Другая выплата или несколько выплат в один день") { PayoutTag("₽", false, style) }
                LegendRow(if (style.wall) "Payment received" else "Сумма выплаты внесена") { PayoutTag("А", true, style) }
                LegendRow(if (style.wall) "Note" else "К дню есть заметка") {
                    Icon(AppIcons.EditNote, contentDescription = null, tint = style.secondaryInk, modifier = Modifier.size(18.dp))
                }
                LegendRow(if (style.wall) "Public holiday or extra day off" else "Праздник или перенесённый выходной") {
                    Text("23", color = style.holiday, style = style.dateStyle(small = false))
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text(if (style.wall) "Got it" else "Понятно") } },
    )
}

@Composable
private fun LegendRow(label: String, marker: @Composable () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
        Box(Modifier.widthIn(min = 50.dp), contentAlignment = Alignment.Center) { marker() }
        Text(label, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun SketchCellLettering(
    number: Int,
    mark: CalendarMark?,
    payout: Pair<String, Boolean>?,
    info: DayInfo?,
    height: Dp,
    inMonth: Boolean,
    weekend: Boolean,
    circled: Boolean,
    seed: Long,
    hasNote: Boolean,
    hasExtra: Boolean,
    compact: Boolean,
    modifier: Modifier,
) {
    val digitHeight = (height - 22.dp).coerceIn(16.dp, 26.dp)
    val ink = when {
        !inMonth -> Sketch.ink.copy(alpha = .30f)
        weekend -> Sketch.blue
        else -> Sketch.ink
    }
    Column(modifier.fillMaxWidth().padding(top = 2.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.fillMaxWidth().height(digitHeight + 7.dp), contentAlignment = Alignment.Center) {
            val loop = if (circled) Modifier.drawBehind {
                val w = size.width
                val h = size.height
                val skew = (seed.mod(9) - 4) * .025f * h
                val path = Path().apply {
                    moveTo(.40f * w, .13f * h)
                    cubicTo(.89f * w, -.14f * h + skew, 1.11f * w, .45f * h, .90f * w, .72f * h)
                    cubicTo(.68f * w, 1.08f * h, .05f * w, 1.09f * h, .04f * w, .50f * h)
                    cubicTo(.04f * w, .20f * h + skew, .31f * w, .08f * h, .60f * w, .10f * h)
                }
                for (width in 3..8) {
                    drawPath(path, Sketch.red.copy(alpha = .045f), style = Stroke(width.dp.toPx(), cap = StrokeCap.Round))
                }
                drawPath(path, Sketch.red.copy(alpha = .8f), style = Stroke(2.dp.toPx(), cap = StrokeCap.Round))
                val random = kotlin.random.Random(seed)
                repeat(100) {
                    val t = random.nextFloat() * 2 * kotlin.math.PI
                    val radius = .43f + (random.nextFloat() - .5f) * .14f
                    drawCircle(Sketch.red.copy(alpha = random.nextFloat() * .35f),
                        (.2f + random.nextFloat() * .5f).dp.toPx(),
                        Offset(w * (.5f + radius * kotlin.math.cos(t).toFloat()), h * (.5f + radius * kotlin.math.sin(t).toFloat())))
                }
            } else Modifier
            Box(
                Modifier.fillMaxWidth().padding(start = 3.dp, end = if (payout == null) 3.dp else 15.dp),
                contentAlignment = Alignment.Center,
            ) {
                Box(loop.padding(horizontal = 4.dp, vertical = 2.dp), contentAlignment = Alignment.Center) {
                    GraffitiNumber(number.toString(), digitHeight, ink)
                }
            }
            if (payout != null) {
                val color = when {
                    payout.second -> Sketch.orange
                    payout.first == "З" -> Color(0xFFF3A5C9)
                    else -> Color(0xFFFFD766)
                }
                Box(
                    Modifier.align(Alignment.TopEnd).padding(end = 1.dp).size(14.dp)
                        .background(color, androidx.compose.foundation.shape.CircleShape)
                        .border(1.dp, Sketch.ink, androidx.compose.foundation.shape.CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    SketchCellText(when (payout.first) { "А" -> "A"; "З" -> "S"; else -> payout.first }, 8.sp, 12.dp)
                }
            }
        }
        if (mark != null) SketchCellText(mark.englishLabel, 10.sp, 13.dp)
        val captionRoom = height - digitHeight - 9.dp - (if (mark != null) 13.dp else 0.dp) - 4.dp
        if (!compact && info != null && captionRoom >= 12.dp) {
            val lines = if (info.earned != null && height >= 60.dp) info.lines + compactMoney(info.earned) else info.lines
            lines.take((captionRoom.value / 12).toInt()).forEach { SketchCellText(streetText(it), 9.sp, 12.dp) }
        }
    }
    if (hasExtra || hasNote) Box(modifier.fillMaxWidth().height(height).padding(1.dp)) {
        if (hasExtra) Icon(AppIcons.Add, null, Modifier.align(Alignment.BottomStart).size(8.dp), tint = Sketch.violet)
        if (hasNote) Icon(AppIcons.EditNote, null, Modifier.align(Alignment.BottomEnd).size(8.dp), tint = Sketch.graphite)
    }
}

@Composable
private fun SketchCellText(text: String, preferred: androidx.compose.ui.unit.TextUnit, height: Dp) {
    BasicText(
        text, Modifier.fillMaxWidth().height(height).padding(horizontal = 1.dp),
        style = markerText.copy(color = Sketch.ink, fontSize = preferred, textAlign = TextAlign.Center),
        maxLines = 1, softWrap = false,
        autoSize = TextAutoSize.StepBased(6.sp, preferred, .5.sp),
    )
}


internal val CalendarMark.englishLabel: String
    get() = when (this) {
        CalendarMark.SHIFT -> "Shift"
        CalendarMark.STARTED -> "On shift"
        CalendarMark.AWAITING -> "Hours?"
        CalendarMark.CONFIRMED -> "Logged"
        CalendarMark.EXTRA -> "Extra"
        CalendarMark.MISSED -> "Missed"
        CalendarMark.CANCELLED -> "Cancelled"
        CalendarMark.MOVED -> "Moved"
        CalendarMark.VACATION -> "Leave"
        CalendarMark.UNPAID -> "Unpaid"
        CalendarMark.SICK -> "Sick"
        CalendarMark.ABSENCE -> "Away"
    }
