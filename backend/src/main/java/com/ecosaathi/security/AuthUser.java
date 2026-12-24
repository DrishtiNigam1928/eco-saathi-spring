package com.ecosaathi.security;

import com.ecosaathi.domain.Role;

/** The signed-in person, read from the JWT on every request. */
public record AuthUser(Long id, String name, String email, String phone, Role role, Long departmentId) {

    public boolean isAdmin() {
        return role == Role.SUPERADMIN || role == Role.DEPT_ADMIN;
    }
}
