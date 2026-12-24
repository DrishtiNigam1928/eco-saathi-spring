package com.ecosaathi.repository;

import com.ecosaathi.domain.Complaint;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ComplaintRepository extends JpaRepository<Complaint, Long> {

    Optional<Complaint> findByTrackingId(String trackingId);

    boolean existsByTrackingId(String trackingId);

    List<Complaint> findAllByOrderByIdAsc();

    List<Complaint> findByClusterIdIsNotNullOrderByIdAsc();

    /** Null parameters mean "do not filter on this". */
    @Query("select c from Complaint c where (:status is null or c.status = :status) "
            + "and (:priority is null or c.priority = :priority) "
            + "and (:category is null or c.category = :category) "
            + "and (:phone is null or c.reporterPhone = :phone) "
            + "order by c.id desc")
    List<Complaint> search(@Param("status") String status, @Param("priority") String priority,
                           @Param("category") String category, @Param("phone") String phone);
}
