package com.ecosaathi.ai;

import java.util.List;

/** Everything the AI gets to see about one citizen report. */
public record AiInput(
        List<AiImage> images,
        byte[] audio,
        String audioMimeType,
        String audioFilename,
        String imageFilename,
        String description,
        String audioTranscript,
        String landmark,
        String area) {

    public static AiInput textOnly(String description, String landmark, String area) {
        return new AiInput(List.of(), null, "", "", "", description, "", landmark, area);
    }
}
