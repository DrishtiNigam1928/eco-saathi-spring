package com.ecosaathi.web;

import java.util.Map;
import org.springframework.http.HttpStatus;

/** An expected failure that should reach the browser as {success:false, message:...} with a proper status. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final transient Map<String, Object> extra;

    public ApiException(HttpStatus status, String message) {
        this(status, message, Map.of());
    }

    public ApiException(HttpStatus status, String message, Map<String, Object> extra) {
        super(message);
        this.status = status;
        this.extra = extra;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public Map<String, Object> getExtra() {
        return extra;
    }
}
