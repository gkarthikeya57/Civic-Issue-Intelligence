package com.civicintelligence.config;

import com.civicintelligence.entity.*;
import com.civicintelligence.repository.*;
import com.civicintelligence.service.PrivacyGeoService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.List;

@Component
@Profile("!test")
public class DemoDataInitializer implements CommandLineRunner {
    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final SubcategoryRepository subcategoryRepository;
    private final ComplaintRepository complaintRepository;
    private final MlPredictionRepository mlPredictionRepository;
    private final ComplaintStatusHistoryRepository historyRepository;
    private final DuplicateCandidateRepository duplicateRepository;
    private final PasswordEncoder passwordEncoder;
    private final PrivacyGeoService privacyGeoService;

    public DemoDataInitializer(
        RoleRepository roleRepository,
        UserRepository userRepository,
        CategoryRepository categoryRepository,
        SubcategoryRepository subcategoryRepository,
        ComplaintRepository complaintRepository,
        MlPredictionRepository mlPredictionRepository,
        ComplaintStatusHistoryRepository historyRepository,
        DuplicateCandidateRepository duplicateRepository,
        PasswordEncoder passwordEncoder,
        PrivacyGeoService privacyGeoService
    ) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.categoryRepository = categoryRepository;
        this.subcategoryRepository = subcategoryRepository;
        this.complaintRepository = complaintRepository;
        this.mlPredictionRepository = mlPredictionRepository;
        this.historyRepository = historyRepository;
        this.duplicateRepository = duplicateRepository;
        this.passwordEncoder = passwordEncoder;
        this.privacyGeoService = privacyGeoService;
    }

    @Override
    public void run(String... args) {
        Role citizenRole = roleRepository.findByName("ROLE_CITIZEN").orElseGet(() -> {
            Role r = new Role();
            r.setName("ROLE_CITIZEN");
            return roleRepository.save(r);
        });
        Role adminRole = roleRepository.findByName("ROLE_ADMIN").orElseGet(() -> {
            Role r = new Role();
            r.setName("ROLE_ADMIN");
            return roleRepository.save(r);
        });

        User citizen = userRepository.findByEmail("citizen@civic.local").orElseGet(() -> {
            User u = new User();
            u.setFullName("Aarav Sharma (Demo Citizen)");
            u.setEmail("citizen@civic.local");
            u.setPhone("+91-90000-11111");
            u.setPasswordHash(passwordEncoder.encode("Citizen@123"));
            u.setRole(citizenRole);
            return userRepository.save(u);
        });

        User admin = userRepository.findByEmail("admin@civic.local").orElseGet(() -> {
            User u = new User();
            u.setFullName("Meera Reddy (Demo Administrator)");
            u.setEmail("admin@civic.local");
            u.setPhone("+91-90000-22222");
            u.setPasswordHash(passwordEncoder.encode("Admin@123"));
            u.setRole(adminRole);
            return userRepository.save(u);
        });

        if (categoryRepository.count() == 0) {
            seedTaxonomy();
        }

        if (complaintRepository.count() > 0) {
            return;
        }

        List<SeedSpec> seeds = List.of(
            new SeedSpec("CII-2026-SYN001", "Deep pothole near Madhapur junction", "Deep pothole near Madhapur main road junction causing two-wheelers to skid during evening peak traffic.", "ROADS_AND_FOOTPATHS", "POTHOLE", "HIGH", "OPEN", "Madhapur", 17.4483, 78.3915, 0.91, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN002", "Crater on Madhapur bus stop road", "Huge crater on the carriageway at Madhapur right beside the bus stop, very dangerous at night.", "ROADS_AND_FOOTPATHS", "POTHOLE", "HIGH", "IN_PROGRESS", "Madhapur", 17.4486, 78.3919, 0.88, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN003", "Broken footpath slabs in Madhapur", "Footpath slabs are broken and missing near Madhapur metro stretch, forcing pedestrians onto the road.", "ROADS_AND_FOOTPATHS", "DAMAGED_FOOTPATH", "MEDIUM", "OPEN", "Madhapur", 17.4495, 78.3908, 0.84, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN004", "Sewage overflow near Gachibowli lane", "Sewage water overflowing onto Gachibowli main street from a choked manhole near the school.", "DRAINAGE_AND_SEWERAGE", "DRAINAGE_OVERFLOW", "CRITICAL", "PENDING_USER_CONFIRMATION", "Gachibowli", 17.4401, 78.3489, 0.93, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN005", "Open manhole at Gachibowli crossing", "Uncovered open manhole in the middle of Gachibowli road without any barricade, extreme danger.", "DRAINAGE_AND_SEWERAGE", "OPEN_MANHOLE", "CRITICAL", "IN_PROGRESS", "Gachibowli", 17.4412, 78.3497, 0.89, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN006", "Blocked stormwater drain in Gachibowli", "Stormwater drain in Gachibowli is completely choked with silt and plastic before monsoon.", "DRAINAGE_AND_SEWERAGE", "BLOCKED_DRAIN", "HIGH", "OPEN", "Gachibowli", 17.4394, 78.3478, 0.82, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN007", "Overflowing garbage bin at Kukatpally", "Public dustbin near Kukatpally market is overflowing onto the footpath attracting stray dogs.", "SANITATION_AND_WASTE", "OVERFLOWING_GARBAGE_BIN", "HIGH", "RESOLVED", "Kukatpally", 17.4948, 78.3996, 0.90, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN008", "Missed garbage pickup in Kukatpally", "Door-to-door garbage collection van has not visited Kukatpally residential lane for four days.", "SANITATION_AND_WASTE", "MISSED_GARBAGE_COLLECTION", "MEDIUM", "OPEN", "Kukatpally", 17.4955, 78.4005, 0.87, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN009", "Potable water leakage in Banjara Hills", "Major potable water leakage from underground valve near Banjara Hills Road No 12.", "WATER_SUPPLY", "WATER_LEAKAGE", "HIGH", "IN_PROGRESS", "Banjara Hills", 17.4156, 78.4347, 0.86, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN010", "Exposed live wires in Secunderabad", "Live exposed electrical wires hanging low from a pole near Secunderabad clock tower.", "STREETLIGHTS_AND_ELECTRICAL", "EXPOSED_ELECTRICAL_WIRES", "CRITICAL", "OPEN", "Secunderabad", 17.4399, 78.4983, 0.92, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN011", "Dark streetlights in Jubilee Hills", "Four streetlights on Jubilee Hills road have been completely dark for a week.", "STREETLIGHTS_AND_ELECTRICAL", "NON_FUNCTIONAL_STREETLIGHT", "MEDIUM", "PENDING_USER_CONFIRMATION", "Jubilee Hills", 17.4326, 78.4071, 0.85, "HIGH_CONFIDENCE", false),
            new SeedSpec("CII-2026-SYN012", "Unclear urgent issue near Ameerpet", "Something is very bad near Ameerpet since yesterday, please check immediately.", "OTHER_CIVIC_ISSUE", "OUT_OF_SCOPE_OR_UNCLEAR", "LOW", "OPEN", "Ameerpet", 17.4375, 78.4482, 0.34, "LOW_CONFIDENCE_FALLBACK", true)
        );

        List<Complaint> savedComplaints = new java.util.ArrayList<>();
        for (SeedSpec s : seeds) {
            double[] pub = privacyGeoService.computePublicCoordinates(s.lat, s.lng, s.locality, "OFFSET_PIN");
            Complaint c = new Complaint();
            c.setTrackingCode(s.code);
            c.setCitizen(citizen);
            c.setTitle(s.title);
            c.setDescription(s.desc);
            c.setCategoryCode(s.cat);
            c.setSubcategoryCode(s.subcat);
            c.setPriority(s.priority);
            c.setStatus(s.status);
            c.setLocality(s.locality);
            c.setLatitude(s.lat);
            c.setLongitude(s.lng);
            c.setPublicLatitude(pub[0]);
            c.setPublicLongitude(pub[1]);
            c.setLocationPrecision("OFFSET_PIN");
            c.setIsSynthetic(true);
            if ("PENDING_USER_CONFIRMATION".equals(s.status) || "RESOLVED".equals(s.status)) {
                c.setResolutionNote("Field engineering crew completed repair and uploaded verification note.");
            }
            Complaint saved = complaintRepository.save(c);
            savedComplaints.add(saved);

            MlPrediction pred = new MlPrediction();
            pred.setComplaint(saved);
            pred.setModelVersion("1.0.0");
            pred.setModelName("tfidf_word_char_linear_svm");
            pred.setPredictedCategory(s.cat);
            pred.setPredictedSubcategory(s.subcat);
            pred.setConfidence(s.conf);
            pred.setSubcategoryConfidence(Math.max(0.3, s.conf - 0.08));
            pred.setConfidenceTier(s.tier);
            pred.setReviewRecommended(s.review);
            pred.setNeedsClarification(s.review);
            pred.setInScope(!"OUT_OF_SCOPE_OR_UNCLEAR".equals(s.subcat));
            pred.setExplanation("Seeded synthetic demonstration prediction.");
            mlPredictionRepository.save(pred);

            ComplaintStatusHistory h1 = new ComplaintStatusHistory();
            h1.setComplaint(saved);
            h1.setPreviousStatus(null);
            h1.setNewStatus("OPEN");
            h1.setActor(citizen);
            h1.setActorRole("ROLE_CITIZEN");
            h1.setReason("Synthetic demonstration complaint submitted");
            historyRepository.save(h1);

            if (!"OPEN".equals(s.status)) {
                ComplaintStatusHistory h2 = new ComplaintStatusHistory();
                h2.setComplaint(saved);
                h2.setPreviousStatus("OPEN");
                h2.setNewStatus(s.status);
                h2.setActor(admin);
                h2.setActorRole("ROLE_ADMIN");
                h2.setReason("Demonstration workflow state");
                historyRepository.save(h2);
            }
        }

        // Seed 1 pending duplicate candidate pair (SYN001 <-> SYN002 in Madhapur)
        DuplicateCandidate dc = new DuplicateCandidate();
        dc.setSourceComplaint(savedComplaints.get(1));
        dc.setCandidateComplaint(savedComplaints.get(0));
        dc.setSimilarityScore(0.76);
        dc.setTextSimilarity(0.68);
        dc.setDistanceMeters(55.0);
        dc.setMatchingCategory(true);
        dc.setExplanation("Text similarity 0.68; 55m away; matching category (ROADS_AND_FOOTPATHS)");
        dc.setReviewStatus("PENDING");
        duplicateRepository.save(dc);
    }

    private void seedTaxonomy() {
        var cats = List.of(
            new String[]{"ROADS_AND_FOOTPATHS", "Roads & Footpaths", "Carriageway defects, potholes, pedestrian footpaths."},
            new String[]{"SANITATION_AND_WASTE", "Sanitation & Waste", "Solid waste collection, overflowing bins, illegal dumping."},
            new String[]{"WATER_SUPPLY", "Water Supply", "Potable water supply disruptions, pipeline leaks, contamination."},
            new String[]{"DRAINAGE_AND_SEWERAGE", "Drainage & Sewerage", "Stormwater drains, sewer overflows, open manholes."},
            new String[]{"STREETLIGHTS_AND_ELECTRICAL", "Streetlights & Electrical", "Public street lighting, exposed cables, damaged poles."},
            new String[]{"PUBLIC_SPACES_AND_PARKS", "Public Spaces & Parks", "Parks, public benches, encroachments, vector control."},
            new String[]{"OTHER_CIVIC_ISSUE", "Other Civic Issue", "Fallback category for general or unclear reports."}
        );
        var catMap = new java.util.HashMap<String, Category>();
        for (var arr : cats) {
            Category c = new Category();
            c.setCode(arr[0]);
            c.setName(arr[1]);
            c.setDescription(arr[2]);
            catMap.put(arr[0], categoryRepository.save(c));
        }
        var subs = List.of(
            new String[]{"ROADS_AND_FOOTPATHS", "POTHOLE", "Pothole", "HIGH"},
            new String[]{"ROADS_AND_FOOTPATHS", "DAMAGED_ROAD", "Damaged Road", "HIGH"},
            new String[]{"ROADS_AND_FOOTPATHS", "DAMAGED_FOOTPATH", "Damaged Footpath", "MEDIUM"},
            new String[]{"ROADS_AND_FOOTPATHS", "WATERLOGGED_ROAD", "Waterlogged Road", "HIGH"},
            new String[]{"ROADS_AND_FOOTPATHS", "UNMARKED_SPEED_BREAKER", "Unmarked Speed Breaker", "MEDIUM"},
            new String[]{"SANITATION_AND_WASTE", "MISSED_GARBAGE_COLLECTION", "Missed Garbage Collection", "MEDIUM"},
            new String[]{"SANITATION_AND_WASTE", "OVERFLOWING_GARBAGE_BIN", "Overflowing Garbage Bin", "HIGH"},
            new String[]{"SANITATION_AND_WASTE", "ILLEGAL_DUMPING", "Illegal Dumping", "MEDIUM"},
            new String[]{"SANITATION_AND_WASTE", "DEAD_ANIMAL_REMOVAL", "Dead Animal Removal", "HIGH"},
            new String[]{"SANITATION_AND_WASTE", "OPEN_BURNING_OF_WASTE", "Open Burning of Waste", "HIGH"},
            new String[]{"WATER_SUPPLY", "WATER_SUPPLY_INTERRUPTION", "Water Supply Interruption", "HIGH"},
            new String[]{"WATER_SUPPLY", "WATER_LEAKAGE", "Water Leakage", "HIGH"},
            new String[]{"WATER_SUPPLY", "CONTAMINATED_WATER", "Contaminated Water", "CRITICAL"},
            new String[]{"WATER_SUPPLY", "LOW_WATER_PRESSURE", "Low Water Pressure", "MEDIUM"},
            new String[]{"WATER_SUPPLY", "DAMAGED_WATER_PIPELINE", "Damaged Water Pipeline", "HIGH"},
            new String[]{"DRAINAGE_AND_SEWERAGE", "BLOCKED_DRAIN", "Blocked Drain", "HIGH"},
            new String[]{"DRAINAGE_AND_SEWERAGE", "DRAINAGE_OVERFLOW", "Drainage Overflow", "CRITICAL"},
            new String[]{"DRAINAGE_AND_SEWERAGE", "OPEN_MANHOLE", "Open Manhole", "CRITICAL"},
            new String[]{"DRAINAGE_AND_SEWERAGE", "SEWER_LINE_LEAKAGE", "Sewer Line Leakage", "HIGH"},
            new String[]{"DRAINAGE_AND_SEWERAGE", "STORMWATER_DRAIN_DAMAGE", "Stormwater Drain Damage", "MEDIUM"},
            new String[]{"STREETLIGHTS_AND_ELECTRICAL", "NON_FUNCTIONAL_STREETLIGHT", "Non-Functional Streetlight", "MEDIUM"},
            new String[]{"STREETLIGHTS_AND_ELECTRICAL", "FLICKERING_STREETLIGHT", "Flickering Streetlight", "LOW"},
            new String[]{"STREETLIGHTS_AND_ELECTRICAL", "EXPOSED_ELECTRICAL_WIRES", "Exposed Electrical Wires", "CRITICAL"},
            new String[]{"STREETLIGHTS_AND_ELECTRICAL", "DAMAGED_ELECTRIC_POLE", "Damaged Electric Pole", "CRITICAL"},
            new String[]{"STREETLIGHTS_AND_ELECTRICAL", "DAYTIME_BURNING_STREETLIGHT", "Daytime Burning Streetlight", "LOW"},
            new String[]{"PUBLIC_SPACES_AND_PARKS", "DAMAGED_PUBLIC_BENCH_OR_FIXTURE", "Damaged Public Bench or Fixture", "LOW"},
            new String[]{"PUBLIC_SPACES_AND_PARKS", "OVERGROWN_VEGETATION", "Overgrown Vegetation", "LOW"},
            new String[]{"PUBLIC_SPACES_AND_PARKS", "PARK_MAINTENANCE_ISSUE", "Park Maintenance Issue", "LOW"},
            new String[]{"PUBLIC_SPACES_AND_PARKS", "ENCROACHMENT_ON_PUBLIC_SPACE", "Encroachment on Public Space", "MEDIUM"},
            new String[]{"PUBLIC_SPACES_AND_PARKS", "MOSQUITO_BREEDING_IN_PUBLIC_AREA", "Mosquito Breeding in Public Area", "HIGH"},
            new String[]{"OTHER_CIVIC_ISSUE", "GENERAL_CIVIC_INFRASTRUCTURE", "General Civic Infrastructure", "LOW"},
            new String[]{"OTHER_CIVIC_ISSUE", "OUT_OF_SCOPE_OR_UNCLEAR", "Out of Scope or Unclear", "LOW"}
        );
        for (var s : subs) {
            Subcategory sub = new Subcategory();
            sub.setCategory(catMap.get(s[0]));
            sub.setCode(s[1]);
            sub.setName(s[2]);
            sub.setDefaultPriority(s[3]);
            subcategoryRepository.save(sub);
        }
    }

    private record SeedSpec(
        String code, String title, String desc, String cat, String subcat,
        String priority, String status, String locality, double lat, double lng,
        double conf, String tier, boolean review
    ) {}
}
