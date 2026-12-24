package com.ecosaathi.domain;

import java.util.Locale;

public enum Role {
    CITIZEN, DEPT_ADMIN, SUPERADMIN;

    /** The lowercase name the React app uses ("citizen", "dept_admin", "superadmin"). */
    public String wire() {
        return name().toLowerCase(Locale.ROOT);
    }
}
