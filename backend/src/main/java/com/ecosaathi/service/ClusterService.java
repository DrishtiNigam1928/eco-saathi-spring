package com.ecosaathi.service;

import com.ecosaathi.domain.ActivityLog;
import com.ecosaathi.domain.Complaint;
import com.ecosaathi.logic.ClusterEngine;
import com.ecosaathi.repository.ActivityLogRepository;
import com.ecosaathi.repository.ComplaintRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Applies the clustering rules to the database (the rules themselves live in {@link ClusterEngine}). */
@Service
public class ClusterService {

    private final ComplaintRepository complaints;
    private final ActivityLogRepository logs;
    private final NotificationService notifications;

    public ClusterService(ComplaintRepository complaints, ActivityLogRepository logs, NotificationService notifications) {
        this.complaints = complaints;
        this.logs = logs;
        this.notifications = notifications;
    }

    /**
     * Re-groups all open complaints. When {@code newIssueId} joined a cluster, an audit line and a department alert
     * are written. Runs inside the caller's transaction.
     */
    @Transactional
    public void sync(Long newIssueId) {
        List<Complaint> all = complaints.findAllByOrderByIdAsc();
        Map<Long, Complaint> byId = new HashMap<>();
        List<ClusterEngine.Node> nodes = new java.util.ArrayList<>();
        for (Complaint c : all) {
            byId.put(c.getId(), c);
            nodes.add(new ClusterEngine.Node(c.getId(), c.getTrackingId(), c.getCategory(), c.getLat(), c.getLng(),
                    c.getArea(), c.getStatus(), c.getPriority(), c.isPriorityEscalated(), c.getClusterId(),
                    c.getClusterCount(), c.isClusterLead()));
        }
        for (ClusterEngine.Update u : ClusterEngine.compute(nodes)) {
            Complaint c = byId.get(u.id());
            c.setClusterId(u.clusterId());
            c.setClusterCount(u.clusterCount());
            c.setClusterLead(u.clusterLead());
            if (u.forceHigh()) {
                c.setPriority("High");
                c.setPriorityEscalated(u.priorityEscalated());
            }
        }
        complaints.saveAll(all);

        if (newIssueId == null) {
            return;
        }
        Complaint added = byId.get(newIssueId);
        if (added == null || added.getClusterId() == null) {
            return;
        }
        String clusterId = added.getClusterId();
        String leadTracking = clusterId.startsWith("CLU-") ? clusterId.substring(4) : clusterId;

        ActivityLog log = new ActivityLog();
        log.setComplaintId(added.getId());
        log.setTrackingId(added.getTrackingId());
        log.setAction("Clustered & Prioritized");
        log.setActor("Eco-Saathi Geo-Cluster Engine");
        log.setNotes("Grouped into " + clusterId + " (" + added.getClusterCount() + " reports for the same issue within "
                + (int) ClusterEngine.RADIUS_METERS + "m). Ticket " + leadTracking + " prioritized to HIGH.");
        logs.save(log);

        if (added.getDepartmentId() != null) {
            notifications.create(String.valueOf(added.getDepartmentId()), "dept_admin", added.getId(),
                    "Cluster Hotspot Alert (" + added.getClusterCount() + " Reports)",
                    "Multiple reports received at the same location (" + clusterId + "). Lead ticket " + leadTracking
                            + " escalated to HIGH priority.",
                    "urgent");
        }
    }
}
