-- Civic Issue Intelligence - Initial Relational & Spatial Schema
-- Compatible with both PostgreSQL 16 and PostGIS-enabled PostgreSQL 16

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'postgis') THEN
        CREATE EXTENSION IF NOT EXISTS postgis;
    END IF;
END $$;

CREATE TABLE roles (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(40) NOT NULL UNIQUE
);

CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(30),
    password_hash VARCHAR(255) NOT NULL,
    role_id BIGINT NOT NULL REFERENCES roles(id),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    description TEXT
);

CREATE TABLE subcategories (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    code VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(140) NOT NULL,
    default_priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'
);

CREATE TABLE complaints (
    id BIGSERIAL PRIMARY KEY,
    tracking_code VARCHAR(32) NOT NULL UNIQUE,
    citizen_id BIGINT NOT NULL REFERENCES users(id),
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    category_code VARCHAR(60) NOT NULL,
    subcategory_code VARCHAR(80) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(40) NOT NULL DEFAULT 'OPEN',
    locality VARCHAR(100) NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    public_latitude DOUBLE PRECISION,
    public_longitude DOUBLE PRECISION,
    location_precision VARCHAR(30) NOT NULL DEFAULT 'OFFSET_PIN',
    is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
    resolution_note TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_complaints_status ON complaints(status);
CREATE INDEX idx_complaints_category ON complaints(category_code);
CREATE INDEX idx_complaints_locality ON complaints(locality);
CREATE INDEX idx_complaints_citizen ON complaints(citizen_id);
CREATE INDEX idx_complaints_coords ON complaints(latitude, longitude);

CREATE TABLE complaint_images (
    id BIGSERIAL PRIMARY KEY,
    complaint_id BIGINT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE ml_predictions (
    id BIGSERIAL PRIMARY KEY,
    complaint_id BIGINT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    model_version VARCHAR(40) NOT NULL,
    model_name VARCHAR(80) NOT NULL,
    predicted_category VARCHAR(60) NOT NULL,
    predicted_subcategory VARCHAR(80) NOT NULL,
    confidence DOUBLE PRECISION NOT NULL,
    subcategory_confidence DOUBLE PRECISION,
    confidence_tier VARCHAR(40) NOT NULL,
    review_recommended BOOLEAN NOT NULL DEFAULT FALSE,
    needs_clarification BOOLEAN NOT NULL DEFAULT FALSE,
    in_scope BOOLEAN NOT NULL DEFAULT TRUE,
    explanation TEXT,
    top_alternatives_json TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ml_predictions_complaint ON ml_predictions(complaint_id);

CREATE TABLE complaint_status_history (
    id BIGSERIAL PRIMARY KEY,
    complaint_id BIGINT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    actor_id BIGINT NOT NULL REFERENCES users(id),
    actor_role VARCHAR(40) NOT NULL,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_status_history_complaint ON complaint_status_history(complaint_id);

CREATE TABLE duplicate_candidates (
    id BIGSERIAL PRIMARY KEY,
    source_complaint_id BIGINT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    candidate_complaint_id BIGINT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    similarity_score DOUBLE PRECISION NOT NULL,
    text_similarity DOUBLE PRECISION NOT NULL,
    distance_meters DOUBLE PRECISION,
    matching_category BOOLEAN NOT NULL DEFAULT FALSE,
    explanation TEXT,
    review_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    reviewed_by BIGINT REFERENCES users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_duplicate_pair UNIQUE (source_complaint_id, candidate_complaint_id)
);

CREATE INDEX idx_dup_review_status ON duplicate_candidates(review_status);
