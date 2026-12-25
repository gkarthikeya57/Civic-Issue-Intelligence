# Dataset Card — Synthetic Hyderabad Civic Dataset (v1.0.0)

## Provenance & Disclosure
- **Source**: Synthetically generated (`ml/src/data_processing/build_dataset.py`) because no verified real-world citizen complaint dataset was present in the workspace.
- **Status**: `is_synthetic = True` on every record. Never represent as verified real-world citizen complaints or human-annotated ground truth.

## Authoritative Counts
- **Total Samples**: 345
- **Incident Groups (`incident_id`)**: 69 (5 linguistic variations per incident)
- **In-Scope Samples**: 335 | **Out-of-Scope / Unclear**: 10
- **Parent Categories**: 6 core civic categories + `OTHER_CIVIC_ISSUE` fallback
- **Subcategories**: 30 defined civic subcategories + 2 fallback subcategories

## Limitations
- Synthetic linguistic variations have cleaner phrasing and lower noise than real-world multilingual/code-mixed Hyderabad citizen complaints.
- Offline duplicate evaluation uses `incident_id` as a proxy ground truth.
