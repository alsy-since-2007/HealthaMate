# HealthMate AI Nutrition Intelligence Platform — Backend
### Indian Institute of Management Sambalpur (IIM Sambalpur)

An enterprise-grade, modular AI-powered nutrition intelligence platform designed for the IIM Sambalpur campus mess and cafeteria ecosystem.

---

## Architecture Flow

```
User uploads meal photo
         ↓
Food Detection Engine (Module 1 - YOLO)
         ↓
Menu Intelligence Engine (Module 2 - Mess Schedule Resolution)
         ↓
Food Segmentation Engine (Module 3 - Compartment & Contour Masking)
         ↓
Depth Estimation Engine (Module 4 - 3D Surface & Depth Mapping)
         ↓
Volume Estimation Engine (Module 5 - Tray Calibration & Mass in Grams)
         ↓
Nutrition Calculation Engine (Module 6 - Proportional Macros & Micros)
         ↓
User Health Engine (Module 7 & 8 - Biometrics, Targets & Historical Trends)
         ↓
Personalized Recommendation Engine (Module 10 - Goal, Deficit & Mess Menu Cross-Referencing)
         ↓
Dashboard Results & Real-time Feedback
```

---

## Directory Structure

```
backend/
├── app.py                      # Flask Application Factory & Server Entrypoint
├── config.py                   # Environment, Database & AI Pipeline Config
├── requirements.txt            # Python Dependencies
├── .env.example                # Environment Variable Template
├── .env                        # Active Environment Variables
│
├── routes/                     # Flask Modular Blueprints
│   ├── __init__.py             # Route Blueprint Registry
│   ├── auth.py                 # Register, login, logout, and current-user APIs
│   ├── detect.py               # POST /detect (Full 7-Stage AI Pipeline)
│   ├── nutrition.py            # POST /nutrition, GET /nutrition/foods
│   ├── menu.py                 # GET /menu/today, GET /menu
│   ├── profile.py              # GET /profile, POST /profile
│   ├── history.py              # GET /history, POST /history, DELETE /history/<id>
│   ├── recommendations.py      # GET /recommendations, POST /recommendations/read/<id>
│   └── health.py               # GET /health, GET / (Root Directory)
│
├── services/                   # Modular AI & Domain Service Layer
│   ├── __init__.py             # Service Exports
│   ├── yolo_service.py         # Module 1: Generic Food Category Detection
│   ├── menu_matching_service.py# Module 2: IIM Sambalpur Mess Menu Matching
│   ├── segmentation_service.py # Module 3: Food Contour & Polygon Masking
│   ├── depth_estimation_service.py # Module 4: Monocular Depth & Thickness
│   ├── volume_estimation_service.py# Module 5: Tray Geometry & Mass in Grams
│   ├── nutrition_service.py    # Module 6: Macro & Micronutrient Calculation
│   ├── user_profile_service.py # Module 7: Biometrics & Target Management
│   ├── health_analysis_service.py # Module 7 & 8: Mifflin-St Jeor & History
│   └── recommendation_service.py  # Module 10: Personalized Multi-Tiered Recs
│
├── database/                   # Database Schemas & Data Assets
│   ├── __init__.py
│   ├── nutrition_data.csv      # Standard Nutritional Reference Database
│   ├── menu_data.csv           # IIM Sambalpur 4-Meal Mess Schedule
│   └── seed_data.py            # Automated Database Population & Personas
│
├── models/                     # SQLAlchemy Database Models (PostgreSQL Ready)
│   ├── __init__.py             # SQLAlchemy instance and model exports
│   ├── user.py                 # User (Students, Mess Staff, Admins)
│   ├── auth_session.py         # Persisted, revocable JWT sessions
│   ├── profile.py              # Profile, HealthCondition, Allergy, Preferences
│   ├── menu.py                 # MonthlyMenu, MenuDay, MenuMeal, MenuMealItem
│   ├── food_item.py            # FoodItem (Catalog & Nutritional Specifications)
│   ├── nutrition.py            # NutritionData (Benchmark Values)
│   ├── meal_history.py         # MealHistory & DetectedMeal (Upload telemetry)
│   └── recommendation.py       # Recommendation (Personalized AI Insights)
│
├── utils/                      # Middleware & Response Helpers
│   ├── __init__.py
│   ├── auth_middleware.py      # JWT Generation, Verification & Decorators
│   └── response_helpers.py     # Standardized JSON Response Helpers
│
├── tests/                      # Automated Integration Test Suite
│   └── test_api_endpoints.py   # Unit & Integration Tests (11/11 passing)
│
├── uploads/                    # Image Upload Storage
└── logs/                       # Server & AI Telemetry Logs
```

