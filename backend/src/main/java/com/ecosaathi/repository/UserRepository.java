package com.ecosaathi.repository;

import com.ecosaathi.domain.Role;
import com.ecosaathi.domain.UserAccount;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<UserAccount, Long> {

    Optional<UserAccount> findFirstByEmailIgnoreCaseAndRole(String email, Role role);

    Optional<UserAccount> findFirstByPhoneAndRole(String phone, Role role);

    Optional<UserAccount> findFirstByDepartmentIdAndRole(Long departmentId, Role role);

    boolean existsByEmailIgnoreCaseAndRole(String email, Role role);

    boolean existsByRole(Role role);

    List<UserAccount> findByRoleInOrderByIdAsc(Collection<Role> roles);
}
