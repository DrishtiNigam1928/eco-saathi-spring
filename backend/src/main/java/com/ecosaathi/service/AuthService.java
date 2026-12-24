package com.ecosaathi.service;

import com.ecosaathi.domain.Citizen;
import com.ecosaathi.domain.Department;
import com.ecosaathi.domain.Role;
import com.ecosaathi.domain.UserAccount;
import com.ecosaathi.repository.CitizenRepository;
import com.ecosaathi.repository.DepartmentRepository;
import com.ecosaathi.repository.UserRepository;
import com.ecosaathi.security.AuthUser;
import com.ecosaathi.security.JwtService;
import com.ecosaathi.web.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Sign-in for the three kinds of people. Admins use email + password (BCrypt); citizens use their mobile number.
 * Five wrong passwords for the same login lock it for one minute.
 *
 * <p>Known gap: the citizen OTP step still runs only in the browser (as in the original project). Anyone who knows a
 * mobile number can sign in as that citizen until a real SMS OTP service is connected.
 */
@Service
public class AuthService {

    private static final int MAX_FAILURES = 5;
    private static final Duration LOCK_TIME = Duration.ofMinutes(1);
    /** Checked when the account does not exist, so a wrong email takes as long as a wrong password. */
    private static final String DUMMY_HASH = new BCryptPasswordEncoder().encode("not-a-real-password");

    private static final class Failures {
        int count;
        Instant lockedUntil = Instant.EPOCH;
    }

    private final UserRepository users;
    private final CitizenRepository citizens;
    private final DepartmentRepository departments;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final Map<String, Failures> failures = new ConcurrentHashMap<>();

    public AuthService(UserRepository users, CitizenRepository citizens, DepartmentRepository departments,
                       PasswordEncoder encoder, JwtService jwt) {
        this.users = users;
        this.citizens = citizens;
        this.departments = departments;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @Transactional
    public Map<String, Object> login(Map<String, Object> body) {
        String role = str(body.get("role"));
        String identifier = !str(body.get("email")).isEmpty() ? str(body.get("email")) : str(body.get("username"));
        String password = body.get("password") == null ? "" : String.valueOf(body.get("password"));
        String phone = str(body.get("phone"));

        if ("superadmin".equals(role)) {
            return adminLogin(identifier, password, Role.SUPERADMIN, "Invalid Super Admin credentials");
        }
        if ("dept_admin".equals(role)) {
            return adminLogin(identifier, password, Role.DEPT_ADMIN, "Invalid Department Admin credentials");
        }
        if (!phone.isEmpty()) {
            return citizenLogin(phone, str(body.get("username")));
        }
        throw new ApiException(HttpStatus.BAD_REQUEST, "Phone or credentials required");
    }

    private Map<String, Object> adminLogin(String identifier, String password, Role role, String failMessage) {
        String key = role.name() + ":" + identifier.toLowerCase(Locale.ROOT);
        checkNotLocked(key);

        Optional<UserAccount> found = users.findFirstByEmailIgnoreCaseAndRole(identifier, role);
        Department dept = null;
        if (found.isEmpty() && role == Role.DEPT_ADMIN) {
            // Department admins may also sign in with their department's email address.
            Optional<Department> byEmail = departments.findFirstByEmailIgnoreCase(identifier);
            if (byEmail.isPresent()) {
                dept = byEmail.get();
                found = users.findFirstByDepartmentIdAndRole(dept.getId(), Role.DEPT_ADMIN);
            }
        }

        String hash = found.map(UserAccount::getPasswordHash).orElse(DUMMY_HASH);
        boolean ok = encoder.matches(password, hash == null ? DUMMY_HASH : hash) && found.isPresent()
                && found.get().getPasswordHash() != null;
        if (!ok) {
            recordFailure(key);
            throw new ApiException(HttpStatus.UNAUTHORIZED, failMessage);
        }
        failures.remove(key);

        UserAccount u = found.get();
        if (dept == null && u.getDepartmentId() != null) {
            dept = departments.findById(u.getDepartmentId()).orElse(null);
        }
        AuthUser auth = new AuthUser(u.getId(), u.getName(), u.getEmail(), u.getPhone(), role, u.getDepartmentId());

        Map<String, Object> user = new LinkedHashMap<>();
        user.put("id", u.getId());
        user.put("name", u.getName());
        user.put("email", u.getEmail());
        user.put("role", role.wire());
        if (role == Role.DEPT_ADMIN) {
            user.put("department_id", u.getDepartmentId());
            user.put("department_name", dept != null ? dept.getName() : "Department");
            user.put("department_category", dept != null && dept.getCategoryKey() != null ? dept.getCategoryKey() : "");
        }
        return success(jwt.issue(auth), user);
    }

    private Map<String, Object> citizenLogin(String rawPhone, String rawName) {
        String phone = rawPhone.replace(" ", "");
        if (!phone.matches("^\\+?[0-9]{7,15}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter a valid mobile number.");
        }
        String name = rawName.isEmpty() ? "Citizen" : (rawName.length() > 100 ? rawName.substring(0, 100) : rawName);

        Citizen citizen = citizens.findByPhone(phone).orElseGet(() -> {
            Citizen c = new Citizen();
            c.setPhone(phone);
            c.setName(name);
            return citizens.save(c);
        });
        if (!name.equals(citizen.getName()) && !rawName.isEmpty()) {
            citizen.setName(name);
        }

        UserAccount account = users.findFirstByPhoneAndRole(phone, Role.CITIZEN).orElseGet(() -> {
            UserAccount a = new UserAccount();
            a.setName(name);
            a.setPhone(phone);
            a.setRole(Role.CITIZEN);
            return users.save(a);
        });
        if (!rawName.isEmpty() && !name.equals(account.getName())) {
            account.setName(name);
        }

        AuthUser auth = new AuthUser(account.getId(), citizen.getName(), null, phone, Role.CITIZEN, null);
        Map<String, Object> user = new LinkedHashMap<>();
        user.put("id", citizen.getId());
        user.put("name", citizen.getName());
        user.put("phone", citizen.getPhone());
        user.put("created_at", citizen.getCreatedAt());
        user.put("role", Role.CITIZEN.wire());
        return success(jwt.issue(auth), user);
    }

    private static Map<String, Object> success(String token, Map<String, Object> user) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true);
        m.put("token", token);
        m.put("user", user);
        return m;
    }

    private void checkNotLocked(String key) {
        Failures f = failures.get(key);
        if (f == null) {
            return;
        }
        synchronized (f) {
            if (Instant.now().isBefore(f.lockedUntil)) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many wrong passwords. Try again in a minute.");
            }
        }
    }

    private void recordFailure(String key) {
        if (failures.size() > 10_000) {
            failures.clear();
        }
        Failures f = failures.computeIfAbsent(key, k -> new Failures());
        synchronized (f) {
            if (++f.count >= MAX_FAILURES) {
                f.count = 0;
                f.lockedUntil = Instant.now().plus(LOCK_TIME);
            }
        }
    }

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o).trim();
    }
}
