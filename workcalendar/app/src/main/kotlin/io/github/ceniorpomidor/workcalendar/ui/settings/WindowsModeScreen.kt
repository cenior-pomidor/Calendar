package io.github.ceniorpomidor.workcalendar.ui.settings

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import io.github.ceniorpomidor.workcalendar.AppContainer
import io.github.ceniorpomidor.workcalendar.domain.model.AppSettings
import io.github.ceniorpomidor.workcalendar.ui.components.ScrollColumn
import io.github.ceniorpomidor.workcalendar.ui.components.SectionCard
import io.github.ceniorpomidor.workcalendar.ui.components.SubScreen
import io.github.ceniorpomidor.workcalendar.ui.theme.AppIcons
import io.github.ceniorpomidor.workcalendar.ui.windows.DarkWindows
import io.github.ceniorpomidor.workcalendar.ui.windows.Icon
import io.github.ceniorpomidor.workcalendar.ui.windows.LightWindows
import io.github.ceniorpomidor.workcalendar.ui.windows.bevel
import io.github.ceniorpomidor.workcalendar.ui.windows.desktop

@Composable
internal fun WindowsModeScreen(container: AppContainer, settings: AppSettings, onBack: () -> Unit) {
    val update = rememberSettingsUpdater(container)
    SubScreen("Режим Windows", onBack) { padding ->
        ScrollColumn(padding) {
            SectionCard(title = "Вид окон", icon = AppIcons.Wallpaper) {
                Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (scheme in listOf(LightWindows, DarkWindows)) {
                        val selected = scheme.dark == settings.appearance.windowsDark
                        Row(
                            Modifier.fillMaxWidth().selectable(selected, role = Role.RadioButton) {
                                update { it.copy(appearance = it.appearance.copy(windowsDark = scheme.dark)) }
                            }.background(if (selected) MaterialTheme.colorScheme.secondaryContainer else Color.Transparent)
                                .padding(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(Modifier.size(100.dp, 72.dp).desktop(scheme).padding(9.dp)) {
                                Column(Modifier.fillMaxSize().background(scheme.face).bevel(scheme).padding(3.dp)) {
                                    Spacer(Modifier.fillMaxWidth().height(9.dp).background(scheme.header))
                                    Row(Modifier.fillMaxSize().padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Icon(AppIcons.Settings, null, Modifier.size(24.dp))
                                        Column(Modifier.weight(1f).padding(start = 5.dp)) {
                                            Spacer(Modifier.fillMaxWidth().height(9.dp).background(scheme.well).bevel(scheme, true))
                                            Spacer(Modifier.height(3.dp))
                                            Spacer(Modifier.fillMaxWidth(.7f).height(11.dp).bevel(scheme))
                                        }
                                    }
                                }
                            }
                            Spacer(Modifier.width(14.dp))
                            val ink = if (selected) Color.White else MaterialTheme.colorScheme.onSurface
                            Text(if (scheme.dark) "Тёмная" else "Светлая", Modifier.weight(1f), color = ink)
                            if (selected) Text("✓", color = ink, style = MaterialTheme.typography.titleLarge)
                        }
                    }
                }
            }
        }
    }
}
