package com.civicintelligence.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "duplicate_candidates")
public class DuplicateCandidate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_complaint_id", nullable = false)
    private Complaint sourceComplaint;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_complaint_id", nullable = false)
    private Complaint candidateComplaint;

    @Column(name = "similarity_score", nullable = false)
    private Double similarityScore;

    @Column(name = "text_similarity", nullable = false)
    private Double textSimilarity;

    @Column(name = "distance_meters")
    private Double distanceMeters;

    @Column(name = "matching_category", nullable = false)
    private Boolean matchingCategory = false;

    @Column(columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "review_status", nullable = false, length = 30)
    private String reviewStatus = "PENDING";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private OffsetDateTime reviewedAt;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public Long getId() { return id; }
    public Complaint getSourceComplaint() { return sourceComplaint; }
    public void setSourceComplaint(Complaint sourceComplaint) { this.sourceComplaint = sourceComplaint; }
    public Complaint getCandidateComplaint() { return candidateComplaint; }
    public void setCandidateComplaint(Complaint candidateComplaint) { this.candidateComplaint = candidateComplaint; }
    public Double getSimilarityScore() { return similarityScore; }
    public void setSimilarityScore(Double similarityScore) { this.similarityScore = similarityScore; }
    public Double getTextSimilarity() { return textSimilarity; }
    public void setTextSimilarity(Double textSimilarity) { this.textSimilarity = textSimilarity; }
    public Double getDistanceMeters() { return distanceMeters; }
    public void setDistanceMeters(Double distanceMeters) { this.distanceMeters = distanceMeters; }
    public Boolean getMatchingCategory() { return matchingCategory; }
    public void setMatchingCategory(Boolean matchingCategory) { this.matchingCategory = matchingCategory; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getReviewStatus() { return reviewStatus; }
    public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    public User getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(User reviewedBy) { this.reviewedBy = reviewedBy; }
    public OffsetDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(OffsetDateTime reviewedAt) { this.reviewedAt = reviewedAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
