package com.ecosaathi.repository;

import com.ecosaathi.domain.Notification;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findTop20ByUserPhoneOrderByIdDesc(String userPhone);

    List<Notification> findTop20ByRoleOrderByIdDesc(String role);

    void deleteByComplaintId(Long complaintId);
}
