package com.ecosaathi.logic;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

/**
 * Groups duplicate reports: open complaints of the same category within 150 m of each other (or in the same area when
 * neither has a real GPS position) form a cluster. Every member of a cluster of two or more is raised to High priority.
 *
 * <p>Pure function: it takes a snapshot of the complaints and returns only the rows that need to change.
 */
public final class ClusterEngine {

    public static final double RADIUS_METERS = 150;

    /** The fields of a complaint that clustering needs. */
    public record Node(long id, String trackingId, String category, Double lat, Double lng, String area,
                       String status, String priority, boolean priorityEscalated,
                       String clusterId, int clusterCount, boolean clusterLead) {
    }

    /**
     * A change to apply. When {@code forceHigh} is true the complaint's priority becomes High and its escalated flag
     * is set to {@code priorityEscalated}; otherwise only the cluster fields change.
     */
    public record Update(long id, String clusterId, int clusterCount, boolean clusterLead,
                         boolean forceHigh, boolean priorityEscalated) {
    }

    private ClusterEngine() {
    }

    private static boolean isClosed(Node n) {
        String s = n.status() == null ? "" : n.status().toLowerCase(Locale.ROOT);
        return s.equals("resolved") || s.equals("rejected");
    }

    static boolean sameProblemSamePlace(Node a, Node b) {
        String catA = a.category() == null ? "" : a.category().trim().toLowerCase(Locale.ROOT);
        String catB = b.category() == null ? "" : b.category().trim().toLowerCase(Locale.ROOT);
        if (catA.isEmpty() || !catA.equals(catB)) {
            return false;
        }
        if (!finite(a.lat()) || !finite(a.lng()) || !finite(b.lat()) || !finite(b.lng())) {
            return false;
        }
        boolean defaultA = Geo.isDefaultLocation(a.lat(), a.lng());
        boolean defaultB = Geo.isDefaultLocation(b.lat(), b.lng());
        if (defaultA && defaultB) {
            String areaA = a.area() == null ? "" : a.area().trim().toLowerCase(Locale.ROOT);
            String areaB = b.area() == null ? "" : b.area().trim().toLowerCase(Locale.ROOT);
            return !areaA.isEmpty() && areaA.equals(areaB);
        }
        return Geo.haversineMeters(a.lat(), a.lng(), b.lat(), b.lng()) <= RADIUS_METERS;
    }

    private static boolean finite(Double d) {
        return d != null && !d.isNaN() && !d.isInfinite();
    }

    /** @param all every complaint, in ascending id order */
    public static List<Update> compute(List<Node> all) {
        List<Update> updates = new ArrayList<>();
        List<Node> active = new ArrayList<>();

        for (Node n : all) {
            if (isClosed(n)) {
                if (n.clusterId() != null || n.clusterCount() != 1 || n.clusterLead()) {
                    updates.add(new Update(n.id(), null, 1, false, false, n.priorityEscalated()));
                }
            } else {
                active.add(n);
            }
        }

        Set<Long> visited = new HashSet<>();
        for (Node start : active) {
            if (visited.contains(start.id())) {
                continue;
            }
            List<Node> component = new ArrayList<>();
            ArrayDeque<Node> queue = new ArrayDeque<>();
            queue.add(start);
            visited.add(start.id());
            while (!queue.isEmpty()) {
                Node current = queue.poll();
                component.add(current);
                for (Node candidate : active) {
                    if (!visited.contains(candidate.id()) && sameProblemSamePlace(current, candidate)) {
                        visited.add(candidate.id());
                        queue.add(candidate);
                    }
                }
            }
            component.sort(Comparator.comparingLong(Node::id));

            if (component.size() >= 2) {
                Node lead = component.get(0);
                String clusterId = "CLU-" + lead.trackingId();
                int count = component.size();
                for (int idx = 0; idx < count; idx++) {
                    Node row = component.get(idx);
                    boolean isLead = idx == 0;
                    boolean alreadyHigh = "high".equalsIgnoreCase(row.priority());
                    boolean escalated = alreadyHigh ? row.priorityEscalated() : true;
                    boolean changed = !Objects.equals(row.clusterId(), clusterId)
                            || row.clusterCount() != count
                            || row.clusterLead() != isLead
                            || !"High".equals(row.priority())
                            || row.priorityEscalated() != escalated;
                    if (changed) {
                        updates.add(new Update(row.id(), clusterId, count, isLead, true, escalated));
                    }
                }
            } else {
                Node single = component.get(0);
                if (single.clusterId() != null || single.clusterCount() != 1 || single.clusterLead()) {
                    updates.add(new Update(single.id(), null, 1, false, false, single.priorityEscalated()));
                }
            }
        }
        return updates;
    }
}
