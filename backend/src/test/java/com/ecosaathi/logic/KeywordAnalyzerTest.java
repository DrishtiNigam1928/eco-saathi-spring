package com.ecosaathi.logic;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class KeywordAnalyzerTest {

    @Test
    void potholeWithAccidentRiskIsHighPriorityAndRoutedToPwd() {
        AnalysisResult r = KeywordAnalyzer.analyze("", "Huge pothole on the main road, accident risk", "", "", "Sigra", "");
        assertTrue(r.isValidCivicIssue());
        assertEquals("pothole", r.category());
        assertEquals("High", r.priority());
        assertNotNull(r.routing());
        assertEquals(2, r.routing().departmentId());
        assertEquals(12, r.routing().slaHours()); // High priority caps the SLA at 12 hours
    }

    @Test
    void minorCosmeticIssueIsLowPriority() {
        AnalysisResult r = KeywordAnalyzer.analyze("", "minor cosmetic crack on the pavement", "", "", "", "");
        assertEquals("pothole", r.category());
        assertEquals("Low", r.priority());
        assertEquals(48, r.routing().slaHours());
    }

    @Test
    void garbageNearHospitalIsHigh() {
        AnalysisResult r = KeywordAnalyzer.analyze("", "garbage overflowing near the hospital gate", "", "", "", "");
        assertEquals("garbage", r.category());
        assertEquals("High", r.priority());
    }

    @Test
    void unrelatedTextIsRejectedAsOutOfScope() {
        AnalysisResult r = KeywordAnalyzer.analyze("selfie.jpg", "me at my birthday party", "", "", "", "");
        assertFalse(r.isValidCivicIssue());
        assertEquals("out_of_scope", r.category());
        assertNull(r.routing());
    }

    @Test
    void imageFileNameCanIdentifyTheCategory() {
        AnalysisResult r = KeywordAnalyzer.analyze("sewage_photo.jpg", "", "", "", "", "");
        assertEquals("sewage", r.category());
    }

    @Test
    void confidenceNeverExceedsTheHeuristicCap() {
        AnalysisResult r = KeywordAnalyzer.analyze("pothole.jpg", "pothole road asphalt crater crack pavement", "", "", "", "");
        assertTrue(r.confidence() <= 0.78);
    }
}
