package com.ecosaathi.logic;

import java.util.List;
import java.util.Map;
import java.util.Set;

/** The allowed order of a complaint's status: pending, accepted, in-progress, resolved (or rejected). */
public final class StageRules {

    public static final Set<String> ALLOWED_STATUSES = Set.of("pending", "accepted", "in-progress", "resolved", "rejected");

    private static final Map<String, List<String>> NEXT = Map.of(
            "pending", List.of("accepted", "rejected"),
            "accepted", List.of("in-progress", "rejected"),
            "in-progress", List.of("resolved", "rejected"),
            "resolved", List.of(),
            "rejected", List.of());

    private StageRules() {
    }

    public static boolean isAllowed(String current, String target) {
        return NEXT.getOrDefault(current, List.of()).contains(target);
    }

    public static String warning(String current, String target) {
        if ("resolved".equals(current)) {
            return "This complaint is already resolved and closed.";
        }
        if ("rejected".equals(current)) {
            return "This complaint has already been rejected.";
        }
        if (current.equals(target)) {
            return "Stage already completed: complaint is currently \"" + current + "\".";
        }
        if ("pending".equals(current) && "in-progress".equals(target)) {
            return "Please follow the sequence: click \"Accept Task\" before marking \"In-Progress\".";
        }
        if ("pending".equals(current) && "resolved".equals(target)) {
            return "Please follow the sequence: complete \"Accept Task\" and \"Mark In-Progress\" before \"Resolve & Close\".";
        }
        if ("accepted".equals(current) && "resolved".equals(target)) {
            return "Please follow the sequence: click \"Mark In-Progress\" before \"Resolve & Close\".";
        }
        if ("in-progress".equals(current) && "accepted".equals(target)) {
            return "Stage already completed: \"Accept Task\" is done. Proceed to \"Resolve & Close\".";
        }
        return "Invalid stage jump from \"" + current + "\" to \"" + target
                + "\". Follow sequence: Accept Task -> Mark In-Progress -> Resolve & Close.";
    }
}
