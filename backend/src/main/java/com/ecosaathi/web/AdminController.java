package com.ecosaathi.web;

import com.ecosaathi.security.AuthUser;
import com.ecosaathi.service.AdminService;
import com.ecosaathi.service.NotificationService;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AdminController {

    private final AdminService admin;
    private final NotificationService notifications;

    public AdminController(AdminService admin, NotificationService notifications) {
        this.admin = admin;
        this.notifications = notifications;
    }

    @GetMapping("/api/departments")
    public Map<String, Object> departments() {
        return admin.listDepartments();
    }

    @PostMapping("/api/departments")
    public ResponseEntity<Map<String, Object>> createDepartment(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(admin.createDepartment(body));
    }

    @GetMapping("/api/admin/admins")
    public Map<String, Object> admins() {
        return admin.listAdmins();
    }

    @PostMapping("/api/admin/create-admin")
    public ResponseEntity<Map<String, Object>> createAdmin(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(admin.createAdmin(body));
    }

    @GetMapping("/api/analytics/overview")
    public ResponseEntity<Map<String, Object>> overview() {
        return ResponseEntity.ok().header("Cache-Control", "no-store").body(admin.overview());
    }

    @GetMapping("/api/citizens/lookup")
    public Map<String, Object> lookup(@RequestParam(value = "phone", required = false) String phone) {
        return admin.lookupCitizen(phone);
    }

    @GetMapping("/api/notifications")
    public Map<String, Object> notifications(@RequestParam(value = "phone", required = false) String phone,
                                             @RequestParam(value = "role", required = false) String role,
                                             @AuthenticationPrincipal AuthUser user) {
        return notifications.list(user, phone, role);
    }

    @PatchMapping("/api/notifications/{id}/read")
    public Map<String, Object> markRead(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        return notifications.markRead(user, id);
    }
}
