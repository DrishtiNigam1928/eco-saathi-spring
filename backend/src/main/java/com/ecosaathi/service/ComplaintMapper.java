package com.ecosaathi.service;

import com.ecosaathi.domain.ActivityLog;
import com.ecosaathi.domain.Complaint;
import com.ecosaathi.domain.Department;
import com.ecosaathi.domain.Notification;
import com.ecosaathi.logic.CategoryRule;
import com.ecosaathi.logic.CategoryRules;
import com.ecosaathi.logic.Geo;
import com.ecosaathi.security.AuthUser;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/** Builds the JSON the React app expects (snake_case keys, same fields as the original Node API). */
public final class ComplaintMapper {

    private ComplaintMapper() {
    }

    /** A viewer may see the reporter's full phone number only if they are staff or the reporter themselves. */
    public static boolean canSeePhone(AuthUser viewer, Complaint c) {
        if (viewer == null) {
            return false;
        }
        if (viewer.isAdmin()) {
            return true;
        }
        return viewer.phone() != null && Objects.equals(viewer.phone(), c.getReporterPhone());
    }

    public static String maskPhone(String phone) {
        if (phone == null || phone.isBlank()) {
            return "";
        }
        if (phone.length() <= 4) {
            return "****";
        }
        return "*".repeat(phone.length() - 2) + phone.substring(phone.length() - 2);
    }

    public static List<String> imageUrls(Complaint c) {
        List<String> out = new ArrayList<>();
        if (c.getImageUrls() != null) {
            for (String u : c.getImageUrls()) {
                if (u != null && !u.isBlank()) {
                    out.add(u);
                }
            }
        }
        if (out.isEmpty() && c.getImageUrl() != null && !c.getImageUrl().isBlank()) {
            out.add(c.getImageUrl());
        }
        return out;
    }

    /** The department that owns this complaint: the stored one, else the one for its category. */
    public static long effectiveDepartmentId(Complaint c, Map<String, Department> deptByCategory) {
        if (c.getDepartmentId() != null) {
            return c.getDepartmentId();
        }
        Department d = deptByCategory == null ? null : deptByCategory.get(lower(c.getCategory()));
        if (d != null) {
            return d.getId();
        }
        return CategoryRules.findOrDefault(c.getCategory()).departmentId();
    }

    public static Map<String, Object> toMap(Complaint c, Map<String, List<String>> siblings,
                                            Map<String, Department> deptByCategory, boolean showPhone) {
        CategoryRule rule = CategoryRules.findOrDefault(c.getCategory());
        Department mapped = deptByCategory == null ? null : deptByCategory.get(lower(c.getCategory()));
        List<String> urls = imageUrls(c);
        String primary = c.getImageUrl() != null && !c.getImageUrl().isBlank() ? c.getImageUrl()
                : (urls.isEmpty() ? "" : urls.get(0));
        boolean hasAddress = c.getLocationAddress() != null && !c.getLocationAddress().isBlank();
        String address = hasAddress ? c.getLocationAddress() : join(c.getArea(), c.getLandmark());

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("tracking_id", c.getTrackingId());
        m.put("title", c.getTitle());
        m.put("description", c.getDescription());
        m.put("category", c.getCategory());
        m.put("priority", c.getPriority() == null ? "Medium" : c.getPriority());
        m.put("status", c.getStatus());
        m.put("landmark", c.getLandmark());
        m.put("area", c.getArea());
        m.put("image_url", primary);
        m.put("image_urls", urls);
        m.put("audio_url", c.getAudioUrl());
        m.put("lat", c.getLat() != null ? c.getLat() : Geo.DEFAULT_LAT);
        m.put("lng", c.getLng() != null ? c.getLng() : Geo.DEFAULT_LNG);
        m.put("location_address", address);
        m.put("ai_confidence", c.getAiConfidence());
        m.put("ai_tags", c.getAiTags() == null ? List.of() : c.getAiTags());
        m.put("ai_analysis", c.getAiAnalysis());
        m.put("department_id", c.getDepartmentId() != null ? c.getDepartmentId()
                : (mapped != null ? mapped.getId() : (Object) rule.departmentId()));
        m.put("department_name", c.getDepartmentName() != null && !c.getDepartmentName().isBlank() ? c.getDepartmentName()
                : (mapped != null ? mapped.getName() : rule.name()));
        m.put("assigned_staff", c.getAssignedStaff());
        m.put("rejection_reason", c.getRejectionReason());
        m.put("resolution_remarks", c.getResolutionRemarks());
        m.put("resolution_image_url", c.getResolutionImageUrl());
        m.put("resolution_lat", c.getResolutionLat());
        m.put("resolution_lng", c.getResolutionLng());
        m.put("resolution_ai_verification", c.getResolutionAiVerification());
        m.put("cluster_id", c.getClusterId());
        m.put("cluster_count", c.getClusterCount());
        m.put("is_cluster_lead", c.isClusterLead());
        m.put("priority_escalated", c.isPriorityEscalated());
        List<String> ids = c.getClusterId() != null && siblings != null ? siblings.get(c.getClusterId()) : null;
        m.put("cluster_ticket_ids", ids == null ? List.of() : ids);
        m.put("reporter_name", c.getReporterName());
        m.put("reporter_phone", showPhone ? c.getReporterPhone() : maskPhone(c.getReporterPhone()));
        m.put("created_at", c.getCreatedAt());
        m.put("updated_at", c.getUpdatedAt());
        return m;
    }

    public static Map<String, Object> toMap(ActivityLog l) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId());
        m.put("complaint_id", l.getComplaintId());
        m.put("tracking_id", l.getTrackingId());
        m.put("action", l.getAction());
        m.put("actor", l.getActor());
        m.put("notes", l.getNotes());
        m.put("created_at", l.getCreatedAt());
        return m;
    }

    public static Map<String, Object> toMap(Notification n) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", n.getId());
        m.put("user_phone", n.getUserPhone());
        m.put("role", n.getRole());
        m.put("complaint_id", n.getComplaintId());
        m.put("title", n.getTitle());
        m.put("message", n.getMessage());
        m.put("type", n.getType());
        m.put("is_read", n.isRead());
        m.put("created_at", n.getCreatedAt());
        return m;
    }

    private static String join(String a, String b) {
        StringBuilder sb = new StringBuilder();
        if (a != null && !a.isBlank()) {
            sb.append(a);
        }
        if (b != null && !b.isBlank()) {
            if (sb.length() > 0) {
                sb.append(", ");
            }
            sb.append(b);
        }
        return sb.toString();
    }

    private static String lower(String s) {
        return s == null ? "" : s.trim().toLowerCase(Locale.ROOT);
    }
}
