package io.github.ceniorpomidor.workcalendar.ui.windows

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.material3.SegmentedButton as MaterialSegmentedButton
import androidx.compose.material3.SingleChoiceSegmentedButtonRowScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import io.github.ceniorpomidor.workcalendar.ui.theme.AppIcons

// Match the subset of Material controls used by the app. All non-Windows calls retain their defaults.
@Composable
internal fun Button(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable RowScope.() -> Unit) {
    if (LocalWindows.current == null) androidx.compose.material3.Button(onClick, modifier, enabled, content = content)
    else DesktopButton(onClick, modifier, enabled, primary = true, content = content)
}

@Composable
internal fun TextButton(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable RowScope.() -> Unit) {
    if (LocalWindows.current == null) androidx.compose.material3.TextButton(onClick, modifier, enabled, content = content)
    else DesktopButton(onClick, modifier, enabled, compact = true, content = content)
}

@Composable
internal fun OutlinedButton(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable RowScope.() -> Unit) {
    if (LocalWindows.current == null) androidx.compose.material3.OutlinedButton(onClick, modifier, enabled, content = content)
    else DesktopButton(onClick, modifier, enabled, content = content)
}

@Composable
internal fun FilledTonalButton(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable RowScope.() -> Unit) {
    if (LocalWindows.current == null) androidx.compose.material3.FilledTonalButton(onClick, modifier, enabled, content = content)
    else DesktopButton(onClick, modifier, enabled, content = content)
}

@Composable
internal fun ExtendedFloatingActionButton(text: @Composable () -> Unit, icon: @Composable () -> Unit, onClick: () -> Unit) {
    if (LocalWindows.current == null) androidx.compose.material3.ExtendedFloatingActionButton(text, icon, onClick)
    else Button(onClick) { icon(); Spacer(Modifier.width(6.dp)); text() }
}

@Composable
private fun DesktopButton(
    onClick: () -> Unit,
    modifier: Modifier,
    enabled: Boolean,
    primary: Boolean = false,
    compact: Boolean = false,
    content: @Composable RowScope.() -> Unit,
) {
    val w = requireNotNull(LocalWindows.current)
    val source = remember { MutableInteractionSource() }
    CompositionLocalProvider(LocalContentColor provides w.text) {
        ProvideTextStyle(MaterialTheme.typography.labelLarge) {
            Row(
                modifier.heightIn(min = 46.dp).clickable(source, null, enabled, role = Role.Button, onClick = onClick)
                    .padding(vertical = if (compact) 5.dp else 3.dp).indication(source, w.press).background(w.face)
                    .then(if (primary && enabled) Modifier.border(1.dp, w.text).padding(1.dp) else Modifier)
                    .bevel(w).padding(horizontal = 8.dp, vertical = 6.dp)
                    .alpha(if (enabled) 1f else .43f),
                horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
                content = content,
            )
        }
    }
}

@Composable
internal fun IconButton(onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable () -> Unit) {
    val w = LocalWindows.current
    if (w == null) return androidx.compose.material3.IconButton(onClick, modifier, enabled, content = content)
    val source = remember { MutableInteractionSource() }
    CompositionLocalProvider(LocalContentColor provides w.text) {
        Box(
            modifier.size(42.dp).clickable(source, null, enabled, role = Role.Button, onClick = onClick)
                .padding(4.dp).indication(source, w.press).background(w.face).bevel(w).padding(5.dp).alpha(if (enabled) 1f else .4f),
            contentAlignment = Alignment.Center,
        ) { content() }
    }
}

@Composable
internal fun FilterChip(selected: Boolean, onClick: () -> Unit, label: @Composable () -> Unit, enabled: Boolean = true) {
    val w = LocalWindows.current
    if (w == null) return androidx.compose.material3.FilterChip(selected, onClick, label, enabled = enabled)
    DesktopChoice(w, selected, enabled, onClick, Modifier, label)
}

@Composable
internal fun SingleChoiceSegmentedButtonRowScope.SegmentedButton(
    selected: Boolean,
    onClick: () -> Unit,
    shape: Shape,
    enabled: Boolean = true,
    label: @Composable () -> Unit,
) {
    val w = LocalWindows.current
    if (w == null) return MaterialSegmentedButton(selected, onClick, shape, enabled = enabled, label = label)
    DesktopChoice(w, selected, enabled, onClick, Modifier.weight(1f), label)
}

