package com.civicintelligence.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public class ComplaintDtos {
    public record CreateComplaintRequest(
        @NotBlank @Size(min = 4, max = 180) String title,
        @NotBlank @Size(min = 10, max = 4000) String description,
        String categoryCode,
        String subcategoryCode,
        String priority,
        @NotBlank String locality,
        Double latitude,
        Double longitude,
        String locationPrecision
    ) {}

    public record MlPredictionDto(
        String modelVersion,
        String modelName,
        String predictedCategory,
        String predictedSubcategory,
        Double confidence,
        Double subcategoryConfidence,
        String confidenceTier,
        Boolean reviewRecommended,
        Boolean needsClarification,
        Boolean inScope,
        String explanation,
        String topAlternativesJson,
        String createdAt
    ) {}

    public record StatusHistoryDto(
        Long id,
        String previousStatus,
        String newStatus,
        String actorName,
        String actorRole,
        String reason,
        String createdAt
    ) {}

    public record DuplicateCandidateDto(
        Long id,
        Long sourceComplaintId,
        String sourceTrackingCode,
        Long candidateComplaintId,
        String candidateTrackingCode,
        String candidateTitle,
        String candidateCategory,
        String candidateLocality,
        String candidateStatus,
        Double similarityScore,
        Double textSimilarity,
        Double distanceMeters,
        Boolean matchingCategory,
        String explanation,
        String reviewStatus,
        String reviewedAt
    ) {}

    public record ComplaintResponse(
        Long id,
        String trackingCode,
        String title,
        String description,
        String categoryCode,
        String subcategoryCode,
        String priority,
        String status,
        String locality,
        Double latitude,
        Double longitude,
        Double publicLatitude,
        Double publicLongitude,
        String locationPrecision,
        Boolean isSynthetic,
        String resolutionNote,
        String createdAt,
        String updatedAt,
        MlPredictionDto mlPrediction,
        List<StatusHistoryDto> statusHistory,
        List<DuplicateCandidateDto> duplicateCandidates,
        List<String> imageFileNames
    ) {}

    public record PublicMapMarkerDto(
        Long id,
        String trackingCode,
        String categoryCode,
        String subcategoryCode,
        String priority,
        String status,
        String locality,
        Double latitude,
        Double longitude,
        String locationPrecision,
        Boolean isSynthetic,
        String createdAt
    ) {}

    public record StatusUpdateRequest(
        @NotBlank String status,
        @Size(max = 1000) String reason,
        @Size(max = 2000) String resolutionNote
    ) {}

    public record CategoryOverrideRequest(
        @NotBlank String categoryCode,
        @NotBlank String subcategoryCode,
        String priority,
        @Size(max = 500) String reason
    ) {}

    public record DuplicateReviewRequest(
        @NotBlank String decision // CONFIRMED_DUPLICATE or REJECTED
    ) {}
}
