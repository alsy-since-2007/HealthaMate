# HealthMate Frontend Audit Report
**Lead Full-Stack Architecture Analysis**  
**Platform:** HealthMate AI-Powered Nutrition Intelligence Platform (IIM Sambalpur)  
**Backend Host:** `http://localhost:5000` (Flask + SQLite/SQLAlchemy)  
**Frontend Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, Zustand  
**Date:** October 30, 2026  
**Status:** Audit Completed • Ready for API Integration  

---

## 1. Executive Summary

This audit assesses the state of data sourcing across all screens, components, and client-side utilities in the HealthMate Next.js 15 frontend application. 

Currently, the HealthMate backend is **100% operational** with 21/21 integration tests passing, covering food detection (YOLO), volumetric depth estimation, nutritional breakdown, clinical recommendations, mess menu scheduling, user profiling, multi-dimensional health scoring, food waste tracking, and gamification.

The frontend is visually mature, polished, responsive, and contains comprehensive UX workflows for students and mess administrators. However, it currently relies on **two tiers of simulated mock data**:
1. **Direct In-Code Static Data:** Files importing `seed-data.ts`, `health-engine.ts`, `menu-mapper.ts`, and `personalization-engine.ts`.
2. **Next.js Internal Route Handlers (`src/app/api/**`):** API routes that bypass the Python backend and instead read/write to an ephemeral in-memory dictionary database (`src/lib/db.ts`).

This audit catalogs all mock data locations, categorizes replacement requirements, maps each component to verified backend endpoints, and assigns an architectural risk level.

---

## 2. Priority Screen Audit Matrix

| # | Screen / Feature | Component(s) | Current Mock Source | Backend Endpoint | Status | Replace Required? | Risk Level |
|---|---|---|---|---|---|---|---|
| **P1** | **Student Dashboard** | `StudentDashboard`<br>`MacroCard`<br>`HealthScoreRing`<br>`InsightsFeed` | `PERSONA_DATA_MAP`<br>`SEED_MEAL_UPLOADS`<br>Hardcoded fallbacks | `GET /profile`<br>`GET /health`<br>`GET /analytics/health-score`<br>`GET /history` | Active Mock | **YES** | **MEDIUM** |
| **P2** | **Profile & Biometrics** | `ProfileEditor`<br>`OnboardingWizard` | `calculateHealthMetrics()` (`health-engine.ts`)<br>`/api/profile` (`db.ts`)<br>Hardcoded lists | `GET /profile`<br>`POST /profile` | Active Mock | **YES** | **LOW** |
| **P3** | **Personalized Directives** | `RecommendationCard`<br>`StudentDashboard` | `PERSONA_DATA_MAP.recommendations`<br>`/api/recommendations`<br>`personalization-engine.ts` | `GET /recommendations`<br>`POST /recommendations/read/<id>` | Active Mock | **YES** | **LOW** |
| **P4** | **Today's Menu Schedule** | `TodaysMenuWidget`<br>`MonthlyMenuBoard` | `INITIAL_MONTHLY_MENU`<br>`INITIAL_FOOD_DATABASE`<br>`/api/menu` (`db.ts`) | `GET /menu/today`<br>`GET /menu/day/<day>`<br>`GET /menu` | Active Mock | **YES** | **LOW** |
| **P5** | **Meal History & Logs** | `StudentDashboard` carousel<br>`page.tsx`<br>`TrayScannerModal` | `SEED_MEAL_UPLOADS`<br>`/api/meals` (`db.ts`) | `GET /history`<br>`POST /history` | Active Mock | **YES** | **MEDIUM** |
| **P6** | **AI Nutrition Coach** | *New UI Slot* / Modal in Navigation | Hardcoded persona notes in `insights-view.tsx` | `POST /ai-coach`<br>`GET /ai-coach/history` | Missing Hook | **YES** | **LOW** |
| **P7** | **Future Menu Intelligence** | `InsightsView` (bottom card)<br>`MonthlyMenuBoard` | Hardcoded persona switch text in `insights-view.tsx` | `GET /future-menu` | Hardcoded Text | **YES** | **LOW** |
| **P8** | **Biometric Analytics** | `AnalyticsView`<br>`CalorieChart`<br>`MacroBreakdownChart` | `SEED_WEEKLY_ANALYTICS`<br>Hardcoded micronutrient table | `GET /analytics/health-score`<br>`GET /history`<br>`GET /analytics/photo-timeline` | Active Mock | **YES** | **MEDIUM** |
| **P9** | **Food Waste Tracking** | `TrayScannerModal`<br>`ReportGenerator`<br>`AdminDashboardView` | Hardcoded estimates & dummy percentages | `POST /food-waste`<br>`GET /food-waste` | Mock / Partial | **YES** | **MEDIUM** |
| **P10**| **Gamification & Streaks**| `HealthScoreRing`<br>`StudentDashboard`<br>`store.ts` | Static score values (88/84)<br>Zustand notifications (3) | `GET /gamification`<br>`POST /gamification/unlock` | Static Props | **YES** | **LOW** |

