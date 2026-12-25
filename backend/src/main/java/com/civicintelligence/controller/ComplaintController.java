package com.civicintelligence.controller;

import com.civicintelligence.dto.ComplaintDtos.*;
import com.civicintelligence.service.ComplaintService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class ComplaintController {
    private final ComplaintService complaintService;

    public ComplaintController(ComplaintService complaintService) {
        this.complaintService = complaintService;
    }

    @PostMapping("/complaints")
    @ResponseStatus(HttpStatus.CREATED)
    public ComplaintResponse create(Authentication auth, @Valid @RequestBody CreateComplaintRequest req) {
        return complaintService.createComplaint(auth.getName(), req);
    }

    @GetMapping("/complaints/my")
    public Page<ComplaintResponse> myComplaints(
        Authentication auth,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return complaintService.listCitizenComplaints(auth.getName(), PageRequest.of(page, size));
    }

    @GetMapping("/complaints/{id}")
    public ComplaintResponse getById(Authentication auth, @PathVariable Long id) {
        boolean isAdmin = auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return complaintService.getComplaintForUser(id, auth.getName(), isAdmin);
    }

    @PostMapping("/complaints/{id}/action")
    public ComplaintResponse citizenAction(
        Authentication auth,
        @PathVariable Long id,
        @RequestBody Map<String, String> body
    ) {
        return complaintService.citizenLifecycleAction(
            id, auth.getName(), body.getOrDefault("action", ""), body.get("reason")
        );
    }

    @PostMapping("/complaints/{id}/images")
    public Map<String, String> uploadImage(
        Authentication auth,
        @PathVariable Long id,
        @RequestParam("file") MultipartFile file
    ) {
        String fileName = complaintService.uploadImage(id, auth.getName(), file);
        return Map.of("fileName", fileName);
    }

    @GetMapping("/public/map")
    public List<PublicMapMarkerDto> publicMap(
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String priority,
        @RequestParam(required = false) String locality
    ) {
        return complaintService.getPublicMapMarkers(category, priority, locality);
    }

    @GetMapping("/public/track/{trackingCode}")
    public ComplaintResponse trackPublic(@PathVariable String trackingCode) {
        return complaintService.trackByCode(trackingCode);
    }
}
