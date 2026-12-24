package com.ecosaathi.ai;

/** A photo to show to the AI model. */
public record AiImage(byte[] data, String mimeType, String filename) {
}