---

## 3. Supporting Features & Utility Audit

| Component / Utility | Current Mock Source | Backend Endpoint | Status | Replace Required? | Risk Level |
|---|---|---|---|---|---|
| **AI Food Prediction Modal** (`TrayScannerModal`) | `DEMO_PRESET_TRAYS`<br>`/api/predict-food`<br>`menu-mapper.ts`<br>`tray-specs.ts` | `POST /detect`<br>`POST /nutrition` | Active Mock | **YES** | **HIGH** |
| **Hydration Tracker Widget** (`HydrationTracker`) | Zustand `hydrationLoggedMl = 2300`<br>Local state increment | `GET /analytics/hydration`<br>`POST /analytics/hydration` | Local State | **YES** | **LOW** |
| **Admin Mess Dashboard** (`AdminDashboardView`) | `INITIAL_FOOD_DATABASE`<br>`/api/admin/stats`<br>`/api/admin/audit-logs` | `GET /menu`<br>`GET /history?days=30`<br>`GET /health` | Active Mock | **YES** | **MEDIUM** |
| **Formal Reports Export** (`ReportGenerator`) | Static tables (2242 kcal, 141g P)<br>Static strings | `GET /history`<br>`GET /analytics/health-score`<br>`GET /profile` | Static Text | **YES** | **LOW** |
| **Authentication Flow** (`LoginView`, `OtpVerifyView`) | `src/lib/auth.ts`<br>`/api/auth/send-otp`<br>`/api/auth/verify-otp` | `POST /auth/send-otp`<br>`POST /auth/verify-otp`<br>`GET /auth/me` | Ephemeral Memory | **YES** | **MEDIUM** |
| **Persona Switcher** (`PersonaSwitcher`) | `PERSONA_DATA_MAP` (`seed-data.ts`) | `POST /auth/switch-demo-persona` or `GET /profile` with User ID | Evaluator Demo | **YES** | **LOW** |

---

## 4. In-Depth Component Audit Breakdown

### 4.1 Priority 1: Dashboard (`src/components/dashboard/student-dashboard.tsx`)
- **Direct Mock Dependencies:**
  - `import { SEED_MEAL_UPLOADS, PERSONA_DATA_MAP } from '@/lib/seed-data'`
  - `const personaData = PERSONA_DATA_MAP[activePersonaId] || PERSONA_DATA_MAP.alsy;`
  - `const profile = currentUser?.profile || personaData.user.profile;`
  - `const todayConsumed = personaData.todayConsumed;`
  - `const recommendations = personaData.recommendations;`
  - `const insights = personaData.insights;`
- **Hardcoded Constants & Fallbacks:**
  - Date stamp: `"Sunday, Oct 25, 2026 • Cycle 3 / Week 2"`
  - Default metrics: Health Score: `88`, Nutrition Score: `84`, BMI: `23.4`, BMR: `1730`, TDEE: `2680`, Calorie Target: `2280`
  - Fallback targets: Protein `120g`, Carbs `310g`, Fat `70g`, Fiber `32g`
  - Fallback image: Unsplash food tray photo
- **Backend Replacement:**
  - `GET /profile` -> Real user profile & daily macro targets
  - `GET /analytics/health-score` -> Dynamic health score, subscores, and cohort comparison
  - `GET /history?days=1` -> Real-time consumed calories, protein, carbs, fat, fiber today
  - `GET /recommendations` -> Live clinical recommendations
  - `GET /menu/today` -> Active mess schedule and cycle title
