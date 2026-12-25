package com.civicintelligence.service;

import org.springframework.stereotype.Service;
import java.util.Map;
import java.util.Random;

@Service
public class PrivacyGeoService {
    private static final Map<String, double[]> LOCALITY_CENTROIDS = Map.ofEntries(
        Map.entry("Madhapur", new double[]{17.4483, 78.3915}),
        Map.entry("Gachibowli", new double[]{17.4401, 78.3489}),
        Map.entry("Kondapur", new double[]{17.4622, 78.3568}),
        Map.entry("Banjara Hills", new double[]{17.4156, 78.4347}),
        Map.entry("Jubilee Hills", new double[]{17.4326, 78.4071}),
        Map.entry("Kukatpally", new double[]{17.4948, 78.3996}),
        Map.entry("Ameerpet", new double[]{17.4375, 78.4482}),
        Map.entry("Begumpet", new double[]{17.4447, 78.4664}),
        Map.entry("Secunderabad", new double[]{17.4399, 78.4983}),
        Map.entry("Miyapur", new double[]{17.4968, 78.3614}),
        Map.entry("LB Nagar", new double[]{17.3457, 78.5522}),
        Map.entry("Dilsukhnagar", new double[]{17.3688, 78.5247}),
        Map.entry("Uppal", new double[]{17.4058, 78.5591}),
        Map.entry("Himayatnagar", new double[]{17.4018, 78.4847}),
        Map.entry("Tolichowki", new double[]{17.3976, 78.4148}),
        Map.entry("Somajiguda", new double[]{17.4239, 78.4586})
    );

    /**
     * Computes privacy-preserving public coordinates according to precision mode:
     * - EXACT_PIN: uses provided public-space pin
     * - OFFSET_PIN: applies deterministic ~150-250m random offset
     * - LOCALITY_ONLY: snaps to locality centroid
     */
    public double[] computePublicCoordinates(Double lat, Double lng, String locality, String precision) {
        double[] centroid = LOCALITY_CENTROIDS.getOrDefault(locality, new double[]{17.3850, 78.4867});
        if ("LOCALITY_ONLY".equalsIgnoreCase(precision) || lat == null || lng == null) {
            return centroid;
        }
        if ("EXACT_PIN".equalsIgnoreCase(precision)) {
            return new double[]{lat, lng};
        }
        // OFFSET_PIN (default): ~200m privacy jitter
        Random rng = new Random(Double.hashCode(lat) * 31L + Double.hashCode(lng));
        double angle = rng.nextDouble() * 2.0 * Math.PI;
        double offsetDeg = 0.0018; // ~200 meters
        return new double[]{
            Math.round((lat + offsetDeg * Math.cos(angle)) * 1_000_000.0) / 1_000_000.0,
            Math.round((lng + offsetDeg * Math.sin(angle)) * 1_000_000.0) / 1_000_000.0
        };
    }

    public double[] getLocalityCentroid(String locality) {
        return LOCALITY_CENTROIDS.getOrDefault(locality, new double[]{17.3850, 78.4867});
    }
}
