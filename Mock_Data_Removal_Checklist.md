# HealthMate Mock Data Removal Checklist
**Lead Full-Stack Architecture Decommissioning Roadmap**  
**Platform:** HealthMate AI-Powered Nutrition Intelligence Platform  
**Target Backend:** `http://localhost:5000` (Flask + SQLite/SQLAlchemy)  
**Date:** October 30, 2026  
**Document Version:** 1.0.0  

---

## 1. Overview

This checklist identifies **every file, mock object, hardcoded dataset, fake recommendation, fake menu, fake profile, and fake metric** that must be decommissioned and replaced with real backend API calls.

To prevent build errors during migration, decommissioning should follow a phased deprecation pattern:
1. First, point UI components to the new `src/services/` layer.
2. Verify live data is successfully hydrating components.
3. Remove imports of mock files from components.
4. Finally, safely delete or archive obsolete mock files.

---

## 2. Category 1: Mock Data Files & Engines (`src/lib/`)

### 1. `src/lib/seed-data.ts` (1,714 lines)
- [ ] **`INITIAL_FOOD_DATABASE`**: 40+ hardcoded dish objects (Jeera Rice, Steamed Rice, Dal Makhani, Paneer Lababdar, etc.).  
  *Replacement:* Loaded dynamically from Flask `GET /menu/today` and `GET /menu`.
- [ ] **`INITIAL_MONTHLY_MENU`**: 7-day recurring cycle with hardcoded items and meal timings.  
  *Replacement:* Loaded dynamically from Flask `GET /menu`.
- [ ] **`getFoodById()`**: Helper function searching `INITIAL_FOOD_DATABASE`.  
  *Replacement:* Backend database relational query.
- [ ] **`SEED_STUDENT_USER`**: Static user object for "ALSY" with hardcoded targets.  
  *Replacement:* Flask `GET /profile`.
- [ ] **`SEED_PRIYA_USER`**: Static user object for "Priya Sharma" with diabetes/PCOS.  
  *Replacement:* Flask `GET /profile` with user session.
- [ ] **`SEED_RAHUL_USER`**: Static user object for "Rahul Verma" with hypertension.  
  *Replacement:* Flask `GET /profile` with user session.
- [ ] **`SEED_ADMIN_USER`**: Static user object for Mess Committee Admin.  
  *Replacement:* Flask `GET /profile` with admin session.
- [ ] **`SEED_MEAL_UPLOADS`**: Array of 4 fake historical meal logs with Unsplash photos.  
  *Replacement:* Flask `GET /history?days=30`.
- [ ] **`SEED_WEEKLY_ANALYTICS`**: Array of 7 days of static calorie/macro/hydration numbers.  
  *Replacement:* Flask `GET /history` + `GET /analytics/health-score`.
- [ ] **`SEED_INSIGHTS`**: Array of 3 static insights (`ins_1`, `ins_2`, `ins_3`).  
  *Replacement:* Flask `GET /future-menu` and `GET /analytics/health-score`.
- [ ] **`SEED_RECOMMENDATIONS`**: Array of 3 static recommendation items (`rec_1`, `rec_2`, `rec_3`).  
  *Replacement:* Flask `GET /recommendations`.
- [ ] **`PERSONA_DATA_MAP`**: Master dictionary binding fake personas to static telemetry.  
  *Replacement:* Flask database users and live session tokens.

### 2. `src/lib/health-engine.ts` (124 lines)
- [ ] **`calculateHealthMetrics()`**: Client-side calculation of BMI, BMR (Mifflin-St Jeor), TDEE, macro ratios, and health scores.  
  *Replacement:* Backend `UserProfileService` on `POST /profile`.

### 3. `src/lib/menu-mapper.ts` (179 lines)
- [ ] **`mapDetectedFoodToMenu()`**: Client-side string matching heuristic between detected food names and `INITIAL_MONTHLY_MENU`.  
  *Replacement:* Backend `MenuMatchingService` on `POST /detect`.

### 4. `src/lib/personalization-engine.ts` (177 lines)
- [ ] **`generatePersonalizedRecommendations()`**: Client-side rule generator using hardcoded caloric thresholds (+250 kcal, -600 kcal) and `INITIAL_MONTHLY_MENU`.  
  *Replacement:* Backend `RecommendationService` on `GET /recommendations`.

### 5. `src/lib/insights-engine.ts` (116 lines)
- [ ] **`computeHealthInsights()`**: Client-side multi-day trend heuristic.  
  *Replacement:* Backend `HealthAnalysisService` on `GET /history` and `GET /future-menu`.

### 6. `src/lib/db.ts` (397 lines)
- [ ] **`HealthMateDatabase`**: Entire in-memory mock database class (`users`, `foods`, `menus`, `meals`, `consentRecords`, `auditLogs`).  
  *Replacement:* SQLite database accessed via Flask REST API.

