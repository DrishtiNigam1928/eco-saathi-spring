package com.ecosaathi.logic;

import java.util.List;

/** One municipal category: which department owns it, its SLA, and the words that identify it offline. */
public record CategoryRule(
        String category,
        String name,
        int departmentId,
        int slaHours,
        List<String> keywords,
        String defaultPriority,
        List<String> urgencyKeywords) {
}
