package com.ecosaathi.service;

import com.ecosaathi.domain.Complaint;
import com.ecosaathi.domain.Department;
import com.ecosaathi.domain.Role;
import com.ecosaathi.domain.UserAccount;
import com.ecosaathi.domain.Citizen;
import com.ecosaathi.logic.CategoryRules;
import com.ecosaathi.repository.CitizenRepository;
import com.ecosaathi.repository.ComplaintRepository;
import com.ecosaathi.repository.DepartmentRepository;
import com.ecosaathi.repository.UserRepository;
import com.ecosaathi.web.ApiException;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Departments, staff accounts, analytics and citizen lookup. */
@Service
public class AdminService {

    private static final Map<String, String> CATEGORY_NAMES = Map.of(
            "garbage", "Garbage & Waste", "pothole", "Pothole & Roads", "streetlight", "Street Lights",
            "water_leak", "Water Works", "sewage", "Sewage & Drain", "traffic_signal", "Traffic Signals",
            "tree", "Trees & Parks");

    private final DepartmentRepository departments;
    private final ComplaintRepository complaints;
    private final UserRepository users;
    private final CitizenRepository citizens;
    private final PasswordEncoder encoder;

    public AdminService(DepartmentRepository departments, ComplaintRepository complaints, UserRepository users,
                        CitizenRepository citizens, PasswordEncoder encoder) {
        this.departments = departments;
        this.complaints = complaints;
        this.users = users;
        this.citizens = citizens;
        this.encoder = encoder;
    }

    private static String s(Object o) {
        return o == null ? "" : String.valueOf(o).trim();
    }

    private static String orNull(Object o) {
        String v = s(o);
        return v.isEmpty() ? null : v;
    }

