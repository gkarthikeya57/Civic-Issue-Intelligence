# Changelog

## [1.0.0] - 2026-12-24
- Initial complete release of Civic Issue Intelligence (`civic-issue-intelligence-final/`).
- Implemented synthetic Hyderabad dataset generator, 3-model incident-aware NLP pipeline, hybrid duplicate detector, Haversine DBSCAN hotspot analyzer, and FastAPI inference service.
- Implemented Java 17 Spring Boot backend with JWT, RBAC, audited complaint lifecycle, privacy-aware geo service, Flyway migrations, and `dev-h2` local profile.
- Implemented React + Tailwind + Recharts + Leaflet frontend with Citizen, Admin, and Intelligence Lab workspaces.
- Verified ML tests (`pytest`), backend integration tests (`mvn test`), frontend build (`vite build`), live 3-tier E2E API flow, and browser visual audit.
