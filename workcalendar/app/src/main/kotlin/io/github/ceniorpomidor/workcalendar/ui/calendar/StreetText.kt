package io.github.ceniorpomidor.workcalendar.ui.calendar

/** Theme-specific display labels. Stored notes, payout names and business data stay verbatim. */
internal fun streetText(text: String): String {
    val labels = mapOf(
        "Изменить" to "Edit", "Отметить" to "Log hours", "Исправить" to "Edit hours",
        "Выходной" to "Day off", "Праздничный выходной" to "Public holiday",
        "Смена" to "Shift", "Доп. смена" to "Extra shift", "Идёт" to "On shift",
        "Учтено" to "Logged", "Отмечена" to "Logged", "Не отмечена" to "Unlogged",
        "Не была" to "Missed", "Отменена" to "Cancelled", "Перенесена" to "Moved",
        "Отсутствие" to "Away", "будильник выключен" to "Alarm off",
        "График не настроен — настроить" to "Set up schedule",
    )
    return labels[text] ?: text
        .replace(Regex("(\\d) ч"), "$1 h")
        .replace(Regex("(\\d) мин"), "$1 min")
}
