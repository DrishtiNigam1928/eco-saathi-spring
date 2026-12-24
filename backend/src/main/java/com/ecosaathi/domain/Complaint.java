package com.ecosaathi.domain;

import com.ecosaathi.config.StringListConverter;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

/** A citizen's civic complaint, with its AI result, routing, clustering and resolution proof. */
@Entity
@Table(name = "complaints")
@Getter
@Setter
public class Complaint {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String trackingId;

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 50)
    private String category;

    @Column(length = 20)
    private String priority = "Medium";

    @Column(nullable = false, length = 20)
    private String status = "pending";

    @Column(length = 255)
    private String landmark;

    @Column(length = 255)
    private String area;

    @Column(length = 500)
    private String imageUrl;

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> imageUrls = new ArrayList<>();

    @Column(length = 500)
    private String audioUrl;

    private Double lat;
    private Double lng;

    @Column(length = 500)
    private String locationAddress;

    private Double aiConfidence;

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> aiTags = new ArrayList<>();

    @Column(columnDefinition = "TEXT")
    private String aiAnalysis;

    private Long departmentId;

    @Column(length = 150)
    private String departmentName;

    @Column(length = 150)
    private String reporterName;

    @Column(length = 30)
    private String reporterPhone;

    @Column(length = 150)
    private String assignedStaff;

    @Column(columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(columnDefinition = "TEXT")
    private String resolutionRemarks;

    @Column(length = 500)
    private String resolutionImageUrl;

    private Double resolutionLat;
    private Double resolutionLng;

    @Column(columnDefinition = "TEXT")
    private String resolutionAiVerification;

    @Column(length = 80)
    private String clusterId;

    @Column(nullable = false)
    private int clusterCount = 1;

    @Column(nullable = false)
    private boolean clusterLead;

    @Column(nullable = false)
    private boolean priorityEscalated;

    @Column(nullable = false)
    private Instant createdAt;

    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}
