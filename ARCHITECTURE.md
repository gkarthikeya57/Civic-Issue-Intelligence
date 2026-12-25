# Architecture — Civic Issue Intelligence

## System Topology

```text
[React + Vite + Leaflet UI :5173]
        │  REST + JWT (/api/v1/*)
        ▼
[Java 17 Spring Boot API :8080]
   ├── Spring Security (JWT + RBAC: ROLE_CITIZEN, ROLE_ADMIN)
   ├── Flyway + PostgreSQL/PostGIS (or dev-h2 PostgreSQL mode)
   └── RestClient HTTP ───────────────────► [Python FastAPI ML Service :8001]
                                               ├── Trained .joblib classifiers
                                               ├── Hybrid Geo+TF-IDF Duplicate Engine
                                               └── Haversine DBSCAN Hotspot Analyzer
```

## Security & Privacy Boundaries
- **Role-Based Access Control**: `/api/v1/admin/**` strictly requires `ROLE_ADMIN`; `/api/v1/complaints/{id}` enforces citizen ownership or admin role.
- **Coordinate Privacy**: `PrivacyGeoService` computes `publicLatitude` / `publicLongitude` per `EXACT_PIN`, `OFFSET_PIN` (~200m offset), or `LOCALITY_ONLY` (centroid). Public map APIs (`/api/v1/public/map`) never expose citizen PII or unmasked residential coordinates.
- **Lifecycle Enforcement**: `OPEN -> IN_PROGRESS -> PENDING_USER_CONFIRMATION -> RESOLVED` (and `CANCELLED` with explicit rules). Resolved complaints cannot be silently reopened.
