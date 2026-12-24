package com.ecosaathi.repository;

import com.ecosaathi.domain.Citizen;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CitizenRepository extends JpaRepository<Citizen, Long> {

    Optional<Citizen> findByPhone(String phone);
}
