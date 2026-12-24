package com.ecosaathi.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

/**
 * An alert for a citizen (userPhone = their phone) or a department (role "dept_admin", userPhone = the department id).
 */
@Entity
@Table(name = "notifications", indexes = @Index(name = "idx_notification_user", columnList = "user_phone, role"))
@Getter
@Setter
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_phone", length = 30)
    private String userPhone;

    @Column(length = 20)
    private String role = "citizen";

    private Long complaintId;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(length = 30)
    private String type = "info";

    @Column(name = "is_read", nullable = false)
    private boolean isRead;

    @Column(nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
