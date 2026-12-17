package io.github.ceniorpomidor.workcalendar.ui.windows

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.ceniorpomidor.workcalendar.domain.model.NavItem
import io.github.ceniorpomidor.workcalendar.domain.model.NavLabels
import io.github.ceniorpomidor.workcalendar.ui.navigation.info

@Composable
internal fun Taskbar(
    items: List<NavItem>,
    current: String?,
    labels: NavLabels,
    unconfirmed: Int = 0,
    preview: Boolean = false,
    onOpen: (String) -> Unit,
) {
    val w = requireNotNull(LocalWindows.current)
    Row(
        Modifier.fillMaxWidth().background(w.face).bevel(w)
            .then(if (preview) Modifier else Modifier.windowInsetsPadding(WindowInsets.navigationBars))
            .selectableGroup().padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        for (item in items) {
            val info = item.info
            val selected = current == info.route
            val label = labels == NavLabels.ALWAYS || (selected && labels == NavLabels.SELECTED)
            Column(
                Modifier.weight(1f)
                    .then(if (preview) Modifier else Modifier.selectable(selected, role = Role.Tab) { onOpen(info.route) })
                    .background(if (selected) w.well else w.face).bevel(w, selected)
                    .heightIn(min = if (labels == NavLabels.NEVER) 46.dp else 53.dp).padding(4.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(info.icon, if (label) null else info.label, Modifier.size(22.dp))
                    if (item == NavItem.UNCONFIRMED && unconfirmed > 0) {
                        Spacer(Modifier.width(3.dp))
                        Text(unconfirmed.toString(), color = w.link, style = MaterialTheme.typography.labelSmall)
                    }
                }
                if (label) BasicText(
                    info.label, maxLines = 1,
                    style = MaterialTheme.typography.labelMedium.copy(
                        color = w.text, fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                    ),
                    autoSize = TextAutoSize.StepBased(8.sp, 12.sp, .5.sp),
                )
            }
        }
    }
}