### 7. `src/lib/tray-specs.ts` (931 bytes)
- [ ] **`TRAY_SPECIFICATIONS`**: Hardcoded tray compartment pixel ratios and bounding coordinates.  
  *Replacement:* Backend `SegmentationService` on `POST /detect`.

### 8. `src/lib/store.ts` (Zustand State Store)
- [ ] **`hydrationLoggedMl: 2300`**: Hardcoded initial hydration value.  
  *Replacement:* Hydrated from Flask `GET /analytics/hydration`.
- [ ] **`unreadNotifications: 3`**: Hardcoded notification count.  
  *Replacement:* Count of unread recommendations from `GET /recommendations`.
- [ ] **`authEmail: 'bsdsai25alsriy@iimsambalpur.ac.in'`**: Hardcoded default email.  
  *Replacement:* Populated dynamically on user login.
- [ ] **`sessionToken: 'token_${personaId}_session'`**: Fake session string.  
  *Replacement:* Real signed JWT Bearer token from backend auth.

---

## 3. Category 2: UI Component Hardcoded Data

### 1. `src/app/page.tsx`
- [ ] Remove `import { SEED_MEAL_UPLOADS } from '@/lib/seed-data'`.
- [ ] Remove `useState<MealUploadRecord[]>(SEED_MEAL_UPLOADS)`.
- [ ] Replace `fetch('/api/meals?userId=...')` with `HistoryService.getMealHistory()`.

### 2. `src/components/dashboard/student-dashboard.tsx`
- [ ] Remove `import { SEED_MEAL_UPLOADS, PERSONA_DATA_MAP } from '@/lib/seed-data'`.
- [ ] Remove `const personaData = PERSONA_DATA_MAP[activePersonaId] || PERSONA_DATA_MAP.alsy`.
- [ ] Remove hardcoded date badge: `"Sunday, Oct 25, 2026 • Cycle 3 / Week 2"`.
- [ ] Remove fallback KPI values: Health Score `88`, Nutrition Score `84`, BMI `23.4`, BMR `1730`, TDEE `2680`, Target Calories `2280`.
- [ ] Remove fallback macro targets: Protein `120g`, Carbs `310g`, Fat `70g`, Fiber `32g`.
- [ ] Remove hardcoded Unsplash image fallback URL.
- [ ] Connect live state to `ProfileService`, `MenuService`, `RecommendationService`, `HistoryService`, and `AnalyticsService`.

### 3. `src/components/widgets/todays-menu-widget.tsx`
- [ ] Remove `import { INITIAL_MONTHLY_MENU } from '@/lib/seed-data'`.
- [ ] Remove `menu = INITIAL_MONTHLY_MENU`.
- [ ] Remove `menu.days.find(d => d.dayOfWeek === 'MONDAY')`.
- [ ] Remove hardcoded `Monday Cycle` badge text.
- [ ] Connect to `MenuService.getTodayMenu()`.

### 4. `src/components/widgets/recommendation-card.tsx`
- [ ] Remove dependency on `personaData.recommendations` prop.
- [ ] Connect action buttons ("View Tomorrow Menu", "Track Intake") to live navigation and modal triggers.
- [ ] Add dismiss action calling `RecommendationService.markAsRead(rec.id)`.

### 5. `src/components/widgets/hydration-tracker.tsx`
- [ ] Remove local-only state modification in `handleAddGlass()`.
- [ ] Connect initial state to `AnalyticsService.getHydration()`.
- [ ] Call `AnalyticsService.logHydration(250)` on click.

### 6. `src/components/profile/profile-editor.tsx`
- [ ] Remove `import { calculateHealthMetrics } from '@/lib/health-engine'`.
- [ ] Remove client-side live recalculation `liveMetrics = calculateHealthMetrics(...)`.
- [ ] Replace `fetch('/api/profile', { method: 'PUT' })` with `ProfileService.updateProfile()`.
- [ ] Hydrate form fields on mount using `ProfileService.getProfile()`.

### 7. `src/components/onboarding/onboarding-wizard.tsx`
- [ ] Remove `import { calculateHealthMetrics } from '@/lib/health-engine'`.
- [ ] Replace `fetch('/api/profile', { method: 'PUT' })` with `ProfileService.updateProfile()`.

### 8. `src/components/insights/insights-view.tsx`
- [ ] Remove `import { PERSONA_DATA_MAP } from '@/lib/seed-data'`.
- [ ] Remove lines 115–137 containing hardcoded text paragraphs for `alsy`, `priya`, `rahul`, and `admin`.
- [ ] Replace with live data from `FutureMenuService.getFutureMenuStrategy()`.

