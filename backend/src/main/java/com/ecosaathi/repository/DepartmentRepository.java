package com.ecosaathi.repository;

import com.ecosaathi.domain.Department;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DepartmentRepository extends JpaRepository<Department, Long> {

    List<Department> findByActiveTrueOrderByIdAsc();

    Optional<Department> findFirstByCategoryKeyIgnoreCase(String categoryKey);

    Optional<Department> findFirstByNameContainingIgnoreCase(String name);

    Optional<Department> findFirstByEmailIgnoreCase(String email);

    boolean existsByNameIgnoreCase(String name);
}
