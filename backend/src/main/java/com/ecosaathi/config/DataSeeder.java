package com.ecosaathi.config;

import com.ecosaathi.domain.Citizen;
import com.ecosaathi.domain.Department;
import com.ecosaathi.domain.Role;
import com.ecosaathi.domain.UserAccount;
import com.ecosaathi.repository.CitizenRepository;
import com.ecosaathi.repository.DepartmentRepository;
import com.ecosaathi.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * First-run data. The 7 departments are always created (the complaint categories depend on them).
 * Demo logins (password 123456) are created only when DEMO_DATA=true. Otherwise a single super admin is created
 * from ADMIN_EMAIL / ADMIN_PASSWORD, and the app refuses to start if no password was given.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String DEMO_PASSWORD = "123456";

    private final DepartmentRepository departments;
    private final UserRepository users;
    private final CitizenRepository citizens;
    private final PasswordEncoder encoder;
    private final boolean demo;
    private final String adminEmail;
    private final String adminPassword;

    public DataSeeder(DepartmentRepository departments, UserRepository users, CitizenRepository citizens,
                      PasswordEncoder encoder, @Value("${app.demo-data:true}") boolean demo,
                      @Value("${app.admin.email:admin@eco.com}") String adminEmail,
                      @Value("${app.admin.password:}") String adminPassword) {
        this.departments = departments;
        this.users = users;
        this.citizens = citizens;
        this.encoder = encoder;
        this.demo = demo;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedDepartments();
        if (demo) {
            log.warn("DEMO_DATA=true: demo logins with the password '123456' are enabled. Never use this in production.");
            seedDemoUsers();
        } else {
            seedRealAdmin();
        }
    }

    private void seedDepartments() {
        if (departments.count() > 0) {
            return;
        }
        // Inserted in this order so the ids are 1..7, matching the category rules.
        dept("Health & Sanitation Department", "garbage", "Sonia Verma", "+91 91234 56789", "sanitation@eco.gov.in", "Zone A - Sigra & Central", 24);
        dept("Public Works Department (PWD)", "pothole", "Ramesh Kumar", "+91 98765 43210", "pwd@eco.gov.in", "Zone B - Cantt & North", 48);
        dept("Electricity & Lighting Board", "streetlight", "Anil Sharma", "+91 98221 12345", "lighting@eco.gov.in", "Zone C - DLW & South", 18);
        dept("Jal Sansthan (Water Works)", "water_leak", "Pooja Tiwari", "+91 99112 33445", "water@eco.gov.in", "Zone D - Bhelupur & Dashashwamedh", 12);
        dept("Sewage & Drainage Department", "sewage", "Vikram Yadav", "+91 94150 99887", "sewage@eco.gov.in", "Zone E - Assi & Lanka", 24);
        dept("Traffic & Transport Authority", "traffic_signal", "Manish Gupta", "+91 93350 44556", "traffic@eco.gov.in", "Zone Central", 6);
        dept("Horticulture & Urban Forestry", "tree", "Dr. Radhika Sen", "+91 97210 77665", "parks@eco.gov.in", "All Zones", 36);
        departments.flush();
    }

    private void dept(String name, String key, String head, String phone, String email, String zone, int sla) {
        Department d = new Department();
        d.setName(name);
        d.setCategoryKey(key);
        d.setHead(head);
        d.setPhone(phone);
        d.setEmail(email);
        d.setZone(zone);
        d.setActive(true);
        d.setSlaHours(sla);
        departments.save(d);
    }

    private void seedDemoUsers() {
        user("Super Administrator", "admin@eco.com", "+91 99999 00001", Role.SUPERADMIN, null);
        user("Sanitation Dept Admin", "dept@eco.com", "+91 91234 56789", Role.DEPT_ADMIN, 1L);
        user("PWD Admin", "pwd@dept.com", "+91 98765 43210", Role.DEPT_ADMIN, 2L);
        user("Lighting Admin", "lighting@dept.com", "+91 98221 12345", Role.DEPT_ADMIN, 3L);
        user("Jal Sansthan Admin", "water@dept.com", "+91 99112 33445", Role.DEPT_ADMIN, 4L);
        user("Sewage Dept Admin", "sewage@eco.gov.in", "+91 94150 99887", Role.DEPT_ADMIN, 5L);
        user("Traffic Dept Admin", "traffic@dept.com", "+91 93350 44556", Role.DEPT_ADMIN, 6L);
        user("Horticulture Dept Admin", "parks@dept.com", "+91 97210 77665", Role.DEPT_ADMIN, 7L);
        if (citizens.findByPhone("9000000001").isEmpty()) {
            Citizen c = new Citizen();
            c.setName("Demo Citizen");
            c.setPhone("9000000001");
            citizens.save(c);
        }
    }

    private void user(String name, String email, String phone, Role role, Long deptId) {
        if (users.existsByEmailIgnoreCaseAndRole(email, role)) {
            return;
        }
        UserAccount u = new UserAccount();
        u.setName(name);
        u.setEmail(email);
        u.setPhone(phone);
        u.setRole(role);
        u.setDepartmentId(deptId);
        u.setPasswordHash(encoder.encode(DEMO_PASSWORD));
        users.save(u);
    }

    private void seedRealAdmin() {
        if (users.existsByRole(Role.SUPERADMIN)) {
            return;
        }
        if (adminPassword == null || adminPassword.length() < 8) {
            throw new IllegalStateException(
                    "DEMO_DATA is false and no super admin exists. Set ADMIN_PASSWORD (at least 8 characters), and "
                            + "optionally ADMIN_EMAIL, then start again.");
        }
        UserAccount u = new UserAccount();
        u.setName("Super Administrator");
        u.setEmail(adminEmail.trim().toLowerCase());
        u.setRole(Role.SUPERADMIN);
        u.setPasswordHash(encoder.encode(adminPassword));
        users.save(u);
        log.info("Created super admin {}", u.getEmail());
    }
}
