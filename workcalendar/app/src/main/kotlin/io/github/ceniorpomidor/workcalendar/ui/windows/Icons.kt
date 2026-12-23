package io.github.ceniorpomidor.workcalendar.ui.windows

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlin.math.round

/** Original desktop sprites. Snap every edge to the device pixel grid, including at fractional density. */
@Composable
internal fun Icon(
    imageVector: ImageVector,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    tint: Color = LocalContentColor.current,
) {
    val w = LocalWindows.current
    if (w == null) return androidx.compose.material3.Icon(imageVector, contentDescription, modifier, tint)
    val semantics = if (contentDescription == null) Modifier else Modifier.semantics { this.contentDescription = contentDescription }
    Canvas(modifier.then(semantics).size(22.dp)) {
        sprite(imageVector.name, w.text, w.dark)
    }
}

private val black = Color(0xFF10131C)
private val gray = Color(0xFF727986)
private val silver = Color(0xFFC6CBCE)
private val white = Color.White
private val navy = Color(0xFF001481)
private val blue = Color(0xFF046BE5)
private val aqua = Color(0xFF54F7FF)
private val green = Color(0xFF008548)
private val lime = Color(0xFF72E74B)
private val gold = Color(0xFFF9B526)
private val yellow = Color(0xFFFFF17B)
private val red = Color(0xFFE32F34)

