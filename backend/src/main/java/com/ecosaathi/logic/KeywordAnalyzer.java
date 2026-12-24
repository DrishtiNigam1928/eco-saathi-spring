package com.ecosaathi.logic;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Offline fallback: classifies a report by matching words. Used only when no AI provider is configured or all of
 * them fail. It cannot look at the photo; it only reads the text and the photo's file name.
 */
public final class KeywordAnalyzer {

    private static final String OUT_OF_SCOPE_MESSAGE =
            "This does not fall under any municipal department. Please check the image you uploaded and provide valid civic issue details.";

    private KeywordAnalyzer() {
    }

    public static AnalysisResult analyze(String imageFilename, String description, String audioTranscript,
                                         String landmark, String area, String fallbackReason) {
        String file = nz(imageFilename);
        String combined = (nz(description) + " " + nz(audioTranscript) + " " + nz(landmark) + " " + nz(area) + " " + file)
                .toLowerCase(Locale.ROOT);

        CategoryRule best = null;
        int highest = 0;
        List<String> tags = new ArrayList<>();
        for (CategoryRule rule : CategoryRules.ALL) {
            int score = 0;
            for (String kw : rule.keywords()) {
                if (combined.contains(kw)) {
                    score += 2;
                    if (!tags.contains(kw)) {
                        tags.add(kw);
                    }
                }
            }
            if (file.toLowerCase(Locale.ROOT).contains(rule.category())) {
                score += 4;
            }
            if (score > highest) {
                highest = score;
                best = rule;
            }
        }

        String reasonNote = (fallbackReason == null || fallbackReason.isBlank()) ? "" : " (" + fallbackReason + ")";
        String reasonText = (fallbackReason == null || fallbackReason.isBlank()) ? "Offline mode" : fallbackReason;

        if (best == null || highest <= 0) {
            return new AnalysisResult(false, "out_of_scope", "Low", 0.25, List.of("out_of_scope"), "",
                    nz(audioTranscript), "offline-fallback", "keyword-rules", reasonText, OUT_OF_SCOPE_MESSAGE,
                    "Offline Keyword Heuristic Fallback" + reasonNote + ": " + OUT_OF_SCOPE_MESSAGE, null);
        }

        double confidence = Math.round(Math.min(0.78, 0.45 + highest * 0.04) * 100) / 100.0;

        String priority = best.defaultPriority();
        String priorityReason = "Standard response priority based on offline keyword rules.";
        int highCount = 0;
        for (String term : CategoryRules.HIGH_PRIORITY_TERMS) {
            if (combined.contains(term)) {
                highCount++;
                if (!tags.contains(term)) {
                    tags.add(term);
                }
            }
        }
        for (String term : best.urgencyKeywords()) {
            if (combined.contains(term)) {
                highCount += 2;
            }
        }
        boolean lowTerm = CategoryRules.LOW_PRIORITY_TERMS.stream().anyMatch(combined::contains);
        if (highCount >= 2 || combined.contains("accident") || combined.contains("open manhole") || combined.contains("live wire")) {
            priority = "High";
            priorityReason = "High severity hazard keywords detected.";
        } else if (lowTerm && highCount == 0) {
            priority = "Low";
            priorityReason = "Routine maintenance keywords detected with no hazard terms.";
        }

        AnalysisResult.Routing routing = AnalysisResult.buildRouting(best, priority, confidence, "Offline Keyword Fallback");
        String analysis = "Offline Keyword Heuristic Fallback" + reasonNote + ": Classified as \"" + best.category() + "\" ("
                + Math.round(confidence * 100) + "% heuristic match). Priority: \"" + priority + "\". " + priorityReason;
        return new AnalysisResult(true, best.category(), priority, confidence, tags, "", nz(audioTranscript),
                "offline-fallback", "keyword-rules", reasonText, "", analysis, routing);
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }
}
