package com.ecosaathi.logic;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class GeoTest {

    @Test
    void sameDistanceIsZero() {
        assertEquals(0.0, Geo.haversineMeters(25.3176, 82.9739, 25.3176, 82.9739), 0.001);
    }

    @Test
    void oneThousandthOfADegreeNorthIsAboutOneHundredElevenMetres() {
        double d = Geo.haversineMeters(25.3176, 82.9739, 25.3186, 82.9739);
        assertTrue(d > 105 && d < 117, "distance was " + d);
    }

    @Test
    void recognisesTheDefaultLocation() {
        assertTrue(Geo.isDefaultLocation(25.3176, 82.9739));
        assertFalse(Geo.isDefaultLocation(25.4, 82.9739));
    }
}
