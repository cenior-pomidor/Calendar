package io.github.ceniorpomidor.workcalendar.ui.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarFont
import io.github.ceniorpomidor.workcalendar.ui.components.LocalSnackbar
import io.github.ceniorpomidor.workcalendar.ui.components.SectionCard
import io.github.ceniorpomidor.workcalendar.ui.theme.AppIcons
import io.github.ceniorpomidor.workcalendar.ui.theme.calendarFontFamily
import kotlinx.coroutines.launch

@Composable
internal fun CalendarFontPicker(selected: CalendarFont, onSelect: (CalendarFont) -> Unit) {
    val snackbar = LocalSnackbar.current
    val scope = rememberCoroutineScope()
    SectionCard(title = "Шрифт календаря", icon = AppIcons.Edit) {
        Text("Месяц и год, дни недели и числа", style = MaterialTheme.typography.bodySmall)
        Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            for (font in CalendarFont.entries) {
                Row(
                    Modifier.fillMaxWidth().selectable(
                        selected = selected == font,
                        role = Role.RadioButton,
                        onClick = {
                            if (selected != font) {
                                onSelect(font)
                                snackbar.currentSnackbarData?.dismiss()
                                if (font.englishOnly) scope.launch {
                                    snackbar.showSnackbar(
                                        "В этом шрифте нет кириллицы. Месяцы и дни недели календаря будут на английском.",
                                        duration = SnackbarDuration.Long,
                                    )
                                }
                            }
                        },
                    ).padding(vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    RadioButton(selected = selected == font, onClick = null)
                    Column(Modifier.weight(1f).padding(start = 8.dp)) {
                        Text(
                            font.title,
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontFamily = calendarFontFamily(font),
                                fontSize = 24.sp,
                                lineHeight = 32.sp,
                            ),
                        )
                        if (font == CalendarFont.JACATRA) Text(
                            "Цифры 1–9 — стандартным шрифтом",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}
