-- Seed Roles and Official Hyderabad Civic Taxonomy

INSERT INTO roles (name) VALUES ('ROLE_CITIZEN'), ('ROLE_ADMIN')
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (code, name, description) VALUES
('ROADS_AND_FOOTPATHS', 'Roads & Footpaths', 'Carriageway defects, potholes, pedestrian footpaths, and road safety hazards.'),
('SANITATION_AND_WASTE', 'Sanitation & Waste', 'Solid waste collection, overflowing bins, illegal dumping, and sanitation hazards.'),
('WATER_SUPPLY', 'Water Supply', 'Potable water supply disruptions, pipeline leaks, pressure, and contamination.'),
('DRAINAGE_AND_SEWERAGE', 'Drainage & Sewerage', 'Stormwater drains, sewer overflows, open manholes, and choked culverts.'),
('STREETLIGHTS_AND_ELECTRICAL', 'Streetlights & Electrical', 'Public street lighting, exposed cables, damaged poles, and electrical hazards.'),
('PUBLIC_SPACES_AND_PARKS', 'Public Spaces & Parks', 'Parks, public benches, encroachments, overgrown vegetation, and vector control.'),
('OTHER_CIVIC_ISSUE', 'Other Civic Issue', 'Fallback category for general civic infrastructure or unclear/out-of-scope reports.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO subcategories (category_id, code, name, default_priority)
SELECT c.id, v.code, v.name, v.default_priority
FROM categories c
JOIN (VALUES
    ('ROADS_AND_FOOTPATHS', 'POTHOLE', 'Pothole', 'HIGH'),
    ('ROADS_AND_FOOTPATHS', 'DAMAGED_ROAD', 'Damaged Road', 'HIGH'),
    ('ROADS_AND_FOOTPATHS', 'DAMAGED_FOOTPATH', 'Damaged Footpath', 'MEDIUM'),
    ('ROADS_AND_FOOTPATHS', 'WATERLOGGED_ROAD', 'Waterlogged Road', 'HIGH'),
    ('ROADS_AND_FOOTPATHS', 'UNMARKED_SPEED_BREAKER', 'Unmarked Speed Breaker', 'MEDIUM'),

    ('SANITATION_AND_WASTE', 'MISSED_GARBAGE_COLLECTION', 'Missed Garbage Collection', 'MEDIUM'),
    ('SANITATION_AND_WASTE', 'OVERFLOWING_GARBAGE_BIN', 'Overflowing Garbage Bin', 'HIGH'),
    ('SANITATION_AND_WASTE', 'ILLEGAL_DUMPING', 'Illegal Dumping', 'MEDIUM'),
    ('SANITATION_AND_WASTE', 'DEAD_ANIMAL_REMOVAL', 'Dead Animal Removal', 'HIGH'),
    ('SANITATION_AND_WASTE', 'OPEN_BURNING_OF_WASTE', 'Open Burning of Waste', 'HIGH'),

    ('WATER_SUPPLY', 'WATER_SUPPLY_INTERRUPTION', 'Water Supply Interruption', 'HIGH'),
    ('WATER_SUPPLY', 'WATER_LEAKAGE', 'Water Leakage', 'HIGH'),
    ('WATER_SUPPLY', 'CONTAMINATED_WATER', 'Contaminated Water', 'CRITICAL'),
    ('WATER_SUPPLY', 'LOW_WATER_PRESSURE', 'Low Water Pressure', 'MEDIUM'),
    ('WATER_SUPPLY', 'DAMAGED_WATER_PIPELINE', 'Damaged Water Pipeline', 'HIGH'),

    ('DRAINAGE_AND_SEWERAGE', 'BLOCKED_DRAIN', 'Blocked Drain', 'HIGH'),
    ('DRAINAGE_AND_SEWERAGE', 'DRAINAGE_OVERFLOW', 'Drainage Overflow', 'CRITICAL'),
    ('DRAINAGE_AND_SEWERAGE', 'OPEN_MANHOLE', 'Open Manhole', 'CRITICAL'),
    ('DRAINAGE_AND_SEWERAGE', 'SEWER_LINE_LEAKAGE', 'Sewer Line Leakage', 'HIGH'),
    ('DRAINAGE_AND_SEWERAGE', 'STORMWATER_DRAIN_DAMAGE', 'Stormwater Drain Damage', 'MEDIUM'),

    ('STREETLIGHTS_AND_ELECTRICAL', 'NON_FUNCTIONAL_STREETLIGHT', 'Non-Functional Streetlight', 'MEDIUM'),
    ('STREETLIGHTS_AND_ELECTRICAL', 'FLICKERING_STREETLIGHT', 'Flickering Streetlight', 'LOW'),
    ('STREETLIGHTS_AND_ELECTRICAL', 'EXPOSED_ELECTRICAL_WIRES', 'Exposed Electrical Wires', 'CRITICAL'),
    ('STREETLIGHTS_AND_ELECTRICAL', 'DAMAGED_ELECTRIC_POLE', 'Damaged Electric Pole', 'CRITICAL'),
    ('STREETLIGHTS_AND_ELECTRICAL', 'DAYTIME_BURNING_STREETLIGHT', 'Daytime Burning Streetlight', 'LOW'),

    ('PUBLIC_SPACES_AND_PARKS', 'DAMAGED_PUBLIC_BENCH_OR_FIXTURE', 'Damaged Public Bench or Fixture', 'LOW'),
    ('PUBLIC_SPACES_AND_PARKS', 'OVERGROWN_VEGETATION', 'Overgrown Vegetation', 'LOW'),
    ('PUBLIC_SPACES_AND_PARKS', 'PARK_MAINTENANCE_ISSUE', 'Park Maintenance Issue', 'LOW'),
    ('PUBLIC_SPACES_AND_PARKS', 'ENCROACHMENT_ON_PUBLIC_SPACE', 'Encroachment on Public Space', 'MEDIUM'),
    ('PUBLIC_SPACES_AND_PARKS', 'MOSQUITO_BREEDING_IN_PUBLIC_AREA', 'Mosquito Breeding in Public Area', 'HIGH'),

    ('OTHER_CIVIC_ISSUE', 'GENERAL_CIVIC_INFRASTRUCTURE', 'General Civic Infrastructure', 'LOW'),
    ('OTHER_CIVIC_ISSUE', 'OUT_OF_SCOPE_OR_UNCLEAR', 'Out of Scope or Unclear', 'LOW')
) AS v(cat_code, code, name, default_priority) ON c.code = v.cat_code
ON CONFLICT (code) DO NOTHING;
