package io.github.ceniorpomidor.workcalendar.ui.windows

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.ceniorpomidor.workcalendar.ui.theme.AppIcons

/** Reversed highlights give fields and pressed buttons the recessed edge of a classic window. */
internal fun Modifier.bevel(w: WindowsPalette, inset: Boolean = false) = drawWithCache {
    val step = 1.dp.roundToPx().toFloat().coerceAtLeast(1f)
    val width = size.width
    val height = size.height
    val high = if (inset) w.shadow else w.light
    val low = if (inset) w.light else w.shadow
    onDrawWithContent {
        drawContent()
        drawRect(high, size = Size(width, step))
        drawRect(high, size = Size(step, height))
        drawRect(low, Offset(0f, height - step), Size(width, step))
        drawRect(low, Offset(width - step, 0f), Size(step, height))
        val inner = if (inset) step else height - 2 * step
        drawRect(w.edge, Offset(step, inner), Size((width - 2 * step).coerceAtLeast(0f), step))
        drawRect(w.edge, Offset(if (inset) step else width - 2 * step, step), Size(step, (height - 2 * step).coerceAtLeast(0f)))
    }
}

@Composable
internal fun Modifier.windowFrame(inset: Boolean = false): Modifier {
    val w = LocalWindows.current ?: return this
    return if (inset) bevel(w, true) else floatingWindow().bevel(w)
}

@Composable
internal fun windowShape(otherwise: Shape) = if (LocalWindows.current == null) otherwise else RectangleShape

/** Soft cast shadow beneath the hard, two-tone lip of the floating windows. */
internal fun Modifier.floatingWindow() = drawWithCache {
    val pixel = 1.dp.toPx()
    onDrawBehind {
        for (i in 1..5) {
            val offset = pixel * i
            drawRect(Color.Black.copy(alpha = .055f), Offset(offset * .55f, offset))
        }
    }
}

/** A thin ruled desktop with a folded translucent sheet. Cached until size or scheme changes. */
internal fun Modifier.desktop(w: WindowsPalette?) = if (w == null) this else drawWithCache {
    val ground = Brush.linearGradient(listOf(w.desktop, w.glass, w.desktop))
    val cell = 15.dp.toPx()
    val grid = Path().apply {
        var x = 0f
        while (x < size.width) { moveTo(x, 0f); lineTo(x, size.height); x += cell }
        var y = 0f
        while (y < size.height) { moveTo(0f, y); lineTo(size.width, y); y += cell }
    }
    val sheet = Path().apply {
        moveTo(0f, size.height * .36f)
        lineTo(size.width * .74f, 0f)
        lineTo(size.width, 0f)
        lineTo(size.width, size.height * .59f)
        lineTo(0f, size.height)
        close()
    }
    val sheen = Brush.linearGradient(
        0f to Color.White.copy(alpha = .42f),
            .07f to w.glass.copy(alpha = .82f),
            .65f to w.glass.copy(alpha = .76f),
            1f to Color.White.copy(alpha = .05f),
            start = Offset(0f, size.height * .36f),
            end = Offset(size.width * .4f, size.height * .76f),
    )
    onDrawBehind {
        drawRect(ground)
        drawPath(grid, Color.White.copy(alpha = .23f), style = androidx.compose.ui.graphics.drawscope.Stroke(.55.dp.toPx()))
        drawPath(sheet, sheen)
        drawLine(Color.White.copy(alpha = .28f), Offset(0f, size.height * .36f), Offset(size.width * .74f, 0f), 1.dp.toPx())
    }
}

@Composable
internal fun TitleStrip(
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
    content: @Composable () -> Unit,
) {
    val w = requireNotNull(LocalWindows.current)
    Row(
        modifier.fillMaxWidth().background(w.header).padding(start = 7.dp, end = 2.dp).heightIn(min = 34.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CompositionLocalProvider(LocalContentColor provides Color.White) {
            ProvideTextStyle(MaterialTheme.typography.titleMedium) {
                Box(Modifier.weight(1f).padding(vertical = 3.dp, horizontal = 2.dp)) { content() }
            }
        }
        actions()
        if (onBack != null) {
            IconButton(onClick = onBack) { Icon(AppIcons.Close, "Назад") }
        }
    }
}

@Composable
internal fun WindowHeader(
    title: String,
    onBack: (() -> Unit)?,
    icon: ImageVector = AppIcons.Settings,
    actions: @Composable RowScope.() -> Unit,
) {
    val w = requireNotNull(LocalWindows.current)
    Column(
        Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Top))
            .padding(start = 6.dp, end = 6.dp, top = 5.dp).floatingWindow().background(w.face).bevel(w).padding(3.dp),
    ) {
        TitleStrip(onBack = onBack, actions = actions) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, null, Modifier.size(21.dp))
                Spacer(Modifier.width(6.dp))
                BasicText(
                    title, style = MaterialTheme.typography.titleMedium.copy(color = Color.White),
                    maxLines = 2, autoSize = TextAutoSize.StepBased(11.sp, 15.sp, 1.sp),
                )
            }
        }
    }
}
