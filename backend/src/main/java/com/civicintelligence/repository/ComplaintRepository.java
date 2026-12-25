package com.civicintelligence.repository;

import com.civicintelligence.entity.Complaint;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import java.util.List;
import java.util.Optional;

public interface ComplaintRepository extends JpaRepository<Complaint, Long>, JpaSpecificationExecutor<Complaint> {
    Optional<Complaint> findByTrackingCode(String trackingCode);
    Page<Complaint> findByCitizenIdOrderByCreatedAtDesc(Long citizenId, Pageable pageable);
    List<Complaint> findByIdNotAndStatusNot(Long id, String status);
}