    private static Map<String, Object> deptMap(Department d) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId());
        m.put("name", d.getName());
        m.put("category_key", d.getCategoryKey());
        m.put("head", d.getHead());
        m.put("phone", d.getPhone());
        m.put("email", d.getEmail());
        m.put("zone", d.getZone());
        m.put("active", d.isActive());
        m.put("sla_hours", d.getSlaHours());
        return m;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listDepartments() {
        List<Complaint> all = complaints.findAll();
        List<Map<String, Object>> out = new ArrayList<>();
        for (Department d : departments.findByActiveTrueOrderByIdAsc()) {
            String key = s(d.getCategoryKey()).toLowerCase(Locale.ROOT);
            long total = 0;
            long pending = 0;
            long resolved = 0;
            for (Complaint c : all) {
                if (s(c.getCategory()).toLowerCase(Locale.ROOT).equals(key)) {
                    total++;
                    if ("pending".equals(c.getStatus())) {
                        pending++;
                    }
                    if ("resolved".equals(c.getStatus())) {
                        resolved++;
                    }
                }
            }
            Map<String, Object> m = deptMap(d);
            m.put("totalIssues", total);
            m.put("pendingIssues", pending);
            m.put("resolvedIssues", resolved);
            out.add(m);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("departments", out);
        return res;
    }

    @Transactional
    public Map<String, Object> createDepartment(Map<String, Object> body) {
        String name = s(body.get("name"));
        if (name.isEmpty() || name.length() > 150) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Department name is required (max 150 characters).");
        }
        if (departments.existsByNameIgnoreCase(name)) {
            throw new ApiException(HttpStatus.CONFLICT, "A department with this name already exists.");
        }
        Department d = new Department();
        d.setName(name);
        String key = s(body.get("category_key"));
        d.setCategoryKey(key.isEmpty() ? "general" : key.toLowerCase(Locale.ROOT));
        d.setHead(orNull(body.get("head")));
        d.setPhone(orNull(body.get("phone")));
        d.setEmail(orNull(body.get("email")));
        d.setZone(orNull(body.get("zone")));
        d.setActive(true);
        int sla = 24;
        try {
            sla = Integer.parseInt(s(body.get("sla_hours")));
        } catch (NumberFormatException e) {
            // keep default
        }
        d.setSlaHours(sla > 0 && sla <= 720 ? sla : 24);
        d = departments.save(d);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("id", d.getId());
        res.put("department", deptMap(d));
        res.put("message", "Department created successfully");
        return res;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listAdmins() {
        Map<Long, String> names = new java.util.HashMap<>();
        for (Department d : departments.findAll()) {
            names.put(d.getId(), d.getName());
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (UserAccount u : users.findByRoleInOrderByIdAsc(List.of(Role.DEPT_ADMIN, Role.SUPERADMIN))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId());
            m.put("name", u.getName());
            m.put("email", u.getEmail());
            m.put("phone", u.getPhone());
            m.put("role", u.getRole().wire());
            m.put("department", u.getDepartmentId() == null ? null : names.get(u.getDepartmentId()));
            m.put("department_id", u.getDepartmentId());
            out.add(m);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("admins", out);
        return res;
    }

    @Transactional
    public Map<String, Object> createAdmin(Map<String, Object> body) {
        String name = s(body.get("name"));
        String email = s(body.get("email")).toLowerCase(Locale.ROOT);
        String password = body.get("password") == null ? "" : String.valueOf(body.get("password"));
        if (name.isEmpty() || email.isEmpty() || !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A name and a valid email are required.");
        }
        if (password.length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 8 characters.");
        }
        Long deptId = null;
        String rawId = s(body.get("department_id"));
        if (!rawId.isEmpty()) {
            try {
                deptId = Long.parseLong(rawId);
            } catch (NumberFormatException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid department.");
            }
        } else if (!s(body.get("department")).isEmpty()) {
            deptId = departments.findFirstByNameContainingIgnoreCase(s(body.get("department")))
                    .map(Department::getId).orElse(null);
        }
        if (deptId == null || !departments.existsById(deptId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please choose a valid department.");
        }
        if (users.existsByEmailIgnoreCaseAndRole(email, Role.DEPT_ADMIN)) {
            throw new ApiException(HttpStatus.CONFLICT, "An admin with this email already exists.");
        }
        UserAccount u = new UserAccount();
        u.setName(name);
        u.setEmail(email);
        u.setPhone(orNull(body.get("phone")));
        u.setRole(Role.DEPT_ADMIN);
        u.setDepartmentId(deptId);
        u.setPasswordHash(encoder.encode(password));
        u = users.save(u);

        Map<String, Object> admin = new LinkedHashMap<>();
        admin.put("id", u.getId());
        admin.put("name", u.getName());
        admin.put("email", u.getEmail());
        admin.put("phone", u.getPhone());
        admin.put("department_id", u.getDepartmentId());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Department admin created successfully");
        res.put("admin", admin);
        return res;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> lookupCitizen(String phone) {
        String p = s(phone);
        if (p.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Phone is required");
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        Citizen c = citizens.findByPhone(p).orElse(null);
        if (c == null) {
            res.put("citizen", null);
        } else {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", c.getName());
            m.put("phone", c.getPhone());
            res.put("citizen", m);
        }
        return res;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> overview() {
        List<Complaint> rows = complaints.findAll();
        int total = rows.size();
        long pending = rows.stream().filter(c -> "pending".equalsIgnoreCase(c.getStatus())).count();
        long inProgress = rows.stream()
                .filter(c -> "in-progress".equalsIgnoreCase(c.getStatus()) || "accepted".equalsIgnoreCase(c.getStatus())).count();
        long resolved = rows.stream().filter(c -> "resolved".equalsIgnoreCase(c.getStatus())).count();
        String rate = total > 0 ? Math.round(resolved * 100.0 / total) + "%" : "0%";

        Map<String, Integer> cats = new LinkedHashMap<>();
        Map<String, Integer> prios = new LinkedHashMap<>();
        for (Complaint c : rows) {
            cats.merge(c.getCategory() == null ? "general" : c.getCategory(), 1, Integer::sum);
            prios.merge(c.getPriority() == null ? "Medium" : c.getPriority(), 1, Integer::sum);
        }
        List<Map<String, Object>> pie = new ArrayList<>();
        cats.forEach((k, v) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", CATEGORY_NAMES.getOrDefault(k, k));
            m.put("value", v);
            pie.add(m);
        });
        List<Map<String, Object>> prio = new ArrayList<>();
        prios.forEach((k, v) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("priority", k);
            m.put("count", v);
            prio.add(m);
        });

        YearMonth now = YearMonth.now(ZoneOffset.UTC);
        List<Map<String, Object>> monthly = new ArrayList<>();
        Map<YearMonth, Integer> idx = new LinkedHashMap<>();
        for (int off = 5; off >= 0; off--) {
            YearMonth ym = now.minusMonths(off);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("month", ym.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH));
            m.put("issues", 0);
            idx.put(ym, monthly.size());
            monthly.add(m);
        }
        for (Complaint c : rows) {
            Instant t = c.getCreatedAt();
            if (t == null) {
                continue;
            }
            Integer i = idx.get(YearMonth.from(t.atZone(ZoneOffset.UTC)));
            if (i != null) {
                monthly.get(i).merge("issues", 1, (a, b) -> (Integer) a + (Integer) b);
            }
        }

        List<Map<String, Object>> stats = new ArrayList<>();
        stats.add(stat("Total Issues", total));
        stats.add(stat("Pending Issues", pending));
        stats.add(stat("In-Progress", inProgress));
        stats.add(stat("Resolved Issues", resolved));
        stats.add(stat("Resolution Rate", rate));

        Map<String, Object> impact = new LinkedHashMap<>();
        impact.put("total", total);
        impact.put("resolved", resolved);
        impact.put("active", pending + inProgress);
        impact.put("pending", pending);
        impact.put("inProgress", inProgress);
        impact.put("resolutionRate", rate);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("stats", stats);
        res.put("impact", impact);
        res.put("pieData", pie);
        res.put("monthlyData", monthly);
        res.put("priorityBreakdown", prio);
        return res;
    }

    private static Map<String, Object> stat(String label, Object value) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("label", label);
        m.put("value", value);
        return m;
    }

    /** Used by the seeder: the rules are the source of truth for the 7 default departments. */
    public static int defaultDepartmentCount() {
        return CategoryRules.ALL.size();
    }
}
