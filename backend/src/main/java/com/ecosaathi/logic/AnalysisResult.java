package com.ecosaathi.logic;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Outcome of analysing a citizen report (by an AI model or by the keyword rules). */
public record AnalysisResult(
        boolean isValidCivicIssue,
        String category,
        String priority,
        double confidence,
        List<String> tags,
        String visualFindings,
        String transcript,
        String mode,
        String provider,
        String fallbackReason,
        String rejectionReason,
        String aiAnalysis,
        Routing routing) {

    /** Where the report goes and how long the department has to resolve it. */
    public record Routing(int departmentId, String departmentName, String category, int slaHours, String routingRule) {

        public Map<String, Object> toMap() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("department_id", departmentId);
            m.put("department_name", departmentName);
            m.put("category", category);
            m.put("sla_hours", slaHours);
            m.put("routing_rule", routingRule);
            return m;
        }
    }

    public static Routing buildRouting(CategoryRule rule, String priority, double confidence, String sourceLabel) {
        String text = "Auto-routed to " + rule.name() + " via " + sourceLabel + " (\"" + rule.category() + "\", "
                + Math.round(confidence * 100) + "% confidence).";
        return new Routing(rule.departmentId(), rule.name(), rule.category(),
                CategoryRules.computeSlaHours(rule, priority), text);
    }

    /** JSON shape sent to the browser (camelCase keys, as the original Node API did). */
    public Map<String, Object> toMap() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("isValidCivicIssue", isValidCivicIssue);
        m.put("category", category);
        m.put("priority", priority);
        m.put("confidence", confidence);
        m.put("tags", tags);
        m.put("visualFindings", visualFindings);
        m.put("transcript", transcript);
        m.put("mode", mode);
        m.put("provider", provider);
        if (fallbackReason != null) {
            m.put("fallbackReason", fallbackReason);
        }
        m.put("rejectionReason", rejectionReason);
        m.put("aiAnalysis", aiAnalysis);
        m.put("routing", routing == null ? null : routing.toMap());
        return m;
    }
}