### 9. `src/components/analytics/analytics-view.tsx`
- [ ] Remove `import { SEED_WEEKLY_ANALYTICS } from '@/lib/seed-data'`.
- [ ] Replace `SEED_WEEKLY_ANALYTICS` prop passed into `CalorieChart` and `MacroBreakdownChart` with live data from `HistoryService.getMealHistory(7)`.

### 10. `src/components/analytics/calorie-chart.tsx`
- [ ] Remove `import { SEED_WEEKLY_ANALYTICS } from '@/lib/seed-data'`.
- [ ] Remove fallback `data = SEED_WEEKLY_ANALYTICS`.
- [ ] Ensure date formatting dynamically parses ISO strings (`YYYY-MM-DD`).

### 11. `src/components/analytics/macro-breakdown-chart.tsx`
- [ ] Remove `import { SEED_WEEKLY_ANALYTICS } from '@/lib/seed-data'`.
- [ ] Remove hardcoded `micronutrients` array (Fiber 28.5g, Calcium 780mg, Iron 17.2mg, Potassium 2900mg, Sodium 2100mg).
- [ ] Replace with live micronutrient breakdown from `AnalyticsService.getHealthScore()`.

### 12. `src/components/tray-uploader/tray-scanner-modal.tsx`
- [ ] Remove `DEMO_PRESET_TRAYS` array (lines 32–54).
- [ ] Remove `fetch('/api/predict-food')` call.
- [ ] Remove `fetch('/api/meals')` call.
- [ ] Replace with `DetectService.analyzeTrayImage()` and `NutritionService.calculateTrayNutrition()`.

### 13. `src/components/menu/monthly-menu-board.tsx`
- [ ] Remove `import { INITIAL_MONTHLY_MENU, INITIAL_FOOD_DATABASE } from '@/lib/seed-data'`.
- [ ] Remove calls to `/api/menu`, `/api/menu/clone`, `/api/menu/bulk-upload`.
- [ ] Replace with `MenuService.getFullMonthlyMenu()` and `MenuService.getMenuByDay()`.

### 14. `src/components/reports/report-generator.tsx`
- [ ] Remove hardcoded table numbers: `2,242 kcal`, `141.2g Protein`, `268.0g Carbs`, `65.4g Fats`, `28.5g Fibre`.
- [ ] Remove hardcoded algorithmic recommendation paragraphs (lines 217–225).
- [ ] Hydrate report from `ProfileService.getProfile()` and `HistoryService.getMealHistory(7)`.

### 15. `src/components/admin/admin-dashboard-view.tsx`
- [ ] Remove `import { INITIAL_FOOD_DATABASE } from '@/lib/seed-data'`.
- [ ] Remove calls to `/api/admin/stats` and `/api/admin/audit-logs`.
- [ ] Remove fallback stats: `totalStudents: 340`, `activeToday: 289`, `avgCalories: 2190`, `avgProtein: 136`.
- [ ] Remove hardcoded top-consumed foods array (`Jeera Rice`, `Arhar Dal`, `Tawa Roti`, `Paneer Lababdar`, `Jeera Chaach`).

---

## 4. Category 3: Ephemeral Next.js API Routes to Deprecate

Once the frontend components point directly to `http://localhost:5000` via `src/services/api.ts`, the following internal route handlers in `src/app/api/` can be safely deleted:

- [ ] `src/app/api/predict-food/route.ts`
- [ ] `src/app/api/meals/route.ts`
- [ ] `src/app/api/menu/route.ts`
- [ ] `src/app/api/menu/clone/route.ts`
- [ ] `src/app/api/menu/bulk-upload/route.ts`
- [ ] `src/app/api/profile/route.ts`
- [ ] `src/app/api/recommendations/route.ts`
- [ ] `src/app/api/analytics/route.ts`
- [ ] `src/app/api/admin/stats/route.ts`
- [ ] `src/app/api/admin/audit-logs/route.ts`
- [ ] `src/app/api/auth/send-otp/route.ts`
- [ ] `src/app/api/auth/verify-otp/route.ts`
- [ ] `src/app/api/auth/me/route.ts`
- [ ] `src/app/api/foods/route.ts`
- [ ] `src/app/api/consent/route.ts`

---

## 5. Decommissioning Verification Sign-off

| Milestone | Target Date | Verified By | Status |
|---|---|---|---|
| Phase 1 Mock Data Disconnected | Sprint 1 | Full-Stack Architect | Pending Implementation |
| Phase 2 Mock Data Disconnected | Sprint 2 | Full-Stack Architect | Pending Implementation |
| Phase 3 Mock Data Disconnected | Sprint 3 | Full-Stack Architect | Pending Implementation |
| `src/lib/seed-data.ts` Deleted | Sprint 3 End | Full-Stack Architect | Pending Implementation |
| Complete 100% Real API Operation | Sprint 3 End | Full-Stack Architect | Pending Implementation |
