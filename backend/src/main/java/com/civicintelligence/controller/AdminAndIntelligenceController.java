package com.civicintelligence.controller;

import com.civicintelligence.dto.ComplaintDtos.*;
import com.civicintelligence.exception.ApiException;
import com.civicintelligence.service.ComplaintService;
import com.civicintelligence.service.MlClientService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class AdminAndIntelligenceController {
    private final ComplaintService complaintService;
    private final MlClientService mlClientService;

    public AdminAndIntelligenceController(ComplaintService complaintService, MlClientService mlClientService) {
        this.complaintService = complaintService;
        this.mlClientService = mlClientService;
    }

    @GetMapping("/admin/complaints")
    public Page<ComplaintResponse> listAdmin(
        @RequestParam(required = false) String status,
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String priority,
        @RequestParam(required = false) String locality,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return complaintService.searchAdmin(
            status, category, priority, locality, q,
            PageRequest.of(page, size, org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt"))
        );
    }

    @PatchMapping("/admin/complaints/{id}/status")
    public ComplaintResponse updateStatus(
        Authentication auth,
        @PathVariable Long id,
        @Valid @RequestBody StatusUpdateRequest req
    ) {
        return complaintService.adminUpdateStatus(id, auth.getName(), req);
    }

    @PatchMapping("/admin/complaints/{id}/category")
    public ComplaintResponse overrideCategory(
        Authentication auth,
        @PathVariable Long id,
        @Valid @RequestBody CategoryOverrideRequest req
    ) {
        return complaintService.adminOverrideCategory(id, auth.getName(), req);
    }

    @GetMapping("/admin/duplicates")
    public List<DuplicateCandidateDto> listDuplicates(@RequestParam(required = false) String reviewStatus) {
        return complaintService.listDuplicateCandidates(reviewStatus);
    }

    @PostMapping("/admin/duplicates/{id}/review")
    public DuplicateCandidateDto reviewDuplicate(
        Authentication auth,
        @PathVariable Long id,
        @Valid @RequestBody DuplicateReviewRequest req
    ) {
        return complaintService.reviewDuplicate(id, auth.getName(), req.decision());
    }

    @PostMapping("/intelligence/predict")
    public Map<String, Object> previewPrediction(@RequestBody Map<String, String> body) {
        String text = body.getOrDefault("text", "").trim();
        if (text.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Text is required for prediction");
        }
        return mlClientService.predict(text)
            .orElseThrow(() -> new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "ML inference service is currently unavailable"));
    }

    @GetMapping("/intelligence/model")
    public Map<String, Object> modelAnalytics() {
        var info = mlClientService.proxyGet("/model/info")
            .orElseThrow(() -> new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "ML service unavailable"));
        var eval = mlClientService.proxyGet("/analytics/model")
            .orElseThrow(() -> new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "ML evaluation report unavailable"));
        return Map.of("info", info, "evaluation", eval);
    }

    @GetMapping("/intelligence/dataset")
    public Map<String, Object> datasetAnalytics() {
        return mlClientService.proxyGet("/analytics/dataset")
            .orElseThrow(() -> new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "ML dataset analytics unavailable"));
    }

    @GetMapping("/intelligence/analytics")
    public Map<String, Object> liveAnalytics() {
        return complaintService.getLiveAnalytics();
    }
}
