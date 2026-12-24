package com.ecosaathi.service;

import com.ecosaathi.domain.Notification;
import com.ecosaathi.domain.Role;
import com.ecosaathi.repository.NotificationRepository;
import com.ecosaathi.security.AuthUser;
import com.ecosaathi.web.ApiException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Alerts. Citizen alerts are stored under the citizen's phone number; department alerts under the department id
 * (role "dept_admin"). Everybody can read only their own.
 */
@Service
public class NotificationService {

    private final NotificationRepository repo;

    public NotificationService(NotificationRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public void create(String userPhone, String role, Long complaintId, String title, String message, String type) {
        Notification n = new Notification();
        n.setUserPhone(userPhone);
        n.setRole(role);
        n.setComplaintId(complaintId);
        n.setTitle(title);
        n.setMessage(message);
        n.setType(type);
        repo.save(n);
    }

    /** The key under which this person's alerts are stored, or null for the super admin (who sees any). */
    private static String ownerKey(AuthUser user) {
        if (user.role() == Role.CITIZEN) {
            return user.phone();
        }
        if (user.role() == Role.DEPT_ADMIN) {
            return user.departmentId() == null ? "" : String.valueOf(user.departmentId());
        }
        return null;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> list(AuthUser user, String phone, String role) {
        String key = ownerKey(user);
        List<Notification> rows;
        if (key != null) {
            rows = repo.findTop20ByUserPhoneOrderByIdDesc(key);
        } else if (phone != null && !phone.isBlank()) {
            rows = repo.findTop20ByUserPhoneOrderByIdDesc(phone.trim());
        } else {
            rows = repo.findTop20ByRoleOrderByIdDesc(role == null || role.isBlank() ? "citizen" : role.trim());
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true);
        m.put("notifications", rows.stream().map(ComplaintMapper::toMap).toList());
        return m;
    }

    @Transactional
    public Map<String, Object> markRead(AuthUser user, long id) {
        Notification n = repo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found"));
        String key = ownerKey(user);
        if (key != null && !key.equals(n.getUserPhone())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Notification not found");
        }
        n.setRead(true);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true);
        return m;
    }
}
