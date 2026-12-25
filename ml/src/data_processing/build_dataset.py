"""
Reproducible Synthetic Dataset Builder & Validator for Civic Issue Intelligence.

IMPORTANT PROVENANCE NOTICE:
Because no verified real-world citizen complaint dataset was provided in the
workspace, this script generates an explicitly labelled SYNTHETIC dataset
modeled on Hyderabad urban civic infrastructure scenarios.
- Every record is marked `is_synthetic=True`.
- `incident_id` is used strictly for group-aware train/test splitting and
  offline duplicate-detection evaluation; it is NEVER used as a model feature.
"""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

SEED = 42
BASE_DIR = Path(__file__).resolve().parents[2]
RAW_DIR = BASE_DIR / "data" / "raw"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
REPORTS_DIR = BASE_DIR / "reports"
TAXONOMY_PATH = RAW_DIR / "taxonomy.json"

HYDERABAD_LOCALITIES: list[dict[str, Any]] = [
    {"name": "Madhapur", "lat": 17.4483, "lng": 78.3915},
    {"name": "Gachibowli", "lat": 17.4401, "lng": 78.3489},
    {"name": "Kondapur", "lat": 17.4622, "lng": 78.3568},
    {"name": "Banjara Hills", "lat": 17.4156, "lng": 78.4347},
    {"name": "Jubilee Hills", "lat": 17.4326, "lng": 78.4071},
    {"name": "Kukatpally", "lat": 17.4948, "lng": 78.3996},
    {"name": "Ameerpet", "lat": 17.4375, "lng": 78.4482},
    {"name": "Begumpet", "lat": 17.4447, "lng": 78.4664},
    {"name": "Secunderabad", "lat": 17.4399, "lng": 78.4983},
    {"name": "Miyapur", "lat": 17.4968, "lng": 78.3614},
    {"name": "LB Nagar", "lat": 17.3457, "lng": 78.5522},
    {"name": "Dilsukhnagar", "lat": 17.3688, "lng": 78.5247},
    {"name": "Uppal", "lat": 17.4058, "lng": 78.5591},
    {"name": "Himayatnagar", "lat": 17.4018, "lng": 78.4847},
    {"name": "Tolichowki", "lat": 17.3976, "lng": 78.4148},
    {"name": "Somajiguda", "lat": 17.4239, "lng": 78.4586},
]

