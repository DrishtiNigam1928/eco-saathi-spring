package com.ecosaathi.logic;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import org.junit.jupiter.api.Test;

class ExifGpsTest {

    /** Builds a tiny JPEG that contains only an EXIF block with GPS 25 19' 3.36" N, 82 58' 26.04" E. */
    private static byte[] jpegWithGps() throws IOException {
        ByteArrayOutputStream tiffBytes = new ByteArrayOutputStream();
        DataOutputStream t = new DataOutputStream(tiffBytes); // big-endian, like "MM"
        t.writeBytes("MM");
        t.writeShort(0x002A);
        t.writeInt(8);                 // IFD0 starts at 8
        t.writeShort(1);               // IFD0 has one entry
        t.writeShort(0x8825);          // GPS IFD pointer
        t.writeShort(4);
        t.writeInt(1);
        t.writeInt(26);                // GPS IFD starts at 26
        t.writeInt(0);                 // no next IFD
        t.writeShort(4);               // GPS IFD has four entries
        entryAscii(t, 0x0001, 'N');
        entryRationals(t, 0x0002, 80);
        entryAscii(t, 0x0003, 'E');
        entryRationals(t, 0x0004, 104);
        t.writeInt(0);                 // no next IFD
        rational(t, 25, 1); rational(t, 19, 1); rational(t, 336, 100);
        rational(t, 82, 1); rational(t, 58, 1); rational(t, 2604, 100);
        byte[] tiff = tiffBytes.toByteArray();

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        DataOutputStream o = new DataOutputStream(out);
        o.writeShort(0xFFD8);
        o.writeShort(0xFFE1);
        o.writeShort(2 + 6 + tiff.length);
        o.writeBytes("Exif");
        o.writeShort(0);
        o.write(tiff);
        o.writeShort(0xFFD9);
        return out.toByteArray();
    }

    private static void entryAscii(DataOutputStream t, int tag, char value) throws IOException {
        t.writeShort(tag);
        t.writeShort(2);
        t.writeInt(2);
        t.writeByte(value);
        t.writeByte(0);
        t.writeShort(0);
    }

    private static void entryRationals(DataOutputStream t, int tag, int offset) throws IOException {
        t.writeShort(tag);
        t.writeShort(5);
        t.writeInt(3);
        t.writeInt(offset);
    }

    private static void rational(DataOutputStream t, int num, int den) throws IOException {
        t.writeInt(num);
        t.writeInt(den);
    }

    @Test
    void readsGpsFromExif() throws IOException {
        ExifGps.GpsPoint p = ExifGps.extract(jpegWithGps());
        assertNotNull(p);
        assertEquals(25.3176, p.lat(), 0.0001);
        assertEquals(82.9739, p.lng(), 0.0001);
    }

    @Test
    void returnsNullForNonJpegAndTinyInput() {
        assertNull(ExifGps.extract(new byte[]{1, 2, 3}));
        assertNull(ExifGps.extract("this is not a jpeg at all".getBytes()));
        assertNull(ExifGps.extract(null));
    }

    @Test
    void returnsNullForTruncatedExif() throws IOException {
        byte[] full = jpegWithGps();
        byte[] cut = java.util.Arrays.copyOf(full, 40);
        assertNull(ExifGps.extract(cut));
    }
}
