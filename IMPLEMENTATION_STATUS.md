# Implementation Status — Civic Issue Intelligence

| Component / Feature | Status | Verification Notes |
|---|---|---|
| Synthetic Dataset & Taxonomy (`ml/data/`) | **IMPLEMENTED AND TESTED** | 345 samples, 69 incident groups, 7 parent categories, 32 subcategories; `pytest` verified. |
| ML Classification Training & Evaluation | **IMPLEMENTED AND TESTED** | 3-model comparison with `GroupShuffleSplit` + `GroupKFold`; `.joblib` artifacts & JSON reports persisted. |
| Hybrid Duplicate Detection | **IMPLEMENTED AND TESTED** | Haversine + word/char TF-IDF cosine similarity; offline eval + `pytest` + live backend integration. |
| Geospatial DBSCAN Hotspot Analysis | **IMPLEMENTED AND TESTED** | Haversine DBSCAN with `min_samples` safeguard; `geospatial_report.json` + live `/geospatial/hotspots`. |
| FastAPI ML Service (`:8001`) | **IMPLEMENTED AND TESTED** | `/health`, `/model/info`, `/predict`, `/duplicates/candidates`, `/geospatial/hotspots`, `/analytics/*`. |
| Spring Boot Backend & Security (`:8080`) | **IMPLEMENTED AND TESTED** | Java 17, JWT, RBAC, full lifecycle, audit history, ML HTTP integration; `mvn test` + live E2E passed. |
| React + Vite + Leaflet Frontend (`:5173`) | **IMPLEMENTED AND TESTED** | `npm run build` passed; all 15+ routes & Intelligence Lab inspected in live browser. |
| PostgreSQL + PostGIS Flyway Migrations | **IMPLEMENTED, BLOCKED LOCALLY** | SQL migrations (`V1`, `V2`) & Docker Compose (`postgis/postgis:16-3.4`) ready; local host `postgres` password unknown and Docker not installed on host, so live runtime verified via `dev-h2` PostgreSQL compatibility mode. |
| Docker & Docker Compose | **IMPLEMENTED BUT NOT TESTED** | Dockerfiles & `docker-compose.yml` created; `docker` CLI not installed on this Windows host. |
