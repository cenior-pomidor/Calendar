package io.github.ceniorpomidor.workcalendar.ui.settings

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.ceniorpomidor.workcalendar.AppContainer
import io.github.ceniorpomidor.workcalendar.data.repo.importedFontFile
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarFont
import io.github.ceniorpomidor.workcalendar.domain.model.CalendarSettings
import io.github.ceniorpomidor.workcalendar.domain.model.ImportedCalendarFont
import io.github.ceniorpomidor.workcalendar.ui.components.LocalSnackbar
import io.github.ceniorpomidor.workcalendar.ui.components.SectionCard
import io.github.ceniorpomidor.workcalendar.ui.theme.AppIcons
import io.github.ceniorpomidor.workcalendar.ui.theme.calendarFontFamily
import io.github.ceniorpomidor.workcalendar.ui.windows.AlertDialog
import io.github.ceniorpomidor.workcalendar.ui.windows.Icon
import io.github.ceniorpomidor.workcalendar.ui.windows.IconButton
import io.github.ceniorpomidor.workcalendar.ui.windows.TextButton
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun CalendarFontPicker(container: AppContainer, settings: CalendarSettings) {
    val snackbar = LocalSnackbar.current
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var importing by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf<ImportedCalendarFont?>(null) }

    fun select(font: CalendarFont, imported: ImportedCalendarFont? = null) {
        scope.launch {
            try {
                container.settings.update { app ->
                    app.copy(calendar = app.calendar.copy(font = font, customFontId = imported?.id))
                }
                snackbar.currentSnackbarData?.dismiss()
                if (imported?.englishOnly ?: font.englishOnly) snackbar.showSnackbar(
                    "В этом шрифте нет полной кириллицы. Месяцы и дни недели календаря будут на английском.",
                    duration = SnackbarDuration.Long,
                )
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                snackbar.showSnackbar(e.message ?: "Не удалось выбрать шрифт")
            }
        }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            importing = true
            val font = try {
                container.fonts.importFont(uri)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                snackbar.showSnackbar(e.message ?: "Не удалось добавить шрифт TTF/OTF")
                return@launch
            } finally {
                importing = false
            }
            snackbar.currentSnackbarData?.dismiss()
            snackbar.showSnackbar(
                if (font.englishOnly) "Шрифт добавлен. Месяцы и дни недели будут на английском: в файле нет полной кириллицы."
                else "Шрифт добавлен и выбран",
                duration = SnackbarDuration.Long,
            )
        }
    }

    SectionCard(title = "Шрифт календаря", icon = AppIcons.Edit) {
        Text("Месяц и год, дни недели и числа", style = MaterialTheme.typography.bodySmall)
        TextButton(onClick = { picker.launch(arrayOf("*/*")) }, enabled = !importing) {
            Icon(AppIcons.Add, contentDescription = null)
            Text(if (importing) "Добавление…" else "Добавить шрифт TTF/OTF")
        }
        Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            for (font in CalendarFont.entries) {
                FontOption(
                    font.title, calendarFontFamily(font),
                    settings.customFontId == null && settings.font == font,
                    onSelect = { select(font) },
                    subtitle = if (font == CalendarFont.JACATRA) "Цифры 1–9 — стандартным шрифтом" else null,
                )
            }
            for (font in settings.importedFonts) {
                val available = importedFontFile(context, font.id)?.isFile == true
                FontOption(
                    font.title, calendarFontFamily(CalendarFont.STANDARD, font),
                    settings.customFontId == font.id,
                    onSelect = {
                        if (available) select(CalendarFont.STANDARD, font)
                        else scope.launch { snackbar.showSnackbar("Файл шрифта недоступен. Добавьте его заново.") }
                    },
                    subtitle = if (available) "Добавлен вами" else "Добавьте файл заново на этом устройстве",
                    onDelete = { deleting = font },
                )
            }
        }
    }
    deleting?.let { font ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text("Удалить шрифт?") },
            text = { Text(font.title + if (settings.customFontId == font.id) "\nБудет выбран стандартный шрифт." else "") },
            confirmButton = {
                TextButton(onClick = {
                    deleting = null
                    scope.launch {
                        try {
                            container.fonts.deleteFont(font.id)
                            snackbar.currentSnackbarData?.dismiss()
                            snackbar.showSnackbar("Шрифт удалён")
                        } catch (e: CancellationException) {
                            throw e
                        } catch (e: Exception) {
                            snackbar.showSnackbar(e.message ?: "Не удалось удалить шрифт")
                        }
                    }
                }) { Text("Удалить") }
            },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text("Отмена") } },
        )
    }
}

@Composable
private fun FontOption(
    title: String,
    family: FontFamily,
    selected: Boolean,
    onSelect: () -> Unit,
    subtitle: String? = null,
    onDelete: (() -> Unit)? = null,
) {
    Row(
        Modifier.fillMaxWidth().selectable(selected, role = Role.RadioButton, onClick = onSelect).padding(vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RadioButton(selected = selected, onClick = null)
        Column(Modifier.weight(1f).padding(start = 8.dp)) {
            Text(title, style = MaterialTheme.typography.titleLarge.copy(fontFamily = family, fontSize = 24.sp, lineHeight = 32.sp))
            if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (onDelete != null) IconButton(onClick = onDelete) {
            Icon(AppIcons.Delete, contentDescription = "Удалить шрифт $title")
        }
    }
}