- **Risk Level:** **MEDIUM** (High user visibility, requires concurrent fetches for dashboard loading).

### 4.2 Priority 2: Profile & Biometrics (`src/components/profile/profile-editor.tsx`, `onboarding-wizard.tsx`)
- **Direct Mock Dependencies:**
  - `import { calculateHealthMetrics } from '@/lib/health-engine'`
  - Client-side Mifflin-St Jeor calculation
  - Calls `PUT /api/profile`, saving to in-memory `db.ts`
- **Hardcoded Arrays:**
  - `AVAILABLE_CONDITIONS = ['Diabetes', 'Hypertension', 'Thyroid', 'PCOS', ...]`
  - `AVAILABLE_ALLERGIES = ['Milk (Lactose)', 'Gluten', 'Soy', 'Peanuts', ...]`
  - Hardcoded email: `bsdsai25alsriy@iimsambalpur.ac.in`
- **Backend Replacement:**
  - `GET /profile` -> Loads persisted profile, medical conditions, and allergies from SQLite
  - `POST /profile` -> Sends updated values to backend; backend `UserProfileService` calculates Mifflin-St Jeor, BMR, TDEE, macros, and returns updated profile
- **Risk Level:** **LOW** (Clean REST contract already exists on backend).

### 4.3 Priority 3: Recommendations (`src/components/widgets/recommendation-card.tsx`)
- **Direct Mock Dependencies:**
  - Receives `recommendations` prop from `student-dashboard.tsx` (backed by `PERSONA_DATA_MAP`)
  - Server route `/api/recommendations` runs `generatePersonalizedRecommendations()` from `src/lib/personalization-engine.ts` with hardcoded today intake: `{ calories: 1075, protein: 40.1, carbs: 172.0, fat: 24.3, fiber: 25.9, waterIntakeMl: 2250 }`
- **Backend Replacement:**
  - `GET /recommendations` -> Directly runs backend `RecommendationService`, evaluating real SQLite meal history against user conditions and today's menu
  - `POST /recommendations/read/<rec_id>` -> Marks recommendation as dismissed
- **Risk Level:** **LOW** (Direct mapping to backend model `Recommendation`).

### 4.4 Priority 4: Today's Menu (`src/components/widgets/todays-menu-widget.tsx`)
- **Direct Mock Dependencies:**
  - `import { INITIAL_MONTHLY_MENU } from '@/lib/seed-data'`
  - `const currentDay = menu.days.find(d => d.dayOfWeek === 'MONDAY') || menu.days[0];`
  - Hardcoded Monday cycle badge
  - Hardcoded meal timings array:
    - Breakfast: `07:30 - 09:30`
    - Lunch: `12:30 - 14:30`
    - Snacks: `17:00 - 18:15`
    - Dinner: `19:30 - 21:30`
- **Backend Replacement:**
  - `GET /menu/today` -> Returns active day of the week, active menu cycle title, and scheduled dishes with exact macros from SQLite
  - `GET /menu/day/<day>` -> Allows browsing any day of the 4-week cycle
- **Risk Level:** **LOW** (Fully supported by `backend/routes/menu.py`).

### 4.5 Priority 5: Meal History (`src/app/page.tsx`, `student-dashboard.tsx`)
- **Direct Mock Dependencies:**
  - `useState<MealUploadRecord[]>(SEED_MEAL_UPLOADS)` in `src/app/page.tsx:37`
  - Passed down as prop to `student-dashboard.tsx:38`
  - `fetch('/api/meals?userId=...')` calling `db.ts`
- **Backend Replacement:**
  - `GET /history?days=30` -> Returns chronologically sorted meal history, dish breakdowns, detected weights, macro distributions, and AI confidence
  - `POST /history` -> Logs manual meal entry
- **Risk Level:** **MEDIUM** (Format alignment between backend `MealHistory.to_dict()` and frontend `MealUploadRecord`).

### 4.6 Priority 6: AI Coach (Backend Endpoint: `POST /ai-coach`, `GET /ai-coach/history`)
- **Direct Mock Dependencies:**
  - Currently, frontend lacks a dedicated AI Coach interface; queries were simulated through static text recommendations.
