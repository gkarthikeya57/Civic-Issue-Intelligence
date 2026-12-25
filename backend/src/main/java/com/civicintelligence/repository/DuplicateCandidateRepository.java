package com.civicintelligence.repository;

import com.civicintelligence.entity.DuplicateCandidate;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DuplicateCandidateRepository extends JpaRepository<DuplicateCandidate, Long> {
    List<DuplicateCandidate> findBySourceComplaintIdOrderBySimilarityScoreDesc(Long sourceComplaintId);
    List<DuplicateCandidate> findByReviewStatusOrderBySimilarityScoreDesc(String reviewStatus);
    List<DuplicateCandidate> findAllByOrderByCreatedAtDesc();
}
