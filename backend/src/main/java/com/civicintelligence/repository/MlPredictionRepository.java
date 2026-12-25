package com.civicintelligence.repository;

import com.civicintelligence.entity.MlPrediction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface MlPredictionRepository extends JpaRepository<MlPrediction, Long> {
    Optional<MlPrediction> findTopByComplaintIdOrderByCreatedAtDesc(Long complaintId);
}