@Composable
private fun DesktopChoice(
    w: WindowsPalette,
    selected: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier,
    label: @Composable () -> Unit,
) {
    val source = remember { MutableInteractionSource() }
    CompositionLocalProvider(LocalContentColor provides if (selected) Color.White else w.text) {
        ProvideTextStyle(MaterialTheme.typography.labelLarge) {
            Box(
                modifier.heightIn(min = 44.dp)
                    .selectable(selected, source, null, enabled = enabled, role = Role.RadioButton, onClick = onClick)
                    .padding(vertical = 4.dp).indication(source, w.press)
                    .background(if (selected) w.selection else w.face).bevel(w, selected)
                    .padding(horizontal = 8.dp, vertical = 6.dp).alpha(if (enabled) 1f else .43f),
                contentAlignment = Alignment.Center,
            ) { label() }
        }
    }
}

@Composable
internal fun Switch(checked: Boolean, onCheckedChange: (Boolean) -> Unit, enabled: Boolean = true) {
    if (LocalWindows.current == null) return androidx.compose.material3.Switch(checked, onCheckedChange, enabled = enabled)
    Checkbox(checked, onCheckedChange, enabled = enabled)
}

@Composable
internal fun Checkbox(
    checked: Boolean,
    onCheckedChange: ((Boolean) -> Unit)?,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val w = LocalWindows.current
    if (w == null) return androidx.compose.material3.Checkbox(checked, onCheckedChange, modifier, enabled)
    val hit = if (onCheckedChange == null) Modifier else {
        val source = remember { MutableInteractionSource() }
        Modifier.size(44.dp)
            .toggleable(checked, source, null, enabled = enabled, role = Role.Checkbox, onValueChange = onCheckedChange)
            .padding(11.dp).indication(source, w.press)
    }
    Box(
        modifier.then(hit).size(22.dp).background(if (enabled) w.well else w.face).bevel(w, inset = true),
        contentAlignment = Alignment.Center,
    ) {
        if (checked) Icon(AppIcons.Check, null, Modifier.size(16.dp).alpha(if (enabled) 1f else .55f))
    }
}

@Composable
internal fun AssistChip(onClick: () -> Unit, label: @Composable () -> Unit, leadingIcon: (@Composable () -> Unit)? = null) {
    if (LocalWindows.current == null) return androidx.compose.material3.AssistChip(onClick, label, leadingIcon = leadingIcon)
    TextButton(onClick) {
        if (leadingIcon != null) {
            leadingIcon()
            Spacer(Modifier.width(6.dp))
        }
        label()
    }
}

@Composable
internal fun AlertDialog(
    onDismissRequest: () -> Unit,
    confirmButton: @Composable () -> Unit,
    dismissButton: (@Composable () -> Unit)? = null,
    title: (@Composable () -> Unit)? = null,
    text: @Composable () -> Unit,
) {
    val w = LocalWindows.current
    if (w == null) return androidx.compose.material3.AlertDialog(
        onDismissRequest = onDismissRequest, confirmButton = confirmButton, dismissButton = dismissButton,
        title = title, text = text,
    )
    Dialog(onDismissRequest, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        CompositionLocalProvider(LocalContentColor provides w.text) {
            Column(Modifier.padding(14.dp).widthIn(max = 520.dp).fillMaxWidth().background(w.face).bevel(w).padding(3.dp)) {
                if (title != null) TitleStrip(onBack = onDismissRequest, content = title)
                Box(Modifier.weight(1f, fill = false).padding(12.dp)) {
                    ProvideTextStyle(MaterialTheme.typography.bodyMedium, text)
                }
                FlowRow(
                    Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End),
                ) {
                    dismissButton?.invoke()
                    confirmButton()
                }
            }
        }
    }
}

@Composable
internal fun fieldColors(): androidx.compose.material3.TextFieldColors {
    val w = LocalWindows.current ?: return OutlinedTextFieldDefaults.colors()
    return OutlinedTextFieldDefaults.colors(
        focusedContainerColor = w.well, unfocusedContainerColor = w.well, errorContainerColor = w.well,
        focusedBorderColor = w.link, unfocusedBorderColor = w.shadow, disabledBorderColor = w.edge,
        focusedLabelColor = w.link, unfocusedLabelColor = w.text,
    )
}
