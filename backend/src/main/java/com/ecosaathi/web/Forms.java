package com.ecosaathi.web;

import java.util.LinkedHashMap;
import java.util.Map;

/** Small helpers shared by the controllers. */
final class Forms {

    private Forms() {
    }

    /** Turns a JSON body into the same shape as multipart form fields (string values, nulls dropped). */
    static Map<String, String> flatten(Map<String, Object> body) {
        Map<String, String> out = new LinkedHashMap<>();
        if (body != null) {
            body.forEach((k, v) -> {
                if (v != null) {
                    out.put(k, String.valueOf(v));
                }
            });
        }
        return out;
    }
}
