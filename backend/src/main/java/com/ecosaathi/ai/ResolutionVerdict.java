package com.ecosaathi.ai;

/** The AI auditor's decision on a "resolved" proof photo. */
public record ResolutionVerdict(boolean approved, double confidence, String provider, String visualFindings, String reason) {
}
