package io.github.ceniorpomidor.workcalendar.domain.font

/** Reads Unicode cmap tables without Android's fallback fonts affecting glyph detection. */
class FontCoverage(private val bytes: ByteArray) {
    private val unicodeTables: List<Int>

    init {
        require(bytes.size >= 12)
        val count = u16(4)
        require(12L + count * 16L <= bytes.size)
        val cmapRecord = (0 until count).map { 12 + it * 16 }.firstOrNull {
            String(bytes, it, 4, Charsets.US_ASCII) == "cmap"
        }
        require(cmapRecord != null)
        val cmap = u32(cmapRecord + 8)
        val length = u32(cmapRecord + 12)
        require(cmap.toLong() + length <= bytes.size && length >= 4)
        val records = u16(cmap + 2)
        require(4L + records * 8L <= length)
        unicodeTables = (0 until records).mapNotNull { index ->
            val record = cmap + 4 + index * 8
            val platform = u16(record)
            val encoding = u16(record + 2)
            if (platform != 0 && !(platform == 3 && encoding in listOf(1, 10))) return@mapNotNull null
            val offset = u32(record + 4)
            require(offset.toLong() + 2 <= length)
            val sub = cmap + offset
            val format = u16(sub)
            if (format != 4 && format != 12) return@mapNotNull null
            val subLength = if (format == 4) u16(sub + 2) else u32(sub + 4)
            require(offset.toLong() + subLength <= length)
            if (format == 4) {
                val segments = u16(sub + 6) / 2
                require(segments > 0 && 16L + segments * 8L <= subLength)
            } else {
                require(subLength >= 16 && 16L + u32(sub + 12) * 12L <= subLength)
            }
            sub
        }.distinct()
        require(unicodeTables.isNotEmpty())
    }

    val hasCyrillic: Boolean
        get() = RUSSIAN_LETTERS.all { hasGlyph(it) }

    fun hasGlyph(char: Char): Boolean = unicodeTables.any { sub ->
        when (u16(sub)) {
            4 -> glyph4(sub, char.code) != 0
            12 -> glyph12(sub, char.code) != 0
            else -> false
        }
    }

    private fun glyph4(sub: Int, code: Int): Int {
        val count = u16(sub + 6) / 2
        val ends = sub + 14
        val starts = ends + count * 2 + 2
        val deltas = starts + count * 2
        val ranges = deltas + count * 2
        for (index in 0 until count) {
            val end = u16(ends + index * 2)
            val start = u16(starts + index * 2)
            if (code !in start..end) continue
            val delta = u16(deltas + index * 2)
            val range = u16(ranges + index * 2)
            if (range == 0) return (code + delta) and 0xffff
            val position = ranges + index * 2 + range + (code - start) * 2
            require(position.toLong() + 2 <= sub.toLong() + u16(sub + 2))
            val glyph = u16(position)
            return if (glyph == 0) 0 else (glyph + delta) and 0xffff
        }
        return 0
    }

    private fun glyph12(sub: Int, code: Int): Int {
        val count = u32(sub + 12)
        for (index in 0 until count) {
            val record = sub + 16 + index * 12
            val start = u32(record)
            val end = u32(record + 4)
            if (code in start..end) return u32(record + 8) + code - start
        }
        return 0
    }

    private fun u16(position: Int): Int {
        require(position >= 0 && position.toLong() + 2 <= bytes.size)
        return ((bytes[position].toInt() and 255) shl 8) or (bytes[position + 1].toInt() and 255)
    }

    private fun u32(position: Int): Int {
        val value = (u16(position).toLong() shl 16) or u16(position + 2).toLong()
        require(value <= Int.MAX_VALUE)
        return value.toInt()
    }

    companion object {
        private const val RUSSIAN_LETTERS = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя"
    }
}
