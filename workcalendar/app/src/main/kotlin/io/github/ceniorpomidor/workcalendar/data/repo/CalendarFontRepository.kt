package io.github.ceniorpomidor.workcalendar.data.repo

import android.content.Context
import android.graphics.Typeface
import android.net.Uri
import android.provider.OpenableColumns
import io.github.ceniorpomidor.workcalendar.domain.model.ImportedCalendarFont
import io.github.ceniorpomidor.workcalendar.domain.font.FontCoverage
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.DataInputStream
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.UUID

/** Resolve only generated IDs, including when settings came from an external backup. */
internal fun importedFontFile(context: Context, id: String): File? =
    if (id.matches(Regex("[a-f0-9]{64}"))) File(context.filesDir, "calendar-fonts/$id.font") else null

class CalendarFontRepository(private val context: Context, private val settings: SettingsRepository) {
    private val mutex = Mutex()

    suspend fun importFont(uri: Uri): ImportedCalendarFont = withContext(Dispatchers.IO) {
        mutex.withLock {
            val directory = File(context.filesDir, "calendar-fonts")
            check(directory.isDirectory || directory.mkdirs()) { "Не удалось создать папку шрифтов" }
            val temporary = File(directory, "import-" + UUID.randomUUID() + ".tmp")
            try {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    temporary.outputStream().use { output ->
                        val buffer = ByteArray(8192)
                        var total = 0L
                        while (true) {
                            val count = input.read(buffer)
                            if (count < 0) break
                            total += count
                            require(total <= MAX_BYTES) { "Размер шрифта превышает 20 МБ" }
                            output.write(buffer, 0, count)
                        }
                    }
                } ?: throw IOException("Не удалось открыть файл шрифта")
                val signature = ByteArray(4)
                temporary.inputStream().use { DataInputStream(it).readFully(signature) }
                require(signature.contentEquals(byteArrayOf(0, 1, 0, 0)) ||
                    signature.contentEquals("OTTO".toByteArray(Charsets.US_ASCII))) {
                    "Выберите корректный файл шрифта TTF или OTF"
                }
                try {
                    Typeface.createFromFile(temporary)
                } catch (e: RuntimeException) {
                    throw IOException("Не удалось прочитать шрифт. Выберите другой файл TTF или OTF.", e)
                }
                val coverage = try {
                    FontCoverage(temporary.readBytes())
                } catch (e: IllegalArgumentException) {
                    throw IOException("Не удалось прочитать таблицы шрифта TTF/OTF", e)
                }
                require(coverage.hasGlyph('A') || coverage.hasGlyph('А')) { "В файле нет букв для календаря" }
                val englishOnly = !coverage.hasCyrillic
                val digest = MessageDigest.getInstance("SHA-256")
                temporary.inputStream().use { input ->
                    val buffer = ByteArray(8192)
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        digest.update(buffer, 0, count)
                    }
                }
                val id = digest.digest().joinToString("") { "%02x".format(it.toInt() and 255) }
                val existing = settings.get().calendar.importedFonts.firstOrNull { it.id == id }
                val font = existing?.copy(englishOnly = englishOnly) ?: ImportedCalendarFont(id, displayName(uri), englishOnly)
                val target = requireNotNull(importedFontFile(context, id))
                val created = !target.exists()
                if (created && !temporary.renameTo(target)) throw IOException("Не удалось сохранить шрифт")
                try {
                    withContext(NonCancellable) {
                        settings.update { app ->
                            val calendar = app.calendar
                            app.copy(calendar = calendar.copy(
                                importedFonts = calendar.importedFonts.filterNot { it.id == id } + font,
                                customFontId = id,
                            ))
                        }
                    }
                } catch (e: Exception) {
                    if (created) target.delete()
                    throw e
                }
                font
            } finally {
                temporary.delete()
            }
        }
    }

    suspend fun deleteFont(id: String) = withContext(Dispatchers.IO) {
        mutex.withLock {
            settings.update { app -> app.copy(calendar = app.calendar.withoutImportedFont(id)) }
            // Remove the reference first. An interrupted deletion leaves an unused file, never a broken selection.
            importedFontFile(context, id)?.delete()
            Unit
        }
    }

    private fun displayName(uri: Uri): String {
        val name = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
            if (it.moveToFirst()) it.getString(0) else null
        } ?: "Мой шрифт"
        return name.substringBeforeLast('.', name).filterNot { it.isISOControl() }.take(100).ifBlank { "Мой шрифт" }
    }

    companion object {
        private const val MAX_BYTES = 20L * 1024 * 1024
    }
}