private fun DrawScope.sprite(name: String, ink: Color, dark: Boolean) {
    val u = size.minDimension / 16f
    fun rect(x: Int, y: Int, width: Int, height: Int, color: Color) {
        val left = round(x * u)
        val top = round(y * u)
        drawRect(color, Offset(left, top), Size(round((x + width) * u) - left, round((y + height) * u) - top))
    }
    fun panel(x: Int, y: Int, width: Int, height: Int, fill: Color) {
        rect(x, y, width, height, black)
        rect(x, y, width - 1, height - 1, white)
        rect(x + 1, y + 1, width - 2, height - 2, fill)
    }
    fun cross(x: Int, y: Int, color: Color) {
        rect(x, y + 2, 6, 2, color)
        rect(x + 2, y, 2, 6, color)
    }
    fun tick(x: Int, y: Int, color: Color) {
        repeat(3) { rect(x + it, y + 3 + it, 2, 2, color) }
        repeat(6) { rect(x + 3 + it, y + 5 - it, 2, 2, color) }
    }
    fun arrow(up: Boolean, left: Boolean) {
        repeat(5) {
            val pos = if (left) it + 5 else 10 - it
            if (up) rect(7 - it, pos, 2 * it + 1, 1, ink)
            else rect(pos, 7 - it, 1, 2 * it + 1, ink)
        }
    }
    when (name) {
        "ChevronLeft", "ArrowBack" -> arrow(false, true)
        "ChevronRight" -> arrow(false, false)
        "ExpandLess" -> arrow(true, true)
        "ExpandMore" -> arrow(true, false)
        "Close" -> repeat(9) { rect(it + 3, it + 3, 2, 2, ink); rect(11 - it, it + 3, 2, 2, ink) }
        "Check", "TaskAlt", "DoneAll" -> tick(3, 4, ink)
        "Add" -> { rect(2, 7, 12, 2, ink); rect(7, 2, 2, 12, ink) }
        "Remove" -> rect(2, 7, 12, 2, ink)
        "Contrast" -> {
            repeat(12) {
                val inset = when (it) { 0, 11 -> 3; 1, 10 -> 1; else -> 0 }
                rect(2 + inset, it + 2, 6 - inset, 1, white)
                rect(8, it + 2, 6 - inset, 1, black)
            }
        }
        "Tune" -> {
            repeat(3) {
                val x = it * 5 + 2
                rect(x, 2, 2, 12, black)
                rect(x, 2, 1, 12, gray)
                panel(x - 1, listOf(4, 9, 2)[it], 5, 5, silver)
            }
        }
        "Wallpaper" -> {
            panel(0, 2, 16, 12, silver)
            rect(2, 4, 12, 8, blue); rect(3, 5, 3, 3, yellow)
            repeat(5) { rect(10 - it, 7 + it, (2 * it + 1).coerceAtMost(4 + it), 1, green) }
            repeat(3) { rect(5 - it, 9 + it, 3 + it * 2, 1, lime) }
        }
        "Settings", "SettingsFilled", "Palette" -> {
            panel(2, 0, 12, 11, silver)
            rect(3, 1, 10, 8, gray); rect(4, 2, 8, 6, navy); rect(4, 3, 8, 4, blue)
            rect(5, 3, 4, 1, aqua); rect(9, 5, 2, 1, white)
            rect(4, 6, 5, 2, lime); rect(8, 7, 4, 1, green)
            rect(5, 11, 6, 1, gray); panel(1, 12, 14, 4, silver)
            rect(3, 13, 2, 1, green); rect(9, 13, 4, 1, black)
        }
        "Search", "Visibility" -> {
            rect(3, 1, 6, 10, black); rect(1, 3, 10, 6, black)
            rect(3, 2, 6, 8, silver); rect(2, 3, 8, 6, silver); rect(3, 3, 6, 6, aqua)
            rect(4, 4, 3, 1, white); rect(4, 5, 1, 2, white)
            repeat(5) { rect(9 + it, 9 + it, 3, 3, black); rect(9 + it, 9 + it, 2, 1, blue) }
        }
        "Ruble", "Calculate" -> {
            panel(2, 0, 12, 16, silver)
            rect(4, 2, 8, 4, black); rect(5, 3, 6, 2, lime)
            repeat(3) { y -> repeat(3) { x ->
                rect(4 + x * 3, 7 + y * 3, 2, 2, if (x == 2) red else navy)
            } }
        }
        "Wallet", "WalletFilled", "Payments", "Savings" -> {
            panel(0, 3, 15, 9, green)
            rect(2, 5, 10, 5, lime); rect(5, 4, 4, 7, green); rect(6, 6, 2, 3, yellow)
            repeat(3) {
                val y = 12 - it * 2
                rect(8, y, 8, 3, black); rect(8, y, 7, 2, gold); rect(9, y, 5, 1, yellow)
            }
        }
        "Pending" -> {
            // A time sheet with a green check. Keep its silhouette distinct from the alarm bells.
            panel(1, 2, 12, 14, navy)
            rect(3, 4, 8, 10, white)
            panel(4, 0, 6, 4, gold)
            rect(4, 6, 6, 1, blue)
            rect(4, 8, 4, 1, gray)
            rect(4, 10, 2, 1, gray)
            tick(6, 9, black)
            tick(6, 8, green)
        }
        "Timer", "Schedule", "History", "Restore" -> {
            rect(4, 1, 8, 14, black)
            rect(1, 4, 14, 8, black)
            rect(3, 2, 10, 12, navy)
            rect(2, 3, 12, 10, navy)
            rect(5, 3, 6, 10, white)
            rect(3, 5, 10, 6, white)
            rect(4, 4, 8, 8, white)
            rect(7, 4, 1, 5, black)
            rect(8, 8, 4, 1, red)
        }
        "Alarm", "AlarmAdd", "AlarmOff", "Snooze" -> {
            rect(1, 1, 5, 3, red); rect(10, 1, 5, 3, red)
            rect(4, 2, 8, 13, black); rect(2, 4, 12, 9, black)
            rect(4, 3, 8, 10, silver); rect(3, 5, 10, 7, silver)
            rect(5, 4, 6, 8, white); rect(4, 5, 8, 6, white)
            rect(7, 5, 1, 4, navy); rect(7, 8, 4, 1, black)
            rect(3, 14, 2, 2, black); rect(11, 14, 2, 2, black)
            if (name == "AlarmAdd") cross(10, 10, green)
            if (name == "AlarmOff") repeat(14) { rect(it, 14 - it, 2, 2, red) }
        }
        "BarChart", "TrendingUp", "Insights" -> {
            panel(1, 8, 5, 7, green); panel(6, 3, 5, 12, blue); panel(11, 6, 5, 9, red)
            rect(0, 14, 16, 1, black)
        }
        "Lock", "Fingerprint" -> {
            rect(4, 1, 8, 9, black); rect(5, 2, 6, 7, silver); rect(6, 3, 4, 5, gray)
            panel(2, 6, 12, 10, gold); rect(4, 7, 8, 1, yellow)
            rect(7, 9, 2, 2, black); rect(7, 10, 1, 3, black)
        }
        "Person" -> {
            rect(5, 1, 6, 8, black); rect(4, 2, 8, 5, black)
            rect(5, 3, 6, 4, gold); rect(6, 4, 4, 4, yellow)
            rect(2, 10, 12, 6, black); rect(4, 9, 8, 6, navy); rect(3, 11, 9, 3, blue)
            rect(7, 9, 2, 4, white)
        }
        "Edit", "EditNote", "EditCalendar", "Note" -> {
            if (dark && (name == "EditNote" || name == "Note")) {
                // A folded sticky note, readable at 13 dp alongside the gold payment badge.
                rect(1, 1, 14, 10, DarkWindows.note)
                rect(1, 11, 10, 4, DarkWindows.note)
                rect(3, 4, 10, 2, black)
                rect(3, 8, 6, 2, black)
                repeat(4) { rect(10, 10 + it, 5 - it, 1, white) }
                return
            }
            if (name != "Edit") { panel(1, 2, 12, 14, yellow); repeat(3) { rect(3, 5 + it * 2, 6, 1, gray) } }
            repeat(10) { rect(2 + it, 11 - it, 4, 4, black); rect(2 + it, 11 - it, 3, 2, gold); rect(2 + it, 11 - it, 1, 1, yellow) }
            rect(11, 1, 4, 3, red); rect(1, 14, 2, 2, black)
        }
        "Backup" -> {
            panel(1, 1, 14, 14, navy); rect(4, 1, 8, 5, silver); rect(9, 2, 2, 3, gray)
            rect(4, 8, 8, 6, white); rect(5, 9, 6, 1, red); rect(5, 11, 6, 1, silver)
        }
        "Delete" -> {
            panel(4, 5, 9, 10, silver); rect(2, 3, 13, 2, gray); rect(6, 1, 5, 2, black)
            repeat(3) { rect(6 + it * 2, 6, 1, 7, gray) }
        }
        "Download", "Refresh", "Swap" -> {
            panel(1, 11, 14, 5, silver); rect(6, 1, 4, 6, green)
            repeat(5) { rect(3 + it, 6 + it, 10 - it * 2, 1, green) }
            rect(7, 1, 1, 7, lime); rect(11, 13, 2, 1, red)
        }
        "Celebration" -> {
            panel(1, 6, 14, 9, red); panel(0, 5, 16, 4, blue)
            rect(7, 4, 2, 11, yellow)
            rect(4, 1, 3, 3, gold); rect(9, 1, 3, 3, gold)
        }
        "NotificationsActive" -> {
            rect(7, 1, 2, 14, black); rect(4, 4, 8, 7, black); rect(2, 10, 12, 3, black)
            rect(5, 3, 6, 8, gold); rect(3, 10, 10, 2, gold); rect(6, 4, 1, 6, yellow)
        }
        "Help", "Info", "Warning", "DoNotDisturb" -> {
            val color = if (name == "Warning" || name == "DoNotDisturb") red else blue
            rect(4, 1, 8, 14, black); rect(1, 4, 14, 8, black)
            rect(4, 1, 7, 13, color); rect(2, 4, 11, 7, color)
            rect(7, 11, 2, 2, white)
            if (name == "Help") {
                rect(5, 3, 6, 2, white); rect(9, 5, 2, 3, white)
                rect(5, 5, 2, 1, white); rect(7, 7, 2, 3, white)
            } else rect(7, 3, 2, 6, white)
        }
        "Medical" -> { panel(1, 4, 14, 11, silver); rect(5, 2, 6, 2, black); cross(5, 6, red) }
        "Vacation" -> {
            rect(7, 2, 2, 13, black); rect(1, 6, 14, 2, red); rect(3, 4, 10, 2, red)
            rect(5, 3, 6, 1, red); rect(6, 3, 4, 5, yellow); rect(1, 14, 14, 2, gold)
        }
        "Receipt", "Description" -> {
            panel(2, 1, 12, 15, white); rect(4, 3, 6, 2, blue)
            repeat(4) { rect(4, 7 + it * 2, 8, 1, gray) }
        }
        else -> {
            // Calendar, date pickers and schedule shortcuts.
            panel(1, 2, 14, 13, white); rect(2, 3, 12, 3, if (name == "EventRepeat") green else blue)
            rect(4, 1, 2, 3, black); rect(10, 1, 2, 3, black)
            repeat(3) { y -> repeat(4) { x -> rect(3 + x * 3, 7 + y * 2, 2, 1, if (x == 3) red else navy) } }
            rect(6, 9, 2, 2, red)
            if (name == "EventAvailable") tick(5, 8, green)
            if (name == "EventBusy") rect(3, 9, 10, 2, red)
        }
    }
}
