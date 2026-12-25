package com.civicintelligence.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class MlClientService {
    private static final Logger log = LoggerFactory.getLogger(MlClientService.class);
    private final RestClient restClient;

    public MlClientService(@Value("${app.ml.service-url}") String mlServiceUrl) {
        this.restClient = RestClient.builder()
            .baseUrl(mlServiceUrl)
            .build();
    }

    public Optional<Map<String, Object>> predict(String text) {
        try {
            Map<String, Object> body = restClient.post()
                .uri("/predict")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("text", text))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
            return Optional.ofNullable(body);
        } catch (Exception ex) {
            log.warn("ML /predict unavailable: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<Map<String, Object>> findDuplicates(
        String queryText,
        Double lat,
        Double lng,
        String category,
        List<Map<String, Object>> candidates
    ) {
        try {
            Map<String, Object> payload = new java.util.HashMap<>();
            payload.put("query_text", queryText);
            payload.put("query_lat", lat);
            payload.put("query_lng", lng);
            payload.put("query_category", category);
            payload.put("candidates", candidates);
            payload.put("max_distance_meters", 1500.0);
            payload.put("min_score_threshold", 0.28);
            payload.put("top_k", 5);

            Map<String, Object> body = restClient.post()
                .uri("/duplicates/candidates")
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
            return Optional.ofNullable(body);
        } catch (Exception ex) {
            log.warn("ML /duplicates/candidates unavailable: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<Map<String, Object>> computeHotspots(List<Map<String, Object>> records, boolean isSynthetic) {
        try {
            Map<String, Object> body = restClient.post()
                .uri("/geospatial/hotspots")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                    "records", records,
                    "eps_meters", 2500.0,
                    "min_samples", 3,
                    "is_synthetic", isSynthetic
                ))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
            return Optional.ofNullable(body);
        } catch (Exception ex) {
            log.warn("ML /geospatial/hotspots unavailable: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<Map<String, Object>> proxyGet(String path) {
        try {
            Map<String, Object> body = restClient.get()
                .uri(path)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
            return Optional.ofNullable(body);
        } catch (Exception ex) {
            log.warn("ML GET {} unavailable: {}", path, ex.getMessage());
            return Optional.empty();
        }
    }
}
