package com.ecosaathi.logic;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class ClusterEngineTest {

    private static ClusterEngine.Node node(long id, String category, double lat, double lng, String area,
                                           String status, String priority) {
        return new ClusterEngine.Node(id, "ECO-" + id, category, lat, lng, area, status, priority, false, null, 1, false);
    }

    @Test
    void nearbyReportsOfTheSameProblemFormOneCluster() {
        List<ClusterEngine.Node> all = List.of(
                node(1, "pothole", 25.3200, 82.9800, "A", "pending", "Medium"),
                node(2, "pothole", 25.3205, 82.9800, "A", "pending", "Medium"),   // about 55 m away
                node(3, "pothole", 25.3210, 82.9800, "A", "pending", "Medium"),   // about 55 m from #2
                node(4, "pothole", 25.4000, 82.9800, "B", "pending", "Medium"),   // far away
                node(5, "garbage", 25.3200, 82.9800, "A", "pending", "Medium"));  // different problem

        List<ClusterEngine.Update> updates = ClusterEngine.compute(all);
        assertEquals(3, updates.size());
        for (ClusterEngine.Update u : updates) {
            assertEquals("CLU-ECO-1", u.clusterId());
            assertEquals(3, u.clusterCount());
            assertTrue(u.forceHigh());
            assertTrue(u.priorityEscalated());
            assertEquals(u.id() == 1, u.clusterLead());
        }
    }

    @Test
    void resultingStateIsStable() {
        List<ClusterEngine.Node> settled = List.of(
                new ClusterEngine.Node(1, "ECO-1", "pothole", 25.3200, 82.9800, "A", "pending", "High", true, "CLU-ECO-1", 2, true),
                new ClusterEngine.Node(2, "ECO-2", "pothole", 25.3205, 82.9800, "A", "pending", "High", true, "CLU-ECO-1", 2, false));
        assertTrue(ClusterEngine.compute(settled).isEmpty());
    }

    @Test
    void alreadyHighReportKeepsItsEscalatedFlag() {
        List<ClusterEngine.Node> all = new ArrayList<>();
        all.add(node(1, "pothole", 25.3200, 82.9800, "A", "pending", "Medium"));
        all.add(node(2, "pothole", 25.3205, 82.9800, "A", "pending", "High"));
        ClusterEngine.Update second = ClusterEngine.compute(all).stream().filter(u -> u.id() == 2).findFirst().orElseThrow();
        assertFalse(second.priorityEscalated());
    }

    @Test
    void closedComplaintsLeaveTheirClusterAndTheClusterShrinks() {
        List<ClusterEngine.Node> all = List.of(
                new ClusterEngine.Node(1, "ECO-1", "pothole", 25.3200, 82.9800, "A", "resolved", "High", true, "CLU-ECO-1", 2, true),
                new ClusterEngine.Node(2, "ECO-2", "pothole", 25.3205, 82.9800, "A", "pending", "High", true, "CLU-ECO-1", 2, false));
        List<ClusterEngine.Update> updates = ClusterEngine.compute(all);
        assertEquals(2, updates.size());
        for (ClusterEngine.Update u : updates) {
            assertEquals(null, u.clusterId());
            assertEquals(1, u.clusterCount());
            assertFalse(u.clusterLead());
            assertFalse(u.forceHigh());
        }
    }

    @Test
    void withoutGpsReportsClusterByAreaName() {
        List<ClusterEngine.Node> same = List.of(
                node(1, "sewage", Geo.DEFAULT_LAT, Geo.DEFAULT_LNG, "Assi", "pending", "Medium"),
                node(2, "sewage", Geo.DEFAULT_LAT, Geo.DEFAULT_LNG, "assi", "pending", "Medium"));
        assertEquals(2, ClusterEngine.compute(same).size());

        List<ClusterEngine.Node> different = List.of(
                node(1, "sewage", Geo.DEFAULT_LAT, Geo.DEFAULT_LNG, "Assi", "pending", "Medium"),
                node(2, "sewage", Geo.DEFAULT_LAT, Geo.DEFAULT_LNG, "Lanka", "pending", "Medium"));
        assertTrue(ClusterEngine.compute(different).isEmpty());
    }
}
