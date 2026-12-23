package io.github.ceniorpomidor.workcalendar.ui.windows

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.IndicationNodeFactory
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.filterIsInstance
import kotlinx.coroutines.launch

/** Shared by buttons and foundation click targets. It never consumes input or delays the action. */
internal data class WindowsPress(val colors: WindowsPalette) : IndicationNodeFactory {
    override fun create(interactionSource: InteractionSource) = PressNode(interactionSource, colors)
}

internal class PressNode(
    private val source: InteractionSource,
    private val colors: WindowsPalette,
) : Modifier.Node(), DrawModifierNode {
    private val depth = Animatable(0f)

    override fun onAttach() {
        // Clickable can attach this node during the very first pointer event. Subscribe synchronously.
        coroutineScope.launch(start = CoroutineStart.UNDISPATCHED) {
            depth.snapTo(0f)
            source.interactions.filterIsInstance<PressInteraction>().collectLatest { event ->
                when (event) {
                    is PressInteraction.Press -> depth.animateTo(1f, tween(55))
                    is PressInteraction.Release -> {
                        // Inside a scrollable, a quick tap may emit down and up in the same frame.
                        depth.snapTo(1f)
                        depth.animateTo(0f, tween(145))
                    }
                    is PressInteraction.Cancel -> depth.animateTo(0f, tween(65))
                }
            }
        }
    }

    override fun ContentDrawScope.draw() {
        val progress = depth.value
        if (progress == 0f) {
            drawContent()
            return
        }
        val step = 1.dp.roundToPx().toFloat().coerceAtLeast(1f)
        val shift = step * progress
        val top = Size(size.width, step)
        val side = Size(step, size.height)
        clipRect {
            translate(shift, shift) { this@draw.drawContent() }
            drawRect(if (colors.dark) colors.link else colors.blue, alpha = .20f * progress)
            drawRect(colors.shadow, size = top, alpha = progress)
            drawRect(colors.shadow, size = side, alpha = progress)
            drawRect(colors.light, Offset(0f, size.height - step), top, alpha = progress)
            drawRect(colors.light, Offset(size.width - step, 0f), side, alpha = progress)
        }
    }
}
