package com.civicintelligence.service;

import com.civicintelligence.dto.ComplaintDtos.*;
import com.civicintelligence.entity.*;
import com.civicintelligence.exception.ApiException;
import com.civicintelligence.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class ComplaintService {
    private static final Set<String> VALID_PRECISIONS = Set.of("EXACT_PIN", "OFFSET_PIN", "LOCALITY_ONLY");
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private final ComplaintRepository complaintRepository;
    private final UserRepository userRepository;
    private final MlPredictionRepository mlPredictionRepository;
    private final ComplaintStatusHistoryRepository historyRepository;
    private final DuplicateCandidateRepository duplicateRepository;
    private final ComplaintImageRepository imageRepository;
    private final MlClientService mlClientService;
    private final PrivacyGeoService privacyGeoService;
    private final ObjectMapper objectMapper;
    private final Path uploadDir;

    public ComplaintService(
        ComplaintRepository complaintRepository,
        UserRepository userRepository,
        MlPredictionRepository mlPredictionRepository,
        ComplaintStatusHistoryRepository historyRepository,
        DuplicateCandidateRepository duplicateRepository,
        ComplaintImageRepository imageRepository,
        MlClientService mlClientService,
        PrivacyGeoService privacyGeoService,
        ObjectMapper objectMapper,
        @Value("${app.upload.dir}") String uploadDir
    ) {
        this.complaintRepository = complaintRepository;
        this.userRepository = userRepository;
        this.mlPredictionRepository = mlPredictionRepository;
        this.historyRepository = historyRepository;
        this.duplicateRepository = duplicateRepository;
        this.imageRepository = imageRepository;
        this.mlClientService = mlClientService;
        this.privacyGeoService = privacyGeoService;
        this.objectMapper = objectMapper;
        this.uploadDir = Paths.get(uploadDir);
    }

    @Transactional
    public ComplaintResponse createComplaint(String userEmail, CreateComplaintRequest req) {
        User citizen = userRepository.findByEmail(userEmail)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));

        String precision = req.locationPrecision() != null && VALID_PRECISIONS.contains(req.locationPrecision().toUpperCase())
            ? req.locationPrecision().toUpperCase()
            : "OFFSET_PIN";

        double[] publicCoords = privacyGeoService.computePublicCoordinates(
            req.latitude(), req.longitude(), req.locality(), precision
        );

        // Call real FastAPI ML inference service
        Optional<Map<String, Object>> mlOpt = mlClientService.predict(req.description());

        String cat = req.categoryCode();
        String subcat = req.subcategoryCode();
        String priority = req.priority();

        if (mlOpt.isPresent()) {
            Map<String, Object> ml = mlOpt.get();
            if (cat == null || cat.isBlank()) {
                cat = String.valueOf(ml.getOrDefault("parent_category", "OTHER_CIVIC_ISSUE"));
            }
            if (subcat == null || subcat.isBlank()) {
                subcat = String.valueOf(ml.getOrDefault("subcategory", "GENERAL_CIVIC_INFRASTRUCTURE"));
            }
            if (priority == null || priority.isBlank()) {
                priority = String.valueOf(ml.getOrDefault("suggested_priority", "MEDIUM"));
            }
        } else {
            if (cat == null || cat.isBlank()) cat = "OTHER_CIVIC_ISSUE";
            if (subcat == null || subcat.isBlank()) subcat = "GENERAL_CIVIC_INFRASTRUCTURE";
            if (priority == null || priority.isBlank()) priority = "MEDIUM";
        }

        Complaint c = new Complaint();
        c.setTrackingCode("CII-" + OffsetDateTime.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        c.setCitizen(citizen);
        c.setTitle(req.title().trim());
        c.setDescription(req.description().trim());
        c.setCategoryCode(cat);
        c.setSubcategoryCode(subcat);
        c.setPriority(priority);
        c.setStatus("OPEN");
        c.setLocality(req.locality().trim());
        c.setLatitude(req.latitude());
        c.setLongitude(req.longitude());
        c.setPublicLatitude(publicCoords[0]);
        c.setPublicLongitude(publicCoords[1]);
        c.setLocationPrecision(precision);
        c.setIsSynthetic(false);

        Complaint saved = complaintRepository.save(c);

        // Persist ML prediction if ML service responded
        if (mlOpt.isPresent()) {
            Map<String, Object> ml = mlOpt.get();
            MlPrediction pred = new MlPrediction();
            pred.setComplaint(saved);
            pred.setModelVersion(String.valueOf(ml.getOrDefault("model_version", "1.0.0")));
            pred.setModelName(String.valueOf(ml.getOrDefault("model_name", "unknown")));
            pred.setPredictedCategory(String.valueOf(ml.getOrDefault("parent_category", "OTHER_CIVIC_ISSUE")));
            pred.setPredictedSubcategory(String.valueOf(ml.getOrDefault("subcategory", "GENERAL_CIVIC_INFRASTRUCTURE")));
            pred.setConfidence(((Number) ml.getOrDefault("confidence", 0.0)).doubleValue());
            pred.setSubcategoryConfidence(((Number) ml.getOrDefault("subcategory_confidence", 0.0)).doubleValue());
            pred.setConfidenceTier(String.valueOf(ml.getOrDefault("confidence_tier", "LOW_CONFIDENCE_FALLBACK")));
            pred.setReviewRecommended(Boolean.TRUE.equals(ml.get("review_recommended")));
            pred.setNeedsClarification(Boolean.TRUE.equals(ml.get("needs_clarification")));
            pred.setInScope(Boolean.TRUE.equals(ml.get("in_scope")));
            pred.setExplanation(String.valueOf(ml.getOrDefault("explanation", "")));
            try {
                pred.setTopAlternativesJson(objectMapper.writeValueAsString(ml.get("top_alternatives")));
            } catch (Exception ignored) {}
            mlPredictionRepository.save(pred);
        }

        recordStatusHistory(saved, null, "OPEN", citizen, citizen.getRole().getName(), "Complaint submitted by citizen");

        // Run duplicate candidate retrieval against existing non-cancelled complaints
        runDuplicateDetectionForComplaint(saved);

        return toDetailResponse(saved);
    }

    private void runDuplicateDetectionForComplaint(Complaint source) {
        List<Complaint> others = complaintRepository.findByIdNotAndStatusNot(source.getId(), "CANCELLED");
        if (others.isEmpty()) return;

        List<Map<String, Object>> candidatePayload = others.stream().map(o -> {
            Map<String, Object> m = new HashMap<>();
            m.put("id", o.getId());
            m.put("text", o.getDescription());
            m.put("latitude", o.getPublicLatitude());
            m.put("longitude", o.getPublicLongitude());
            m.put("category", o.getCategoryCode());
            m.put("locality", o.getLocality());
            m.put("status", o.getStatus());
            return m;
        }).toList();

        Optional<Map<String, Object>> dupOpt = mlClientService.findDuplicates(
            source.getDescription(),
            source.getPublicLatitude(),
            source.getPublicLongitude(),
            source.getCategoryCode(),
            candidatePayload
        );

        if (dupOpt.isEmpty()) return;
        Object rawList = dupOpt.get().get("candidates");
        if (!(rawList instanceof List<?> list)) return;

        Map<Long, Complaint> byId = new HashMap<>();
        for (Complaint o : others) byId.put(o.getId(), o);

        for (Object item : list) {
            if (!(item instanceof Map<?, ?> m)) continue;
            Object cidObj = m.get("candidate_id");
            if (!(cidObj instanceof Number cidNum)) continue;
            Complaint target = byId.get(cidNum.longValue());
            if (target == null) continue;

            DuplicateCandidate dc = new DuplicateCandidate();
            dc.setSourceComplaint(source);
            dc.setCandidateComplaint(target);
            dc.setSimilarityScore(((Number) m.get("similarity_score")).doubleValue());
            dc.setTextSimilarity(((Number) m.get("text_similarity")).doubleValue());
            Object distObj = m.get("distance_meters");
            dc.setDistanceMeters(distObj instanceof Number dn ? dn.doubleValue() : null);
            dc.setMatchingCategory(Boolean.TRUE.equals(m.get("matching_category")));
            dc.setExplanation(String.valueOf(m.get("explanation")));
            dc.setReviewStatus("PENDING");
            duplicateRepository.save(dc);
        }
    }

    @Transactional(readOnly = true)
    public Page<ComplaintResponse> listCitizenComplaints(String email, Pageable pageable) {
        User citizen = userRepository.findByEmail(email)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));
        return complaintRepository.findByCitizenIdOrderByCreatedAtDesc(citizen.getId(), pageable)
            .map(this::toDetailResponse);
    }

    @Transactional(readOnly = true)
    public ComplaintResponse getComplaintForUser(Long id, String email, boolean isAdmin) {
        Complaint c = complaintRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found"));
        if (!isAdmin && !c.getCitizen().getEmail().equals(email)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this complaint");
        }
        return toDetailResponse(c);
    }

    @Transactional(readOnly = true)
    public ComplaintResponse trackByCode(String trackingCode) {
        Complaint c = complaintRepository.findByTrackingCode(trackingCode.trim().toUpperCase())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Tracking code not found"));
        // Privacy-safe tracking response: mask exact residential coordinates if OFFSET_PIN/LOCALITY_ONLY
        return new ComplaintResponse(
            c.getId(),
            c.getTrackingCode(),
            c.getTitle(),
            c.getDescription(),
            c.getCategoryCode(),
            c.getSubcategoryCode(),
            c.getPriority(),
            c.getStatus(),
            c.getLocality(),
            c.getPublicLatitude(),
            c.getPublicLongitude(),
            c.getPublicLatitude(),
            c.getPublicLongitude(),
            c.getLocationPrecision(),
            c.getIsSynthetic(),
            c.getResolutionNote(),
            c.getCreatedAt().toString(),
            c.getUpdatedAt().toString(),
            mlPredictionRepository.findTopByComplaintIdOrderByCreatedAtDesc(c.getId()).map(this::toMlDto).orElse(null),
            historyRepository.findByComplaintIdOrderByCreatedAtAsc(c.getId()).stream().map(this::toHistoryDto).toList(),
            List.of(),
            List.of()
        );
    }

    @Transactional
    public ComplaintResponse citizenLifecycleAction(Long id, String email, String action, String reason) {
        Complaint c = complaintRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found"));
        User citizen = userRepository.findByEmail(email)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));

        if (!c.getCitizen().getId().equals(citizen.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the owning citizen can perform this action");
        }

        String prev = c.getStatus();
        String next;
        String auditReason = reason;

        switch (action.toUpperCase()) {
            case "CANCEL" -> {
                if (!"OPEN".equals(prev)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Only OPEN complaints can be cancelled by the citizen");
                }
                next = "CANCELLED";
                if (auditReason == null || auditReason.isBlank()) auditReason = "Cancelled by citizen while OPEN";
            }
            case "CONFIRM_RESOLUTION" -> {
                if (!"PENDING_USER_CONFIRMATION".equals(prev)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Complaint is not awaiting citizen confirmation");
                }
                next = "RESOLVED";
                if (auditReason == null || auditReason.isBlank()) auditReason = "Resolution confirmed by citizen";
            }
            case "REJECT_RESOLUTION" -> {
                if (!"PENDING_USER_CONFIRMATION".equals(prev)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Complaint is not awaiting citizen confirmation");
                }
                next = "IN_PROGRESS";
                if (auditReason == null || auditReason.isBlank()) auditReason = "Resolution rejected by citizen; returned to IN_PROGRESS";
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported citizen action: " + action);
        }

        c.setStatus(next);
        c.setUpdatedAt(OffsetDateTime.now());
        complaintRepository.save(c);
        recordStatusHistory(c, prev, next, citizen, "ROLE_CITIZEN", auditReason);
        return toDetailResponse(c);
    }

    @Transactional
    public ComplaintResponse adminUpdateStatus(Long id, String adminEmail, StatusUpdateRequest req) {
        Complaint c = complaintRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found"));
        User admin = userRepository.findByEmail(adminEmail)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Admin not found"));

        String prev = c.getStatus();
        String next = req.status().toUpperCase();

        if ("RESOLVED".equals(prev)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Resolved complaints cannot be silently reopened");
        }
        if ("CANCELLED".equals(prev)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cancelled complaints cannot be transitioned");
        }
        if ("RESOLVED".equals(next)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Administrators must request citizen confirmation (PENDING_USER_CONFIRMATION) rather than marking RESOLVED directly");
        }

        boolean valid = ("OPEN".equals(prev) && ("IN_PROGRESS".equals(next) || "CANCELLED".equals(next)))
            || ("IN_PROGRESS".equals(prev) && ("PENDING_USER_CONFIRMATION".equals(next) || "CANCELLED".equals(next)))
            || ("PENDING_USER_CONFIRMATION".equals(prev) && "IN_PROGRESS".equals(next));

        if (!valid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid lifecycle transition from " + prev + " to " + next);
        }
        if ("CANCELLED".equals(next) && (req.reason() == null || req.reason().isBlank())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Admin cancellation requires an explicit documented reason");
        }

        c.setStatus(next);
        if (req.resolutionNote() != null && !req.resolutionNote().isBlank()) {
            c.setResolutionNote(req.resolutionNote().trim());
        }
        c.setUpdatedAt(OffsetDateTime.now());
        complaintRepository.save(c);
        recordStatusHistory(c, prev, next, admin, "ROLE_ADMIN", req.reason() != null ? req.reason() : "Updated by administrator");
        return toDetailResponse(c);
    }

    @Transactional
    public ComplaintResponse adminOverrideCategory(Long id, String adminEmail, CategoryOverrideRequest req) {
        Complaint c = complaintRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found"));
        User admin = userRepository.findByEmail(adminEmail)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Admin not found"));

        String prevCat = c.getCategoryCode() + "/" + c.getSubcategoryCode();
        c.setCategoryCode(req.categoryCode());
        c.setSubcategoryCode(req.subcategoryCode());
        if (req.priority() != null && !req.priority().isBlank()) {
            c.setPriority(req.priority());
        }
        c.setUpdatedAt(OffsetDateTime.now());
        complaintRepository.save(c);

        recordStatusHistory(
            c,
            c.getStatus(),
            c.getStatus(),
            admin,
            "ROLE_ADMIN",
            "Category updated from " + prevCat + " to " + req.categoryCode() + "/" + req.subcategoryCode()
                + (req.reason() != null ? " (" + req.reason() + ")" : "")
        );
        return toDetailResponse(c);
    }

    @Transactional(readOnly = true)
    public Page<ComplaintResponse> searchAdmin(String status, String category, String priority, String locality, String q, Pageable pageable) {
        org.springframework.data.jpa.domain.Specification<Complaint> spec = (root, query, cb) -> {
            List<jakarta.persistence.criteria.Predicate> preds = new ArrayList<>();
            if (blankToNull(status) != null) preds.add(cb.equal(root.get("status"), status.trim()));
            if (blankToNull(category) != null) preds.add(cb.equal(root.get("categoryCode"), category.trim()));
            if (blankToNull(priority) != null) preds.add(cb.equal(root.get("priority"), priority.trim()));
            if (blankToNull(locality) != null) {
                preds.add(cb.like(cb.lower(root.get("locality")), "%" + locality.trim().toLowerCase() + "%"));
            }
            if (blankToNull(q) != null) {
                String pattern = "%" + q.trim().toLowerCase() + "%";
                preds.add(cb.or(
                    cb.like(cb.lower(root.get("title")), pattern),
                    cb.like(cb.lower(root.get("description")), pattern),
                    cb.like(cb.lower(root.get("trackingCode")), pattern)
                ));
            }
            return cb.and(preds.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
        return complaintRepository.findAll(spec, pageable).map(this::toDetailResponse);
    }

    @Transactional(readOnly = true)
    public List<DuplicateCandidateDto> listDuplicateCandidates(String reviewStatus) {
        List<DuplicateCandidate> list = (reviewStatus != null && !reviewStatus.isBlank())
            ? duplicateRepository.findByReviewStatusOrderBySimilarityScoreDesc(reviewStatus.toUpperCase())
            : duplicateRepository.findAllByOrderByCreatedAtDesc();
        return list.stream().map(this::toDupDto).toList();
    }

    @Transactional
    public DuplicateCandidateDto reviewDuplicate(Long dupId, String adminEmail, String decision) {
        DuplicateCandidate dc = duplicateRepository.findById(dupId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Duplicate candidate not found"));
        User admin = userRepository.findByEmail(adminEmail)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Admin not found"));

        String norm = decision.toUpperCase();
        if (!Set.of("CONFIRMED_DUPLICATE", "REJECTED").contains(norm)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Decision must be CONFIRMED_DUPLICATE or REJECTED");
        }
        dc.setReviewStatus(norm);
        dc.setReviewedBy(admin);
        dc.setReviewedAt(OffsetDateTime.now());
        return toDupDto(duplicateRepository.save(dc));
    }

    @Transactional
    public String uploadImage(Long complaintId, String email, MultipartFile file) {
        Complaint c = complaintRepository.findById(complaintId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found"));
        if (!c.getCitizen().getEmail().equals(email)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the owning citizen can upload images");
        }
        if (file.isEmpty() || !ALLOWED_IMAGE_TYPES.contains(file.getContentType())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only JPEG, PNG, and WebP images are permitted");
        }
        try {
            Files.createDirectories(uploadDir);
            String safeName = UUID.randomUUID() + "_" + Objects.requireNonNullElse(file.getOriginalFilename(), "photo.jpg").replaceAll("[^a-zA-Z0-9._-]", "_");
            Path dest = uploadDir.resolve(safeName);
            Files.copy(file.getInputStream(), dest);

            ComplaintImage img = new ComplaintImage();
            img.setComplaint(c);
            img.setFileName(safeName);
            img.setContentType(file.getContentType());
            img.setFileSize(file.getSize());
            img.setStoragePath(dest.toString());
            imageRepository.save(img);
            return safeName;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to store uploaded image");
        }
    }

    @Transactional(readOnly = true)
    public List<PublicMapMarkerDto> getPublicMapMarkers(String category, String priority, String locality) {
        return complaintRepository.findAll().stream()
            .filter(c -> !"CANCELLED".equals(c.getStatus()))
            .filter(c -> category == null || category.isBlank() || category.equalsIgnoreCase(c.getCategoryCode()))
            .filter(c -> priority == null || priority.isBlank() || priority.equalsIgnoreCase(c.getPriority()))
            .filter(c -> locality == null || locality.isBlank() || c.getLocality().toLowerCase().contains(locality.toLowerCase()))
            .map(c -> new PublicMapMarkerDto(
                c.getId(),
                c.getTrackingCode(),
                c.getCategoryCode(),
                c.getSubcategoryCode(),
                c.getPriority(),
                c.getStatus(),
                c.getLocality(),
                c.getPublicLatitude(),
                c.getPublicLongitude(),
                c.getLocationPrecision(),
                c.getIsSynthetic(),
                c.getCreatedAt().toString()
            ))
            .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLiveAnalytics() {
        List<Complaint> all = complaintRepository.findAll();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        Map<String, Long> byCategory = new LinkedHashMap<>();
        Map<String, Long> byPriority = new LinkedHashMap<>();
        Map<String, Long> byLocality = new LinkedHashMap<>();

        for (Complaint c : all) {
            byStatus.merge(c.getStatus(), 1L, Long::sum);
            byCategory.merge(c.getCategoryCode(), 1L, Long::sum);
            byPriority.merge(c.getPriority(), 1L, Long::sum);
            byLocality.merge(c.getLocality(), 1L, Long::sum);
        }

        long pendingReviewCount = mlPredictionRepository.findAll().stream()
            .filter(p -> Boolean.TRUE.equals(p.getReviewRecommended()))
            .count();

        long pendingDuplicates = duplicateRepository.findByReviewStatusOrderBySimilarityScoreDesc("PENDING").size();

        List<Map<String, Object>> geoRecords = all.stream()
            .filter(c -> c.getPublicLatitude() != null && c.getPublicLongitude() != null)
            .map(c -> {
                Map<String, Object> m = new HashMap<>();
                m.put("id", c.getId());
                m.put("latitude", c.getPublicLatitude());
                m.put("longitude", c.getPublicLongitude());
                m.put("parent_category", c.getCategoryCode());
                m.put("locality", c.getLocality());
                return m;
            }).toList();

        boolean anySynthetic = all.stream().anyMatch(c -> Boolean.TRUE.equals(c.getIsSynthetic()));
        Map<String, Object> hotspots = mlClientService.computeHotspots(geoRecords, anySynthetic)
            .orElse(Map.of("sufficient_data", false, "clusters", List.of(), "locality_summaries", List.of()));

        return Map.of(
            "total_complaints", all.size(),
            "by_status", byStatus,
            "by_category", byCategory,
            "by_priority", byPriority,
            "by_locality", byLocality,
            "ml_review_recommended_count", pendingReviewCount,
            "pending_duplicate_reviews", pendingDuplicates,
            "hotspots", hotspots
        );
    }

    private void recordStatusHistory(Complaint c, String prev, String next, User actor, String role, String reason) {
        ComplaintStatusHistory h = new ComplaintStatusHistory();
        h.setComplaint(c);
        h.setPreviousStatus(prev);
        h.setNewStatus(next);
        h.setActor(actor);
        h.setActorRole(role);
        h.setReason(reason);
        historyRepository.save(h);
    }

    private ComplaintResponse toDetailResponse(Complaint c) {
        return new ComplaintResponse(
            c.getId(),
            c.getTrackingCode(),
            c.getTitle(),
            c.getDescription(),
            c.getCategoryCode(),
            c.getSubcategoryCode(),
            c.getPriority(),
            c.getStatus(),
            c.getLocality(),
            c.getLatitude(),
            c.getLongitude(),
            c.getPublicLatitude(),
            c.getPublicLongitude(),
            c.getLocationPrecision(),
            c.getIsSynthetic(),
            c.getResolutionNote(),
            c.getCreatedAt().toString(),
            c.getUpdatedAt().toString(),
            mlPredictionRepository.findTopByComplaintIdOrderByCreatedAtDesc(c.getId()).map(this::toMlDto).orElse(null),
            historyRepository.findByComplaintIdOrderByCreatedAtAsc(c.getId()).stream().map(this::toHistoryDto).toList(),
            duplicateRepository.findBySourceComplaintIdOrderBySimilarityScoreDesc(c.getId()).stream().map(this::toDupDto).toList(),
            imageRepository.findByComplaintId(c.getId()).stream().map(ComplaintImage::getFileName).toList()
        );
    }

    private MlPredictionDto toMlDto(MlPrediction p) {
        return new MlPredictionDto(
            p.getModelVersion(),
            p.getModelName(),
            p.getPredictedCategory(),
            p.getPredictedSubcategory(),
            p.getConfidence(),
            p.getSubcategoryConfidence(),
            p.getConfidenceTier(),
            p.getReviewRecommended(),
            p.getNeedsClarification(),
            p.getInScope(),
            p.getExplanation(),
            p.getTopAlternativesJson(),
            p.getCreatedAt().toString()
        );
    }

    private StatusHistoryDto toHistoryDto(ComplaintStatusHistory h) {
        return new StatusHistoryDto(
            h.getId(),
            h.getPreviousStatus(),
            h.getNewStatus(),
            h.getActor().getFullName(),
            h.getActorRole(),
            h.getReason(),
            h.getCreatedAt().toString()
        );
    }

    private DuplicateCandidateDto toDupDto(DuplicateCandidate d) {
        Complaint src = d.getSourceComplaint();
        Complaint tgt = d.getCandidateComplaint();
        return new DuplicateCandidateDto(
            d.getId(),
            src.getId(),
            src.getTrackingCode(),
            tgt.getId(),
            tgt.getTrackingCode(),
            tgt.getTitle(),
            tgt.getCategoryCode(),
            tgt.getLocality(),
            tgt.getStatus(),
            d.getSimilarityScore(),
            d.getTextSimilarity(),
            d.getDistanceMeters(),
            d.getMatchingCategory(),
            d.getExplanation(),
            d.getReviewStatus(),
            d.getReviewedAt() != null ? d.getReviewedAt().toString() : null
        );
    }

    private String blankToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }
}
