package com.ecosaathi.logic;

import java.util.List;
import java.util.Locale;

/** The seven supported civic categories (same data as the original Node version). */
public final class CategoryRules {

    public static final List<CategoryRule> ALL = List.of(
            new CategoryRule("garbage", "Health & Sanitation Department", 1, 24,
                    List.of("garbage", "trash", "waste", "dump", "overflowing", "debris", "litter", "rubbish", "dustbin", "bin", "plastic", "foul smell", "kachra"),
                    "Medium",
                    List.of("market", "hospital", "school", "overflowing", "toxic", "disease", "infestation", "animals")),
            new CategoryRule("pothole", "Public Works Department (PWD)", 2, 48,
                    List.of("pothole", "road", "asphalt", "crater", "crack", "pavement", "damaged road", "speedbreaker", "footpath", "sidewalk", "gaddha", "sadak"),
                    "High",
                    List.of("deep", "accident", "injury", "two-wheeler", "main road", "highway", "dangerous", "broken axle")),
            new CategoryRule("streetlight", "Electricity & Lighting Board", 3, 18,
                    List.of("streetlight", "street light", "light", "lamp", "dark", "bulb", "wire", "pole", "electricity", "blackout", "batti"),
                    "Medium",
                    List.of("sparking", "live wire", "hanging wire", "danger", "crime", "girls hostel", "junction")),
            new CategoryRule("water_leak", "Jal Sansthan (Water Works)", 4, 12,
                    List.of("water", "pipe", "pipeline", "leak", "burst", "drinking water", "tap", "flooding", "jal", "pani", "valve"),
                    "High",
                    List.of("burst", "flooding homes", "drinking water loss", "submerged", "contamination", "high pressure")),
            new CategoryRule("sewage", "Sewage & Drainage Department", 5, 24,
                    List.of("sewage", "drain", "gutter", "manhole", "drainage", "clogged", "nalla", "dirty water", "sewer", "overflowing gutter"),
                    "High",
                    List.of("open manhole", "child", "stagnant", "dengue", "overflowing into house", "hazardous")),
            new CategoryRule("traffic_signal", "Traffic & Transport Authority", 6, 6,
                    List.of("traffic", "signal", "junction", "congestion", "jam", "red light", "sensor", "zebra crossing"),
                    "High",
                    List.of("blinking", "collision", "deadlock", "busy intersection", "school hours")),
            new CategoryRule("tree", "Horticulture & Urban Forestry", 7, 36,
                    List.of("tree", "branch", "fallen tree", "greenery", "park", "leaves", "bush", "garden", "electric line tree"),
                    "Medium",
                    List.of("fallen on road", "blocking traffic", "fell on car", "touching electric line", "storm")));

    public static final List<String> HIGH_PRIORITY_TERMS = List.of(
            "danger", "accident", "emergency", "urgent", "sparking", "live wire", "open manhole",
            "burst", "hospital", "school", "flood", "injury", "hazard", "severe", "immediately");

    public static final List<String> LOW_PRIORITY_TERMS = List.of(
            "minor", "small", "cosmetic", "paint", "cleaning", "faded", "slight", "suggestion");

    private CategoryRules() {
    }

    /** The rule for an exact category key, or null. */
    public static CategoryRule find(String category) {
        String normalized = category == null ? "" : category.trim().toLowerCase(Locale.ROOT);
        for (CategoryRule r : ALL) {
            if (r.category().equals(normalized)) {
                return r;
            }
        }
        return null;
    }

    /** The rule for a category key, or the first rule when unknown (used when showing old records). */
    public static CategoryRule findOrDefault(String category) {
        CategoryRule r = find(category);
        return r != null ? r : ALL.get(0);
    }

    public static int computeSlaHours(CategoryRule rule, String priority) {
        int base = rule.slaHours() > 0 ? rule.slaHours() : 24;
        if ("High".equals(priority)) {
            return Math.min(12, base);
        }
        if ("Low".equals(priority)) {
            return Math.max(48, base);
        }
        return base;
    }

    /** Returns "Low", "Medium" or "High" (case-insensitive match), else the fallback. */
    public static String normalizePriority(String priority, String fallback) {
        String p = priority == null ? "" : priority.trim();
        for (String valid : List.of("Low", "Medium", "High")) {
            if (valid.equalsIgnoreCase(p)) {
                return valid;
            }
        }
        return fallback;
    }
}