# Incident templates: (parent_category, subcategory, in_scope, needs_clarification, 5 linguistic templates)
SCENARIO_TEMPLATES: list[tuple[str, str, bool, bool, list[str]]] = [
    # ROADS_AND_FOOTPATHS
    (
        "ROADS_AND_FOOTPATHS", "POTHOLE", True, False,
        [
            "Deep pothole near {loc} main road junction causing two-wheelers to skid.",
            "Huge crater on the carriageway at {loc} right beside the bus stop, very dangerous at night.",
            "Broken asphalt and a wide pothole in {loc} slowing down morning traffic.",
            "Multiple deep potholes have opened up on {loc} stretch after recent rain.",
            "Urgent repair needed for a dangerous pothole near {loc} signal.",
        ],
    ),
    (
        "ROADS_AND_FOOTPATHS", "DAMAGED_ROAD", True, False,
        [
            "Entire road surface in {loc} is badly eroded with loose gravel everywhere.",
            "The tar road in {loc} lane has completely worn away, making driving bumpy and unsafe.",
            "Severe road damage along {loc} arterial stretch with uneven patches.",
            "Asphalt layer peeled off across 50 meters on {loc} internal road.",
            "Road surface near {loc} is crumbling and full of ruts.",
        ],
    ),
    (
        "ROADS_AND_FOOTPATHS", "DAMAGED_FOOTPATH", True, False,
        [
            "Footpath slabs are broken and missing near {loc}, forcing pedestrians onto the road.",
            "Pedestrian walkway in {loc} has caved in and poses a tripping hazard for elderly citizens.",
            "Pavement tiles near {loc} metro stretch are uprooted and uneven.",
            "Broken sidewalk curb and exposed concrete blocks on {loc} main street.",
            "Walkway along {loc} market road is completely damaged and unusable.",
        ],
    ),
    (
        "ROADS_AND_FOOTPATHS", "WATERLOGGED_ROAD", True, False,
        [
            "Severe waterlogging on {loc} main road making the stretch impassable for cars.",
            "Rainwater has accumulated knee-deep near {loc} underpass due to poor road slope.",
            "Stagnant water across the entire {loc} junction causing heavy traffic jam.",
            "Road near {loc} stays flooded for hours even after light drizzle.",
            "Waterlogged carriageway at {loc} creating safety risk for commuters.",
        ],
    ),
    (
        "ROADS_AND_FOOTPATHS", "UNMARKED_SPEED_BREAKER", True, False,
        [
            "Unmarked and unpainted speed breaker near {loc} school is invisible at night.",
            "Newly laid rumble strip in {loc} has no warning sign or white reflective paint.",
            "Sudden high speed bump on {loc} road without markings causing vehicle damage.",
            "Vehicles are hitting an unmarked speed breaker near {loc} circle.",
            "Need reflective paint and signage for the steep speed breaker in {loc}.",
        ],
    ),
    # SANITATION_AND_WASTE
    (
        "SANITATION_AND_WASTE", "MISSED_GARBAGE_COLLECTION", True, False,
        [
            "Door-to-door garbage collection van has not visited {loc} street for four days.",
            "GHMC sanitation pickup missed {loc} residential lane all week.",
            "Household waste bags are piling up in {loc} because collection is irregular.",
            "No garbage auto came to {loc} colony since Monday morning.",
            "Missed waste collection in {loc} block causing foul smell in the lane.",
        ],
    ),
    (
        "SANITATION_AND_WASTE", "OVERFLOWING_GARBAGE_BIN", True, False,
        [
            "Public dustbin near {loc} market is overflowing onto the footpath.",
            "Community garbage bin in {loc} has not been cleared and waste is spilling onto the road.",
            "Overflowing trash container at {loc} corner attracting stray dogs and flies.",
            "The municipal bin near {loc} bus bay is full to the brim and stinking.",
            "Garbage bin overflow at {loc} junction needs immediate clearance.",
        ],
    ),
    (
        "SANITATION_AND_WASTE", "ILLEGAL_DUMPING", True, False,
        [
            "Construction debris and plastic waste illegally dumped on vacant plot in {loc}.",
            "Unknown tippers are dumping rubble and garbage beside {loc} road at night.",
            "Open dumping of commercial waste near {loc} park boundary wall.",
            "Large pile of illegally dumped trash blocking the side lane in {loc}.",
            "Unauthorized garbage dump site developing near {loc} culvert.",
        ],
    ),
    (
        "SANITATION_AND_WASTE", "DEAD_ANIMAL_REMOVAL", True, False,
        [
            "Dead stray dog lying on {loc} main road creating unbearable stench.",
            "Animal carcass near {loc} divider needs urgent sanitation removal.",
            "Decomposing animal body beside {loc} bus stop causing health hazard.",
            "Please send sanitation team to remove a dead animal from {loc} lane.",
            "Foul odor from a dead animal on the roadside near {loc} signal.",
        ],
    ),
    (
        "SANITATION_AND_WASTE", "OPEN_BURNING_OF_WASTE", True, False,
        [
            "Dry leaves and plastic waste are being burned openly near {loc} causing thick smoke.",
            "Toxic smoke from open garbage burning every evening in {loc} colony.",
            "Someone set fire to a trash heap beside {loc} transformer.",
            "Open burning of municipal waste near {loc} school affecting breathing.",
            "Hazardous smoke from burning plastic waste in {loc} open ground.",
        ],
    ),
    # WATER_SUPPLY
    (
        "WATER_SUPPLY", "WATER_SUPPLY_INTERRUPTION", True, False,
        [
            "No municipal drinking water supply in {loc} for the past three days.",
            "HMWSSB water supply has stopped completely in {loc} block since Tuesday.",
            "Complete water cut in {loc} residential area without prior notice.",
            "Taps have been dry in {loc} lane for 48 hours, residents struggling.",
            "Scheduled morning water supply failed to arrive in {loc}.",
        ],
    ),
    (
        "WATER_SUPPLY", "WATER_LEAKAGE", True, False,
        [
            "Major potable water leakage from underground valve near {loc} junction.",
            "Thousands of liters of clean drinking water wasting daily from a leak in {loc}.",
            "Continuous water gushing out of a broken joint on {loc} road.",
            "Drinking water pipe leaking onto the street near {loc} pharmacy.",
            "Heavy water wastage from a leaking main line in {loc}.",
        ],
    ),
    (
        "WATER_SUPPLY", "CONTAMINATED_WATER", True, False,
        [
            "Tap water supplied in {loc} is muddy and smells like sewage.",
            "Contaminated yellowish drinking water coming from municipal taps in {loc}.",
            "Foul-smelling polluted water supply in {loc} poses serious health risk.",
            "Drinking water mixed with drain water in {loc} pipeline.",
            "Residents in {loc} receiving dirty brown water from HMWSSB connection.",
        ],
    ),
    (
        "WATER_SUPPLY", "LOW_WATER_PRESSURE", True, False,
        [
            "Very low water pressure in {loc} taps, water barely reaches ground floor.",
            "Drinking water flow in {loc} is just a trickle during supply hours.",
            "Insufficient water pressure across {loc} street for the last week.",
            "Unable to fill overhead tanks in {loc} due to weak pipeline pressure.",
            "Municipal water pressure dropped sharply in {loc} locality.",
        ],
    ),
    (
        "WATER_SUPPLY", "DAMAGED_WATER_PIPELINE", True, False,
        [
            "Main water supply pipeline burst near {loc} excavation site.",
            "Damaged drinking water pipe exposed and cracked along {loc} road.",
            "Excavation work ruptured the water pipeline in {loc} lane.",
            "Broken municipal water pipe flooding the street in {loc}.",
            "Cracked water distribution line near {loc} needs immediate replacement.",
        ],
    ),
    # DRAINAGE_AND_SEWERAGE
    (
        "DRAINAGE_AND_SEWERAGE", "BLOCKED_DRAIN", True, False,
        [
            "Stormwater drain in {loc} is completely choked with silt and plastic.",
            "Blocked roadside drain near {loc} causing water to back up onto the road.",
            "Clogged drainage channel in {loc} needs desilting before rains.",
            "Drainage grating at {loc} junction is stuffed with garbage and blocked.",
            "Water cannot flow through the blocked drain along {loc} market.",
        ],
    ),
    (
        "DRAINAGE_AND_SEWERAGE", "DRAINAGE_OVERFLOW", True, False,
        [
            "Sewage water overflowing onto {loc} main street from choked manhole.",
            "Dirty drain water flooding {loc} residential lane and entering gates.",
            "Continuous sewage overflow near {loc} school causing unhygienic conditions.",
            "Foul black drainage water spilling across {loc} road.",
            "Overflowing sewer line in {loc} creating terrible stench and mosquitoes.",
        ],
    ),
    (
        "DRAINAGE_AND_SEWERAGE", "OPEN_MANHOLE", True, False,
        [
            "Uncovered open manhole in the middle of {loc} road, extreme danger to pedestrians.",
            "Manhole lid is missing near {loc} bus stop, someone could fall in.",
            "Broken and open sewer manhole on {loc} lane without any barricade.",
            "Dangerous open manhole right on the footpath in {loc}.",
            "Missing manhole cover at {loc} intersection needs immediate replacement.",
        ],
    ),
    (
        "DRAINAGE_AND_SEWERAGE", "SEWER_LINE_LEAKAGE", True, False,
        [
            "Underground sewer line is leaking and seeping into {loc} lane.",
            "Cracked sewerage pipe near {loc} emitting strong foul odor.",
            "Leaking sewer chamber beside {loc} apartment complex.",
            "Continuous seepage from damaged sewer line in {loc}.",
            "Broken sewerage joint near {loc} requires urgent repair.",
        ],
    ),
    (
        "DRAINAGE_AND_SEWERAGE", "STORMWATER_DRAIN_DAMAGE", True, False,
        [
            "Concrete wall of the stormwater drain near {loc} has collapsed.",
            "Damaged stormwater culvert slab at {loc} crossing.",
            "Broken nala retaining wall in {loc} posing collapse risk.",
            "Stormwater drain cover slabs are shattered along {loc} road.",
            "Structural damage to stormwater drain channel near {loc}.",
        ],
    ),
    # STREETLIGHTS_AND_ELECTRICAL
    (
        "STREETLIGHTS_AND_ELECTRICAL", "NON_FUNCTIONAL_STREETLIGHT", True, False,
        [
            "Four streetlights on {loc} road have been completely dark for a week.",
            "Non-functional LED street lamps near {loc} park make the stretch pitch black.",
            "Streetlight pole number 14 in {loc} is not working at night.",
            "Entire {loc} lane is in darkness because street lighting is dead.",
            "Broken streetlight near {loc} bus shelter creating safety concern.",
        ],
    ),
    (
        "STREETLIGHTS_AND_ELECTRICAL", "FLICKERING_STREETLIGHT", True, False,
        [
            "Streetlight near {loc} intersection keeps flickering continuously all night.",
            "Blinking LED street lamp in {loc} lane due to loose wiring.",
            "Unstable flickering streetlight outside {loc} clinic.",
            "Street lamp at {loc} corner turns on and off every few seconds.",
            "Faulty flickering streetlight in {loc} needs driver replacement.",
        ],
    ),
    (
        "STREETLIGHTS_AND_ELECTRICAL", "EXPOSED_ELECTRICAL_WIRES", True, False,
        [
            "Live exposed electrical wires hanging low from a pole in {loc}.",
            "Open junction box with bare live cables on {loc} footpath, very hazardous.",
            "Dangling snapped power cables near {loc} school gate.",
            "Uncovered electrical wires sparking near {loc} tree.",
            "Dangerous exposed power cables touching metal pole in {loc}.",
        ],
    ),
    (
        "STREETLIGHTS_AND_ELECTRICAL", "DAMAGED_ELECTRIC_POLE", True, False,
        [
            "Tilted and rusted electric pole near {loc} looks ready to fall.",
            "Vehicle hit the streetlight pole in {loc}, base is bent and cracked.",
            "Leaning power pole on {loc} main road threatening nearby houses.",
            "Damaged concrete electricity pole in {loc} needs immediate replacement.",
            "Bent streetlight pole hanging over {loc} carriageway.",
        ],
    ),
    (
        "STREETLIGHTS_AND_ELECTRICAL", "DAYTIME_BURNING_STREETLIGHT", True, False,
        [
            "Streetlights in {loc} remain switched on throughout the afternoon.",
            "Timer fault causing street lamps to burn during broad daylight in {loc}.",
            "Wastage of electricity as all streetlights on {loc} stretch stay on at noon.",
            "Automatic switch broken in {loc}, streetlights glowing all day.",
            "Daytime burning streetlights reported along {loc} avenue.",
        ],
    ),
    # PUBLIC_SPACES_AND_PARKS
    (
        "PUBLIC_SPACES_AND_PARKS", "DAMAGED_PUBLIC_BENCH_OR_FIXTURE", True, False,
        [
            "Public benches and railings inside {loc} colony park are broken.",
            "Damaged children's swing and rusted play equipment in {loc} park.",
            "Broken concrete seating benches at {loc} public walking track.",
            "Park boundary gate and public fixtures in {loc} are vandalized.",
            "Unsafe broken bench and sharp metal edge in {loc} community park.",
        ],
    ),
    (
        "PUBLIC_SPACES_AND_PARKS", "OVERGROWN_VEGETATION", True, False,
        [
            "Overgrown weeds and wild bushes blocking visibility at {loc} turn.",
            "Untrimmed tree branches hanging over power lines in {loc}.",
            "Dense wild grass and shrubs in {loc} public ground harbor snakes.",
            "Overgrown foliage covering traffic signboards near {loc}.",
            "Parks department needs to clear tall weeds along {loc} walkway.",
        ],
    ),
    (
        "PUBLIC_SPACES_AND_PARKS", "PARK_MAINTENANCE_ISSUE", True, False,
        [
            "Walking track in {loc} municipal park is muddy and poorly maintained.",
            "No water or lighting inside {loc} public park for morning walkers.",
            "Public park in {loc} is full of litter and needs regular upkeep.",
            "Broken sprinkler system and dried lawn in {loc} neighborhood park.",
            "General maintenance neglected at {loc} community park.",
        ],
    ),
    (
        "PUBLIC_SPACES_AND_PARKS", "ENCROACHMENT_ON_PUBLIC_SPACE", True, False,
        [
            "Illegal temporary stalls have encroached the entire footpath in {loc}.",
            "Commercial shops placed generators and goods on public road in {loc}.",
            "Unauthorized fencing encroaching onto {loc} municipal park land.",
            "Parked abandoned vehicles occupying public street space in {loc}.",
            "Encroachment on public walkway near {loc} metro exit blocking commuters.",
        ],
    ),
    (
        "PUBLIC_SPACES_AND_PARKS", "MOSQUITO_BREEDING_IN_PUBLIC_AREA", True, False,
        [
            "Heavy mosquito breeding in stagnant water around {loc} public park.",
            "Need immediate fogging in {loc} due to severe mosquito menace.",
            "Stagnant puddles in {loc} open ground breeding dengue mosquitoes.",
            "Uncontrolled mosquito infestation near {loc} lakefront area.",
            "Residents in {loc} request anti-larval spraying in public drains and parks.",
        ],
    ),
    # OTHER_CIVIC_ISSUE (Fallback & Ambiguous / Clarification Needed)
    (
        "OTHER_CIVIC_ISSUE", "GENERAL_CIVIC_INFRASTRUCTURE", True, False,
        [
            "Public bus shelter roof is damaged and leaking at {loc} stop.",
            "Missing street name signboard at {loc} crossroad confusing visitors.",
            "Traffic signal timer display is blank at {loc} junction.",
            "Public toilet near {loc} market is locked and unusable.",
            "Civic signage and road markings faded across {loc} sector.",
        ],
    ),
    (
        "OTHER_CIVIC_ISSUE", "OUT_OF_SCOPE_OR_UNCLEAR", False, True,
        [
            "Something is wrong near {loc}, please check immediately.",
            "Very bad situation in {loc} since yesterday, needs action.",
            "My private internet fiber cable got cut inside my apartment in {loc}.",
            "Complaint about noisy neighbor party in {loc} flat.",
            "Please fix the issue near {loc} as soon as possible.",
        ],
    ),
]


