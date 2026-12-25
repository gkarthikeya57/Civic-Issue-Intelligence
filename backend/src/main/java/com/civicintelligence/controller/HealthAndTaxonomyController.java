package com.civicintelligence.controller;

import com.civicintelligence.repository.CategoryRepository;
import com.civicintelligence.repository.SubcategoryRepository;
import com.civicintelligence.service.MlClientService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthAndTaxonomyController {
    private final CategoryRepository categoryRepository;
    private final SubcategoryRepository subcategoryRepository;
    private final MlClientService mlClientService;

    public HealthAndTaxonomyController(
        CategoryRepository categoryRepository,
        SubcategoryRepository subcategoryRepository,
        MlClientService mlClientService
    ) {
        this.categoryRepository = categoryRepository;
        this.subcategoryRepository = subcategoryRepository;
        this.mlClientService = mlClientService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        var mlHealth = mlClientService.proxyGet("/health");
        return Map.of(
            "backend", "UP",
            "ml_service", mlHealth.orElse(Map.of("status", "UNAVAILABLE", "model_loaded", false))
        );
    }

    @GetMapping("/taxonomy")
    public List<Map<String, Object>> taxonomy() {
        return categoryRepository.findAll().stream().map(cat -> {
            var subs = subcategoryRepository.findByCategoryCode(cat.getCode()).stream()
                .map(s -> Map.<String, Object>of(
                    "code", s.getCode(),
                    "name", s.getName(),
                    "defaultPriority", s.getDefaultPriority()
                )).toList();
            return Map.<String, Object>of(
                "code", cat.getCode(),
                "name", cat.getName(),
                "description", cat.getDescription() != null ? cat.getDescription() : "",
                "subcategories", subs
            );
        }).toList();
    }
}
