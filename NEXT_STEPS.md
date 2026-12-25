# Next Steps — Civic Issue Intelligence

1. **PostgreSQL + PostGIS Validation**: Run `docker compose up --build` on a host with Docker Desktop installed, or configure `POSTGRES_PASSWORD` in `.env` and run `mvn spring-boot:run` against local PostgreSQL 16 + PostGIS to verify Flyway migrations (`V1__init_schema.sql`, `V2__seed_taxonomy_and_demo_data.sql`).
2. **Real-World / Annotated Corpus Integration**: Replace `ml/data/raw/synthetic_hyderabad_complaints.csv` with verified, anonymized Hyderabad civic complaints while preserving `incident_id` group-aware splitting, then re-run `python -m src.classification.train_and_evaluate`.
3. **Subcategory Data Enrichment**: Expand sample count per subcategory (currently 5–10 samples each across 32 subcategories) to improve fine-grained subcategory Macro-F1.
4. **Multilingual / Code-Mixed Support**: Add Telugu/Hindi transliterated civic complaint tokens to the training corpus for production Hyderabad deployment.