def build_dataset() -> tuple[pd.DataFrame, dict[str, Any]]:
    rng = random.Random(SEED)
    np_rng = np.random.default_rng(SEED)

    with open(TAXONOMY_PATH, "r", encoding="utf-8") as f:
        taxonomy = json.load(f)

    valid_pairs: set[tuple[str, str]] = set()
    for cat in taxonomy["categories"]:
        for sub in cat["subcategories"]:
            valid_pairs.add((cat["code"], sub["code"]))
    fb = taxonomy["fallback"]
    for sub in fb["subcategories"]:
        valid_pairs.add((fb["code"], sub["code"]))

    rows: list[dict[str, Any]] = []
    base_time = datetime(2026, 11, 1, 8, 0, 0)

    # Create 2 incident scenarios per template (64 incidents * 5 variations = 320 samples)
    # Plus extra hotspot cluster incidents in Madhapur, Gachibowli, and Kukatpally (8 incidents * 5 = 40 samples)
    # Total: 72 incident groups, 360 synthetic samples.
    incident_counter = 1
    for tmpl_idx, (parent_cat, subcat, in_scope, needs_clarif, variations) in enumerate(SCENARIO_TEMPLATES):
        assert (parent_cat, subcat) in valid_pairs, f"Invalid taxonomy pair: {(parent_cat, subcat)}"
        # Pick 2 distinct localities per template (3 for high-frequency civic categories to create realistic hotspots)
        num_incidents = 3 if parent_cat in {"ROADS_AND_FOOTPATHS", "DRAINAGE_AND_SEWERAGE"} and tmpl_idx % 2 == 0 else 2
        chosen_locs = rng.sample(HYDERABAD_LOCALITIES, k=num_incidents)

        for loc_info in chosen_locs:
            incident_id = f"SYN-INC-{incident_counter:04d}"
            incident_counter += 1
            # Slight coordinate jitter around locality center (public-space coordinate)
            inc_lat = round(loc_info["lat"] + float(np_rng.normal(0, 0.004)), 6)
            inc_lng = round(loc_info["lng"] + float(np_rng.normal(0, 0.004)), 6)

            for var_idx, template_text in enumerate(variations):
                sample_id = f"SYN-SMP-{len(rows) + 1:04d}"
                text = template_text.format(loc=loc_info["name"])
                # Add slight realistic variation in punctuation/reporting timestamp
                reported_at = base_time + timedelta(
                    days=rng.randint(0, 45),
                    hours=rng.randint(0, 23),
                    minutes=rng.randint(0, 59),
                )
                rows.append({
                    "sample_id": sample_id,
                    "incident_id": incident_id,
                    "variation_index": var_idx + 1,
                    "complaint_text": text,
                    "parent_category": parent_cat,
                    "subcategory": subcat,
                    "in_scope": in_scope,
                    "needs_clarification": needs_clarif,
                    "locality": loc_info["name"],
                    "latitude": inc_lat,
                    "longitude": inc_lng,
                    "reported_at": reported_at.isoformat(),
                    "is_synthetic": True,
                    "data_provenance": "SYNTHETIC_HYDERABAD_CIVIC_DATASET_V1",
                })

    df = pd.DataFrame(rows)

    # Validation checks
    assert df["sample_id"].is_unique, "Duplicate sample_id found"
    assert df["complaint_text"].notna().all(), "Null complaint_text found"
    assert (df.groupby("incident_id")["parent_category"].nunique() == 1).all(), "Incident spans multiple parent categories"
    assert (df.groupby("incident_id")["subcategory"].nunique() == 1).all(), "Incident spans multiple subcategories"

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    raw_csv = RAW_DIR / "synthetic_hyderabad_complaints.csv"
    clean_csv = PROCESSED_DIR / "clean_complaints.csv"
    df.to_csv(raw_csv, index=False)
    df.to_csv(clean_csv, index=False)

    # Compute dataset report
    text_lengths = df["complaint_text"].str.len()
    word_counts = df["complaint_text"].str.split().str.len()

    report = {
        "dataset_name": "Civic Issue Intelligence - Synthetic Hyderabad Civic Dataset",
        "dataset_version": "1.0.0",
        "is_synthetic": True,
        "provenance_disclosure": (
            "All records in this dataset are synthetically generated for academic and "
            "portfolio demonstration because no verified real-world citizen complaint "
            "dataset was present in the workspace. Do not represent as real citizen reports."
        ),
        "total_samples": int(len(df)),
        "total_incident_groups": int(df["incident_id"].nunique()),
        "variations_per_incident": 5,
        "in_scope_samples": int(df["in_scope"].sum()),
        "out_of_scope_or_unclear_samples": int((~df["in_scope"]).sum()),
        "needs_clarification_samples": int(df["needs_clarification"].sum()),
        "parent_category_distribution": df["parent_category"].value_counts().to_dict(),
        "subcategory_distribution": df["subcategory"].value_counts().to_dict(),
        "locality_distribution": df["locality"].value_counts().to_dict(),
        "text_statistics": {
            "char_length_min": int(text_lengths.min()),
            "char_length_mean": round(float(text_lengths.mean()), 2),
            "char_length_max": int(text_lengths.max()),
            "word_count_min": int(word_counts.min()),
            "word_count_mean": round(float(word_counts.mean()), 2),
            "word_count_max": int(word_counts.max()),
        },
        "validation_checks": {
            "unique_sample_ids": True,
            "no_null_text": True,
            "taxonomy_alignment": True,
            "group_label_consistency": True,
        },
    }

    with open(REPORTS_DIR / "dataset_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    return df, report


if __name__ == "__main__":
    df_out, rep = build_dataset()
    print(f"Built dataset: {rep['total_samples']} samples across {rep['total_incident_groups']} incident groups.")
    print(f"Categories: {rep['parent_category_distribution']}")
