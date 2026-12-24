package com.ecosaathi.logic;

/**
 * Reads the GPS position stored inside a JPEG photo (EXIF data), if there is one.
 * Pure Java, no libraries. Returns null when the file is not a JPEG or has no GPS tags.
 */
public final class ExifGps {

    public record GpsPoint(double lat, double lng) {
    }

    private ExifGps() {
    }

    public static GpsPoint extract(byte[] buf) {
        try {
            if (buf == null || buf.length < 12) {
                return null;
            }
            if ((buf[0] & 0xFF) != 0xFF || (buf[1] & 0xFF) != 0xD8) {
                return null; // not a JPEG
            }
            int offset = 2;
            while (offset + 4 <= buf.length) {
                if ((buf[offset] & 0xFF) != 0xFF) {
                    break;
                }
                int marker = buf[offset + 1] & 0xFF;
                if (marker == 0xDA || marker == 0xD9) {
                    break; // start of image data / end of image
                }
                int segLength = u16(buf, offset + 2, false);
                if (segLength < 2 || offset + 2 + segLength > buf.length) {
                    break;
                }
                if (marker == 0xE1 && segLength >= 14 && "Exif\0\0".equals(ascii(buf, offset + 4, 6))) {
                    return readExifSegment(buf, offset + 10);
                }
                offset += 2 + segLength;
            }
            return null;
        } catch (RuntimeException e) {
            return null; // truncated or corrupt data
        }
    }

    private static GpsPoint readExifSegment(byte[] buf, int tiffStart) {
        String endian = ascii(buf, tiffStart, 2);
        boolean le = "II".equals(endian);
        if (!le && !"MM".equals(endian)) {
            return null;
        }
        long firstIfd = u32(buf, tiffStart + 4, le);
        int ifd0 = (int) (tiffStart + firstIfd);
        if (ifd0 + 2 > buf.length) {
            return null;
        }
        int numEntries = u16(buf, ifd0, le);
        long gpsIfdOffset = -1;
        for (int i = 0; i < numEntries; i++) {
            int entry = ifd0 + 2 + i * 12;
            if (entry + 12 > buf.length) {
                break;
            }
            if (u16(buf, entry, le) == 0x8825) {
                gpsIfdOffset = tiffStart + u32(buf, entry + 8, le);
                break;
            }
        }
        if (gpsIfdOffset < 0 || gpsIfdOffset + 2 > buf.length) {
            return null;
        }
        int gps = (int) gpsIfdOffset;
        int gpsEntries = u16(buf, gps, le);
        char latRef = 'N';
        char lngRef = 'E';
        double[] latDms = null;
        double[] lngDms = null;
        for (int i = 0; i < gpsEntries; i++) {
            int entry = gps + 2 + i * 12;
            if (entry + 12 > buf.length) {
                break;
            }
            int tag = u16(buf, entry, le);
            long count = u32(buf, entry + 4, le);
            int valOffset = (int) (tiffStart + u32(buf, entry + 8, le));
            if (tag == 0x0001) {
                char c = (char) (buf[entry + 8] & 0xFF);
                latRef = c == 0 ? 'N' : c;
            } else if (tag == 0x0003) {
                char c = (char) (buf[entry + 8] & 0xFF);
                lngRef = c == 0 ? 'E' : c;
            } else if (tag == 0x0002 && count >= 3) {
                latDms = new double[]{rational(buf, valOffset, le), rational(buf, valOffset + 8, le),
                        rational(buf, valOffset + 16, le)};
            } else if (tag == 0x0004 && count >= 3) {
                lngDms = new double[]{rational(buf, valOffset, le), rational(buf, valOffset + 8, le),
                        rational(buf, valOffset + 16, le)};
            }
        }
        Double lat = toDecimal(latDms, latRef);
        Double lng = toDecimal(lngDms, lngRef);
        if (lat != null && lng != null && (Math.abs(lat) > 0.001 || Math.abs(lng) > 0.001)) {
            return new GpsPoint(lat, lng);
        }
        return null;
    }

    private static Double toDecimal(double[] dms, char ref) {
        if (dms == null || dms.length < 3) {
            return null;
        }
        double dec = dms[0] + dms[1] / 60 + dms[2] / 3600;
        if (Double.isNaN(dec) || Double.isInfinite(dec)) {
            return null;
        }
        return (ref == 'S' || ref == 'W') ? -dec : dec;
    }

    private static double rational(byte[] b, int o, boolean le) {
        if (o < 0 || o + 8 > b.length) {
            return 0;
        }
        long num = u32(b, o, le);
        long den = u32(b, o + 4, le);
        return den == 0 ? 0 : (double) num / den;
    }

    private static int u16(byte[] b, int o, boolean le) {
        return le ? ((b[o] & 0xFF) | ((b[o + 1] & 0xFF) << 8)) : (((b[o] & 0xFF) << 8) | (b[o + 1] & 0xFF));
    }

    private static long u32(byte[] b, int o, boolean le) {
        if (le) {
            return (b[o] & 0xFFL) | ((b[o + 1] & 0xFFL) << 8) | ((b[o + 2] & 0xFFL) << 16) | ((b[o + 3] & 0xFFL) << 24);
        }
        return ((b[o] & 0xFFL) << 24) | ((b[o + 1] & 0xFFL) << 16) | ((b[o + 2] & 0xFFL) << 8) | (b[o + 3] & 0xFFL);
    }

    private static String ascii(byte[] b, int o, int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append((char) (b[o + i] & 0xFF));
        }
        return sb.toString();
    }
}
