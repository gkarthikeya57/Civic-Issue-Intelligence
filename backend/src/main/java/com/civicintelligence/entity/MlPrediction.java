package com.civicintelligence.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "ml_predictions")
public class MlPrediction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "complaint_id", nullable = false)
    private Complaint complaint;

    @Column(name = "model_version", nullable = false, length = 40)
    private String modelVersion;

    @Column(name = "model_name", nullable = false, length = 80)
    private String modelName;

    @Column(name = "predicted_category", nullable = false, length = 60)
    private String predictedCategory;

    @Column(name = "predicted_subcategory", nullable = false, length = 80)
    private String predictedSubcategory;

    @Column(nullable = false)
    private Double confidence;

    @Column(name = "subcategory_confidence")
    private Double subcategoryConfidence;

    @Column(name = "confidence_tier", nullable = false, length = 40)
    private String confidenceTier;

    @Column(name = "review_recommended", nullable = false)
    private Boolean reviewRecommended = false;

    @Column(name = "needs_clarification", nullable = false)
    private Boolean needsClarification = false;

    @Column(name = "in_scope", nullable = false)
    private Boolean inScope = true;

    @Column(columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "top_alternatives_json", columnDefinition = "TEXT")
    private String topAlternativesJson;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public Long getId() { return id; }
    public Complaint getComplaint() { return complaint; }
    public void setComplaint(Complaint complaint) { this.complaint = complaint; }
    public String getModelVersion() { return modelVersion; }
    public void setModelVersion(String modelVersion) { this.modelVersion = modelVersion; }
    public String getModelName() { return modelName; }
    public void setModelName(String modelName) { this.modelName = modelName; }
    public String getPredictedCategory() { return predictedCategory; }
    public void setPredictedCategory(String predictedCategory) { this.predictedCategory = predictedCategory; }
    public String getPredictedSubcategory() { return predictedSubcategory; }
    public void setPredictedSubcategory(String predictedSubcategory) { this.predictedSubcategory = predictedSubcategory; }
    public Double getConfidence() { return confidence; }
    public void setConfidence(Double confidence) { this.confidence = confidence; }
    public Double getSubcategoryConfidence() { return subcategoryConfidence; }
    public void setSubcategoryConfidence(Double subcategoryConfidence) { this.subcategoryConfidence = subcategoryConfidence; }
    public String getConfidenceTier() { return confidenceTier; }
    public void setConfidenceTier(String confidenceTier) { this.confidenceTier = confidenceTier; }
    public Boolean getReviewRecommended() { return reviewRecommended; }
    public void setReviewRecommended(Boolean reviewRecommended) { this.reviewRecommended = reviewRecommended; }
    public Boolean getNeedsClarification() { return needsClarification; }
    public void setNeedsClarification(Boolean needsClarification) { this.needsClarification = needsClarification; }
    public Boolean getInScope() { return inScope; }
    public void setInScope(Boolean inScope) { this.inScope = inScope; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getTopAlternativesJson() { return topAlternativesJson; }
    public void setTopAlternativesJson(String topAlternativesJson) { this.topAlternativesJson = topAlternativesJson; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
