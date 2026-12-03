package io.github.ceniorpomidor.workcalendar.domain.font

import java.nio.ByteBuffer
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class FontCoverageTest {
    @Test
    fun `format 4 checks the font itself without fallback glyphs`() {
        val latin = FontCoverage(font4(false))
        assertTrue(latin.hasGlyph('A'))
        assertFalse(latin.hasGlyph('Ё'))
        assertFalse(latin.hasCyrillic)
        val russian = FontCoverage(font4(true))
        assertTrue(russian.hasCyrillic)
        assertFalse(russian.hasGlyph('中'))
    }

    @Test
    fun `format 12 supports Cyrillic groups`() {
        val buffer = base(40, 10)
        buffer.putShort(40, 12)
        buffer.putInt(44, 40)
        buffer.putInt(52, 2)
        buffer.putInt(56, 32).putInt(60, 127).putInt(64, 1)
        buffer.putInt(68, 0x400).putInt(72, 0x4ff).putInt(76, 100)
        assertTrue(FontCoverage(buffer.array()).hasCyrillic)
    }

    @Test
    fun `malformed offsets and truncated files are rejected`() {
        assertThrows(IllegalArgumentException::class.java) { FontCoverage(byteArrayOf(1, 2)) }
        val invalid = font4(true)
        ByteBuffer.wrap(invalid).putInt(20, Int.MAX_VALUE)
        assertThrows(IllegalArgumentException::class.java) { FontCoverage(invalid) }
    }

    private fun font4(cyrillic: Boolean): ByteArray {
        val count = if (cyrillic) 3 else 2
        val length = 16 + count * 8
        val buffer = base(length, 1)
        buffer.putShort(40, 4)
        buffer.putShort(42, length.toShort())
        buffer.putShort(46, (count * 2).toShort())
        val starts = 54 + count * 2 + 2
        val deltas = starts + count * 2
        val ranges = deltas + count * 2
        val segments = if (cyrillic) listOf(32 to 127, 0x400 to 0x4ff, 0xffff to 0xffff)
            else listOf(32 to 127, 0xffff to 0xffff)
        segments.forEachIndexed { index, (start, end) ->
            buffer.putShort(54 + index * 2, end.toShort())
            buffer.putShort(starts + index * 2, start.toShort())
            buffer.putShort(deltas + index * 2, 1)
            buffer.putShort(ranges + index * 2, 0)
        }
        return buffer.array()
    }

    private fun base(subLength: Int, encoding: Int): ByteBuffer {
        val buffer = ByteBuffer.allocate(40 + subLength)
        buffer.putInt(0, 0x10000)
        buffer.putShort(4, 1)
        buffer.position(12)
        buffer.put("cmap".toByteArray())
        buffer.putInt(20, 28)
        buffer.putInt(24, 12 + subLength)
        buffer.putShort(30, 1)
        buffer.putShort(32, 3)
        buffer.putShort(34, encoding.toShort())
        buffer.putInt(36, 12)
        return buffer
    }
}