---

## Setup & Run Instructions

### 1. Prerequisites
- Python 3.10+
- Virtual environment (`.venv`)

### 2. Environment Setup
```bash
# Activate your virtual environment
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# Linux/macOS:
source .venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt
```

Configure `DATABASE_URL` with the Railway PostgreSQL connection string and set
`JWT_SECRET_KEY` to a long, unique secret. Registration is limited to
`@iimsambalpur.ac.in`; passwords are bcrypt-hashed.

### 3. Database Initialization & Seeding
The database auto-seeds upon initial server launch! You can also manually seed anytime:
```bash
python -m backend.database.seed_data
```

### 4. Running the Backend Server
```bash
python backend/app.py
```
The server will start on `http://localhost:5000` with CORS enabled for `http://localhost:3000` and `https://healthmate-alsy2.vercel.app`.

### 5. Running the Automated Test Suite
```bash
python -m unittest backend.tests.test_api_endpoints
```

---

## API Endpoints Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Platform directory & API documentation |
| `GET` | `/health` | System health check (DB, AI pipelines, calibration) |
| `POST` | `/auth/register` | Registration with institute email, roll number, and password |
| `POST` | `/auth/login` | Student authentication returning JWT access token |
| `POST` | `/auth/logout` | Revoke the current JWT session |
| `GET` | `/auth/me` | Return the authenticated user profile |
| `POST` | `/detect` | **Complete 7-Stage AI Pipeline** (Detection → Menu → Seg → Depth → Vol → Nutrition → Recs) |
| `POST` | `/nutrition` | Calculate exact macros for dish name + portion in grams |
| `GET` | `/nutrition/foods` | Browse complete IIM Sambalpur nutritional catalog |
| `GET` | `/menu/today` | Today's breakfast, lunch, snacks, and dinner schedule |
| `GET` | `/menu` | Full monthly recurring cycle |
| `GET` | `/profile` | Retrieve student biometrics, conditions, and targets |
| `POST` | `/profile` | Update biometrics & recalculate Mifflin-St Jeor targets |
| `GET` | `/history` | Historical meal logs, daily totals, and weekly averages |
| `POST` | `/history` | Manually log a meal with portions |
| `GET` | `/recommendations` | Personalized recommendations based on goals & menus |

### Authentication migration

On startup, schema synchronization adds the `users.roll_number` column, creates
the `auth_sessions` table, and removes the obsolete verification-code tables. Existing
accounts remain in place; old non-bcrypt passwords cannot be used to sign in.
An administrator must arrange a password change for any existing account before
its owner can use the new login.

---

## Calibrated Mess Hardware Tray Specifications
The platform is calibrated for the **IIM Sambalpur Standard 5-Slot Stainless Steel Tray**:
- **Dimensions**: 35.0 cm × 26.0 cm × 3.2 cm
- **Compartments**:
  1. `comp_large_rice`: Primary Rice/Carbohydrate Slot (240 cm², density 0.85 g/cm³)
  2. `comp_top_dal`: Top-Left Circular Katori (85 cm², density 1.02 g/cm³)
  3. `comp_top_sabji`: Top-Center Katori (95 cm², density 0.95 g/cm³)
  4. `comp_top_curd`: Top-Right Katori (80 cm², density 1.05 g/cm³)
  5. `comp_side_bread`: Side Rectangular Roti Slot (150 cm², density 0.45 g/cm³)
