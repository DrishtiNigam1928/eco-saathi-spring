package com.ecosaathi.repository;

import com.ecosaathi.domain.ActivityLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {

    List<ActivityLog> findByComplaintIdOrderByIdAsc(Long complaintId);

    void deleteByComplaintId(Long complaintId);
}
