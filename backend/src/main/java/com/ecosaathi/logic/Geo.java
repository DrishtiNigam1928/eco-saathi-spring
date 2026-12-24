package com.ecosaathi.logic;

/** Distance maths and the default map centre. No framework code, so it is easy to unit test. */
public final class Geo {

    public static final double DEFAULT_LAT = 25.3176;
    public static final double DEFAULT_LNG = 82.9739;

    private Geo() {
    }

    /** Great-circle distance in metres between two points given in decimal degrees. */
    public static double haversineMeters(double lat1, double lng1, double lat2, double lng2) {
        final double earthRadius = 6371000;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.pow(Math.sin(dLat / 2), 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.pow(Math.sin(dLng / 2), 2);
        return 2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    /** True when the point is the placeholder centre used when a citizen gave no GPS position. */
    public static boolean isDefaultLocation(double lat, double lng) {
        return Math.abs(lat - DEFAULT_LAT) < 1e-5 && Math.abs(lng - DEFAULT_LNG) < 1e-5;
    }
}