- **Backend Replacement:**
  - `POST /ai-coach` with payload `{ "message": "Can I eat Paneer tonight?" }`
  - `GET /ai-coach/history` for conversational memory
- **Risk Level:** **LOW** (Independent component or floating drawer without breaking existing layout).

### 4.7 Priority 7: Future Menu Intelligence (`src/components/insights/insights-view.tsx`)
- **Direct Mock Dependencies:**
  - Lines 115–137 of `insights-view.tsx`: Hardcoded `activePersonaId` switch statement:
    - `alsy`: "Tomorrow's IIM Sambalpur dinner menu features Paneer Lababdar & Veg Pulao..."
    - `priya`: "Tomorrow's menu includes Idli with Sambar for breakfast..."
    - `rahul`: "Tomorrow's dining features Moong Dal Tadka..."
    - `admin`: "Kitchen portioning logs show that student satisfaction..."
- **Backend Replacement:**
  - `GET /future-menu` (or `GET /future-menu?day=TUESDAY`)
  - Response contains: `proactiveStrategies`, `favoriteDishesScheduled`, `calorieBankingSuggestion`, `projectedProteinGrams`, `cautionAlerts`
- **Risk Level:** **LOW** (Direct drop-in replacement of static text block).

### 4.8 Priority 8: Analytics (`src/components/analytics/analytics-view.tsx`, `calorie-chart.tsx`, `macro-breakdown-chart.tsx`)
- **Direct Mock Dependencies:**
  - `import { SEED_WEEKLY_ANALYTICS } from '@/lib/seed-data'`
  - Hardcoded array of 7 days (`Mon, Oct 19` through `Sun, Oct 25`)
  - Hardcoded micronutrients array:
    - Fiber: `28.5g / 32g`
    - Calcium: `780mg / 800mg`
    - Iron: `17.2mg / 18mg`
    - Potassium: `2,900mg / 3,500mg`
    - Sodium: `2,100mg / <2,300mg`
- **Backend Replacement:**
  - `GET /analytics/health-score` -> Historical scores and trend breakdown
  - `GET /history?days=7` or `days=30` -> Provides daily aggregated calories, protein, carbs, fat, fiber
  - `GET /analytics/photo-timeline` -> Photo gallery of logged meal trays
- **Risk Level:** **MEDIUM** (Recharts chart data structure adaptation required).

### 4.9 Priority 9: Food Waste (`src/components/tray-uploader/tray-scanner-modal.tsx`, `report-generator.tsx`)
- **Direct Mock Dependencies:**
  - Hardcoded waste reduction percentages (e.g. `14%` in admin view)
  - Tray scanner only handles pre-meal logging
- **Backend Replacement:**
  - `POST /food-waste` with `{ mealHistoryId, beforeImageUrl, afterImageUrl, initialWeightGrams, remainingWeightGrams }`
  - `GET /food-waste` for student waste score and campus sustainability metric
- **Risk Level:** **MEDIUM** (Tray modal requires before/after toggle state without redesigning UI).

### 4.10 Priority 10: Gamification (`src/components/widgets/health-score-ring.tsx`, `src/lib/store.ts`)
- **Direct Mock Dependencies:**
  - Hardcoded Health Score `88`, Nutrition Score `84`
  - Hardcoded unread notifications count: `3` in `store.ts`
- **Backend Replacement:**
  - `GET /gamification` -> Returns streak days, adherence level, unlocked badges (e.g., `PROTEIN_CHAMPION`, `STREAK_7_DAYS`), and weekly mission progress
  - `POST /gamification/unlock` -> Dynamic badge celebration
- **Risk Level:** **LOW** (Non-blocking visual enhancement).

---

## 5. Summary Risk Assessment

1. **High Risk:**
   - AI Tray Scanning Pipeline (`POST /detect` & `POST /nutrition`): Multi-stage response (YOLO bounding boxes, volume, segmented compartments) requires strict type matching with the existing canvas overlay.
2. **Medium Risk:**
   - Dashboard Orchestration: Aggregating Profile, Menu, Health Score, and Meal History without causing waterfall request latency.
   - Analytics Chart Adaptation: Mapping backend date-indexed dictionaries to Recharts array formats.
3. **Low Risk:**
   - Profile, Recommendations, Menu, AI Coach, Gamification: 1:1 REST endpoints ready for straightforward consumption.
