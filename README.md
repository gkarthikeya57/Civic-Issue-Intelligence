# Civic Issue Intelligence

**An ML-first civic intelligence platform for Hyderabad, India, focused on complaint classification, duplicate-candidate detection, and geospatial recurrence analysis.**

The core contribution is the Python-based ML pipeline and its evaluation. React and Spring Boot provide the citizen and administrator workflows used to demonstrate those capabilities.

[![Java](https://img.shields.io/badge/Java-17-orange?logo=openjdk)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-brightgreen?logo=springboot)](https://spring.io/projects/spring-boot)
[![Python](https://img.shields.io/badge/Python-3.11%2B-blue?logo=python)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-%3E%3D0.115.0-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?logo=react)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20PostGIS%203.4-336791?logo=postgresql)](https://postgis.net/)

> **Academic & Synthetic Data Notice:** This is a student/portfolio project with **no government or municipal affiliation**. All pre-seeded complaints, coordinates, and ML training records are **synthetically generated** (`is_synthetic = true`) and must not be treated as verified real-world citizen reports.

![Civic Issue Intelligence — ML Evaluation Lab](docs/images/ml-evaluation.png)

## Table of Contents

1. [The Problem & What This Application Does](#1-the-problem--what-this-application-does)
2. [Features](#2-features)
3. [Screenshots](#3-screenshots)
4. [Architecture & Complaint Lifecycle](#4-architecture--complaint-lifecycle)
5. [Tech Stack](#5-tech-stack)
6. [Machine Learning Pipeline](#6-machine-learning-pipeline)
7. [Duplicate Detection & Hotspot Analysis](#7-duplicate-detection--hotspot-analysis)
8. [Run It on Your Computer](#8-run-it-on-your-computer)
9. [Database Options & Docker](#9-database-options--docker)
10. [API Overview](#10-api-overview)
11. [Project Structure, Limitations & Author](#11-project-structure-limitations--author)

---

## 1. The Problem & What This Application Does

Urban civic bodies receive hundreds of unstructured text complaints daily—spanning potholes, overflowing bins, water leaks, open manholes, and streetlight outages. Manual triage is slow, duplicate reports of the same street-level issue flood queues, and recurring geographic hotspots are hard to spot early.

**Civic Issue Intelligence** demonstrates how applied NLP, spatial clustering, and audited workflow engineering can assist civic triage:
- **Predicts** parent category, subcategory, priority, and confidence tier from free-text descriptions.
- **Flags** uncertain or out-of-scope complaints for human administrator review rather than forcing low-confidence labels.
- **Retrieves** nearby, textually similar duplicate candidates for human confirmation (never auto-merging).
- **Detects** recurring spatial clusters using Haversine DBSCAN while respecting citizen location privacy modes.

---

## 2. Features

### Citizen Features
- **Account & Profile Management**: JWT-authenticated registration, login, and profile updates.
- **Interactive Complaint Submission**: Select Hyderabad localities or click on a Leaflet/OpenStreetMap map to drop a pin, choose a privacy precision mode (`EXACT_PIN`, `OFFSET_PIN`, or `LOCALITY_ONLY`), and attach optional JPEG/PNG/WebP images.
- **Live ML Classification Preview**: Click **Classify with ML** before submitting to inspect the predicted category, subcategory, confidence score, and review recommendation.
- **Tracking & Lifecycle Actions**: Public tracking by code (`CII-YYYY-XXXXXX`), full status audit timeline, cancellation of `OPEN` complaints, and resolution confirmation or rejection when an administrator marks work complete.

### Administrator Features
- **Command Center**: Live KPIs, category distribution chart, and top locality breakdown.
- **Complaint Triage & Search**: Filterable, paginated complaint queue with ML confidence badges, status transitions, and category/subcategory overrides.
- **Duplicate Candidate Review**: Side-by-side review of hybrid geo + TF-IDF duplicate suggestions with explicit **Confirm Duplicate** or **Reject Match** decisions.
- **Intelligence Lab**: Interactive Geospatial & Hotspot Map, Model Evaluation Lab (model comparison, confusion matrix, per-class metrics), and Dataset Transparency dashboard.

---

## 3. Screenshots

| Login Workspace | Citizen Report Form & Map |
|---|---|
| ![Login Page](docs/images/login.png) | ![Report Form with Map](docs/images/report-form.png) |
| *Demo-assisted sign-in screen for Citizen and Admin roles.* | *Interactive Leaflet pin-picker with live ML classification.* |

| Complaint Detail & Audit History | Admin Command Center |
|---|---|
| ![Complaint Detail](docs/images/complaint-detail.png) | ![Admin Dashboard](docs/images/admin-dashboard.png) |
| *ML classification record, masked pin, and full status audit trail.* | *Live complaint counts, category bar chart, and top localities.* |

| Geospatial & Hotspot Map | Duplicate Review Workspace |
|---|---|
| ![Hotspot Map](docs/images/hotspot-map.png) | ![Duplicate Review](docs/images/duplicate-review.png) |
| *Privacy-safe markers with DBSCAN spatial cluster overlays.* | *Ranked duplicate candidates with similarity & distance explanations.* |

---

## 4. Architecture & Complaint Lifecycle

### System Architecture

```mermaid
flowchart LR
    UI["React + Vite + Leaflet UI<br/>(Port 5173 / Docker 3000)"]
    API["Spring Boot REST API<br/>Java 17 · JWT · JPA<br/>(Port 8080)"]
    ML["FastAPI ML Service<br/>NumPy/SciPy · Joblib<br/>(Port 8001)"]
    DB[("PostgreSQL 16 + PostGIS<br/>or H2 dev-h2 profile")]

    UI -- "REST + JWT (/api/v1/*)" --> API
    API -- "JDBC / Flyway" --> DB
    API -- "HTTP RestClient<br/>/predict, /duplicates, /geospatial" --> ML
```

### Complaint Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> OPEN: Citizen submits complaint
    OPEN --> IN_PROGRESS: Admin starts work
    OPEN --> CANCELLED: Citizen cancels own OPEN complaint
    OPEN --> CANCELLED: Admin cancels with documented reason
    IN_PROGRESS --> PENDING_USER_CONFIRMATION: Admin requests resolution confirmation
    IN_PROGRESS --> CANCELLED: Admin cancels with documented reason
    PENDING_USER_CONFIRMATION --> RESOLVED: Citizen confirms resolution
    PENDING_USER_CONFIRMATION --> IN_PROGRESS: Citizen rejects resolution
    RESOLVED --> [*]
    CANCELLED --> [*]
```

*Every transition records the actor, role, timestamp, and reason in `complaint_status_history`. Resolved complaints cannot be silently reopened.*

---

## 5. Tech Stack

| Layer | Technology | Version (from codebase) |
|---|---|---|
| **Frontend** | React, React Router DOM, Vite | `18.3.1`, `6.28.0`, `5.4.10` |
| **Styling & Charts** | Tailwind CSS, Lucide React, Recharts | `4.0.0-alpha.30`, `0.454.0`, `2.13.3` |
| **Maps** | Leaflet + OpenStreetMap tiles | `1.9.4` |
| **HTTP Client** | Axios | `1.7.7` |
| **Backend** | Java, Spring Boot, JJWT, SpringDoc OpenAPI | `17`, `3.3.5`, `0.12.6`, `2.6.0` |
| **Database** | PostgreSQL + PostGIS (Docker), Flyway, H2 (`dev-h2`) | `16` + `3.4`, Spring-managed |
| **ML Service** | Python, FastAPI, Uvicorn, Pydantic | `3.11+`, `>=0.115.0`, `>=0.30.0`, `>=2.7.0` |
| **ML & Data** | pandas, NumPy, SciPy, Joblib, pytest; portable in-repo TF-IDF and classifier implementations | `>=2.2.0`, `>=1.26.0`, `>=1.13.0`, `>=1.4.0`, `>=8.0.0` |

---

## 6. Machine Learning Pipeline

### Dataset & Leakage Prevention
- **Dataset Size**: **345 synthetic samples** across **69 incident scenarios** (`5` linguistic variations per scenario), covering **6 core Hyderabad civic categories** plus `OTHER_CIVIC_ISSUE` (`32` subcategories total).
- **Group-Aware Splitting**: `GroupShuffleSplit` (75% train = 260 samples / 52 groups; 25% test = 85 samples / 17 groups) and 5-fold `GroupKFold` grouped strictly on `incident_id` (`group_overlap = 0`).
- **Feature Isolation**: Only `complaint_text` is passed to the classifiers—`incident_id`, `sample_id`, coordinates, and locality names are excluded.
- **Portability Note**: In `ml/src/classification/ml_primitives.py`, TF-IDF, L-BFGS-B Logistic Regression, L2-hinge Linear SVM with temperature scaling, and Multinomial NB are implemented cleanly on NumPy/SciPy so training and inference run identically on Windows hosts where Windows Smart App Control blocks certain unsigned `scikit-learn` `.pyd` DLLs.

### Fresh Evaluation Results (`train_and_evaluate.py`)

| Model | Test Accuracy | Test Macro-F1 | Test Weighted-F1 | 5-Fold CV Macro-F1 (Mean ± Std) |
|---|---:|---:|---:|---:|
| `tfidf_word_char_linear_svm` *(Selected)* | **0.8824** | **0.8758** | **0.8813** | **0.8507 ± 0.0831** |
| `tfidf_word_logreg` | 0.8471 | 0.8483 | 0.8409 | 0.8253 ± 0.0960 |
| `tfidf_word_multinomial_nb` | 0.8000 | 0.7938 | 0.7972 | 0.7048 ± 0.0813 |

- **Subcategory Classifier** (`tfidf_word_char_logreg`): Test Accuracy = `0.7647`, Test Macro-F1 = `0.3367` (limited by 5–10 samples per fine-grained subcategory).
- **Confidence & Abstention Policy**: `>= 0.65` (`HIGH_CONFIDENCE`), `0.40–0.65` (`MEDIUM_CONFIDENCE_REVIEW`), `< 0.40` or `< 4` words (`LOW_CONFIDENCE_FALLBACK` → `OTHER_CIVIC_ISSUE` for admin review).
- **Limitations**: Synthetic phrasing has lower noise and code-mixing than real citizen complaints; confidence scores are temperature-scaled margins rather than universally calibrated real-world probabilities.

---

## 7. Duplicate Detection & Hotspot Analysis

### Duplicate Detection (`ml/src/duplicate_detection/detector.py`)
1. **Geographic Filter**: Retains non-cancelled candidates within `1000m` (offline eval) or `1500m` (live backend) using Haversine distance when coordinates exist.
2. **Text Similarity**: Computes `0.55 * word_tfidf_cosine + 0.45 * char_wb_tfidf_cosine`.
3. **Combined Score**: `0.72 * text_sim + 0.18 * geo_proximity + 0.10 * same_category`. Candidates above `0.28` are saved as `PENDING` for administrator review.
- **Offline Proxy Evaluation** (using `incident_id` as ground-truth proxy across 345 queries): **Precision `0.9899`**, **Recall `0.9993`**, **F1 `0.9946`**, **Precision@5 `0.9919`**, **Recall@5 `0.9993`**, **Retrieval Coverage `1.0`**.

### Hotspot Detection (`ml/src/geospatial/hotspot_analyzer.py`)
- Uses **Haversine DBSCAN** (`eps = 2500m`, `min_samples = 3`) on privacy-respecting coordinates.
- Emits clusters only when `coordinate_records >= min_samples` to avoid meaningless single-point hotspots.
- **Baseline Synthetic Report**: **9 clusters** detected across **69** unique synthetic incident locations.

---

## 8. Run It on Your Computer

### Prerequisites
- **Java**: JDK 17+ (`backend/pom.xml` targets Java 17)
- **Maven**: Apache Maven 3.9+
- **Python**: Python 3.11+
- **Node.js**: Node.js 20+ and `npm`
- **PostgreSQL 16** (optional if using the zero-config `dev-h2` profile)

### 1. Clone & Configure Environment

**Windows PowerShell:**
```powershell
git clone https://github.com/gkarthikeya57/Civic-Issue-Intelligence.git
cd Civic-Issue-Intelligence
Copy-Item .env.example .env
```

**macOS / Linux:**
```bash
git clone https://github.com/gkarthikeya57/Civic-Issue-Intelligence.git
cd Civic-Issue-Intelligence
cp .env.example .env
```

Update `.env` with your own local values (do not commit `.env`):
```dotenv
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=civic_intelligence
POSTGRES_USER=<your-db-user>
POSTGRES_PASSWORD=<your-db-password>
JWT_SECRET=<generate-a-32+-char-random-secret>
ML_SERVICE_URL=http://localhost:8001
```

### 2. Build Dataset, Train ML Models & Start ML Service (Port `8001`)

**Windows PowerShell:**
```powershell
cd ml
python -m pip install -r requirements.txt
python -m src.data_processing.build_dataset
python -m src.classification.train_and_evaluate
python -m src.duplicate_detection.detector
python -m src.geospatial.hotspot_analyzer
python -m uvicorn src.api.main:app --host 127.0.0.1 --port 8001
```

**macOS / Linux:**
```bash
cd ml
python3 -m pip install -r requirements.txt
python3 -m src.data_processing.build_dataset
python3 -m src.classification.train_and_evaluate
python3 -m src.duplicate_detection.detector
python3 -m src.geospatial.hotspot_analyzer
python3 -m uvicorn src.api.main:app --host 127.0.0.1 --port 8001
```

### 3. Start Spring Boot Backend (Port `8080`)

**Windows PowerShell (zero-config H2 mode):**
```powershell
cd backend
mvn spring-boot:run "-Dspring-boot.run.profiles=dev-h2"
```

**macOS / Linux (zero-config H2 mode):**
```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev-h2
```

*(For PostgreSQL mode, create database `civic_intelligence`, export `POSTGRES_PASSWORD`, and run `mvn spring-boot:run` without `dev-h2`.)*

### 4. Start React Frontend (Port `5173`)

**Windows PowerShell:**
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

**macOS / Linux:**
```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## 9. Database Options & Docker

| Option | Status on This Host | Notes |
|---|---|---|
| **`dev-h2` Profile** (`jdbc:h2:mem:civicdev;MODE=PostgreSQL`) | **Verified & Working** | Flyway disabled; Hibernate creates schema and `DemoDataInitializer` seeds taxonomy + 12 synthetic complaints. Data resets on restart. |
| **PostgreSQL 16 + Flyway** (`V1__init_schema.sql`, `V2__seed_taxonomy_and_demo_data.sql`) | **Untested at Runtime** | Local PostgreSQL authentication failed with placeholder credentials. `V1` conditionally enables `postgis` if installed; Hibernate `validate` + Flyway configured in `application.yml`. |
| **Docker Compose** (`docker-compose.yml`) | **Untested** | `docker` CLI is not installed on this Windows host. Defines `postgis/postgis:16-3.4`, `ml-service` (`8001`), `backend` (`8080`), and `frontend` (`3000:80`). |

---

## 10. API Overview

- **Backend Swagger UI (Verified `HTTP 200`)**: `http://localhost:8080/swagger-ui/index.html` (OpenAPI JSON at `/api-docs`)
- **FastAPI ML Docs (Verified `HTTP 200`)**: `http://127.0.0.1:8001/docs`

| Area | Key Endpoints |
|---|---|
| **Auth & Profile** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET/PUT /api/v1/profile` |
| **Citizen Complaints** | `POST /api/v1/complaints`, `GET /api/v1/complaints/my`, `GET /api/v1/complaints/{id}`, `POST /api/v1/complaints/{id}/action`, `POST /api/v1/complaints/{id}/images` |
| **Public & Tracking** | `GET /api/v1/public/map`, `GET /api/v1/public/track/{trackingCode}`, `GET /api/v1/taxonomy`, `GET /api/v1/health` |
| **Admin (`ROLE_ADMIN`)** | `GET /api/v1/admin/complaints`, `PATCH /api/v1/admin/complaints/{id}/status`, `PATCH /api/v1/admin/complaints/{id}/category`, `GET /api/v1/admin/duplicates`, `POST /api/v1/admin/duplicates/{id}/review` |
| **Intelligence Lab** | `POST /api/v1/intelligence/predict`, `GET /api/v1/intelligence/model`, `GET /api/v1/intelligence/dataset`, `GET /api/v1/intelligence/analytics` |

---

## 11. Project Structure, Limitations & Author

```text
Civic-Issue-Intelligence/  # Repository root
├── backend/              # Java 17 Spring Boot API, Security, JPA, Flyway
├── database/migrations/  # PostgreSQL/PostGIS SQL migrations (V1, V2)
├── docs/images/          # Verified application screenshots
├── frontend/             # React 18 + Vite + Tailwind + Leaflet + Recharts
├── ml/                   # Dataset builder, classifiers, duplicate & hotspot engines, FastAPI
├── scripts/              # Windows PowerShell local launcher
├── docker-compose.yml    # Multi-container orchestration (untested on host)
└── .env.example          # Environment variable template
```

### Known Limitations & Future Work
- **Synthetic Training Corpus**: Real-world deployment requires annotated Hyderabad municipal complaints, including Telugu/Hindi transliterated text.
- **Subcategory Granularity**: 32 subcategories with 5–10 training samples each yield `0.3367` Macro-F1; expanding per-subcategory samples will improve fine-grained recall.
- **PostgreSQL & Docker Verification**: Run `docker compose up --build` in a Docker-enabled environment to validate PostGIS + Flyway end-to-end.

### Author

- GitHub: [@gkarthikeya57](https://github.com/gkarthikeya57)
- Project type: Independent academic and portfolio project.
