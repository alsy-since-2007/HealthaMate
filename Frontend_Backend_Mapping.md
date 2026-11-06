# HealthMate Frontend → Backend API Mapping Specification
**Lead Full-Stack Architecture Analysis**  
**Platform:** HealthMate AI-Powered Nutrition Intelligence Platform  
**Target Backend:** `http://localhost:5000` (Flask + SQLite Engine)  
**Date:** October 30, 2026  
**Document Version:** 1.0.0  

---

## 1. Architectural Mapping Overview

This document provides the definitive field-by-field and contract-by-contract mapping between the existing Next.js 15 frontend components and the operational Flask backend endpoints. 

Each mapping details:
- **Component & Screen**
- **Existing Mock File & Hardcoded Objects**
- **Target Backend Endpoint & HTTP Method**
- **Request Parameters / Payload Shape**
- **Backend Response Schema**
- **Frontend State Transformation / Adapter Logic**
- **Migration Complexity & Dependencies**

---

## 2. Priority 1: Dashboard

### 2.1 Component: `StudentDashboard`
- **File:** `src/components/dashboard/student-dashboard.tsx`
- **Current Data Source:** `PERSONA_DATA_MAP[activePersonaId]` & `SEED_MEAL_UPLOADS`
- **Mock File:** `src/lib/seed-data.ts`
- **Hardcoded Objects:** 
  - `PERSONA_DATA_MAP.alsy`, `.priya`, `.rahul`, `.admin`
  - Fallback string `"Sunday, Oct 25, 2026 • Cycle 3 / Week 2"`
  - Default fallbacks: `healthScore: 88`, `nutritionScore: 84`, `bmi: 23.4`, `tdee: 2680`, `bmr: 1730`
- **Target Backend Endpoints:**
  1. `GET /profile`
  2. `GET /analytics/health-score`
  3. `GET /history?days=1`
  4. `GET /recommendations`
  5. `GET /menu/today`
- **Migration Complexity:** **MEDIUM**
- **Dependencies:** `useAppStore`, `ProfileService`, `AnalyticsService`, `HistoryService`, `RecommendationService`

#### Request & Response Adapter
```typescript
// Target Backend Calls:
const [profileRes, healthScoreRes, todayHistoryRes, recsRes, menuRes] = await Promise.all([
  api.get('/profile'),
  api.get('/analytics/health-score'),
  api.get('/history?days=1'),
  api.get('/recommendations'),
  api.get('/menu/today')
]);

// Transformed State Mapping:
const profile = profileRes.data.profile;
const healthScore = healthScoreRes.data.healthScore.overallScore; // 0 - 100
const nutritionScore = healthScoreRes.data.healthScore.subScores.macroBalance; // 0 - 100
const todayConsumed = todayHistoryRes.data.history.todayTotals; // { calories, protein, carbs, fat, fiber }
const recommendations = recsRes.data.recommendations;
const currentMenu = menuRes.data;
```

---

### 2.2 Component: `HealthScoreRing`
- **File:** `src/components/widgets/health-score-ring.tsx`
- **Current Data Source:** Props passed from `StudentDashboard` (`score={profile?.healthScore || 88}`)
- **Target Backend Endpoint:** `GET /analytics/health-score`
- **Migration Complexity:** **LOW**
- **Response Fields:**
  - `healthScore.overallScore` -> Maps to `score` prop
  - `healthScore.grade` -> e.g., "A", "B+", "Optimal"
  - `healthScore.improvementSuggestions` -> Tooltip / Subtitle details

---

### 2.3 Component: `MacroCard`
- **File:** `src/components/widgets/macro-card.tsx`
- **Current Data Source:** Props passed from `StudentDashboard`:
  - `caloriesConsumed={todayConsumed.calories}`
  - `caloriesTarget={profile?.targetCalories || 2600}`
  - `proteinConsumed={todayConsumed.protein}`
  - `proteinTarget={profile?.targetProtein || 120}`
  - `carbsConsumed={todayConsumed.carbs}`
  - `carbsTarget={profile?.targetCarbs || 310}`
  - `fatConsumed={todayConsumed.fat}`
  - `fatTarget={profile?.targetFat || 70}`
  - `fiberConsumed={todayConsumed.fiber}`
  - `fiberTarget={profile?.targetFiber || 32}`
- **Target Backend Endpoint:** `GET /history?days=1` & `GET /profile`
- **Migration Complexity:** **LOW**
- **Response Fields:**
  - `todayTotals.calories`, `todayTotals.protein`, `todayTotals.carbs`, `todayTotals.fat`, `todayTotals.fiber`
  - `profile.target_calories`, `profile.target_protein`, `profile.target_carbs`, `profile.target_fat`, `profile.target_fiber`

---

### 2.4 Component: `HydrationTracker`
- **File:** `src/components/widgets/hydration-tracker.tsx`
- **Current Data Source:** Zustand store (`hydrationLoggedMl = 2300`), local `+250ml` increment
- **Target Backend Endpoints:**
  - Read: `GET /analytics/hydration?date=YYYY-MM-DD`
  - Write: `POST /analytics/hydration`
- **Migration Complexity:** **LOW**
- **Payload Shape (POST):**
  ```json
  {
    "amount_ml": 250,
    "date": "2026-10-30"
  }
  ```
- **Response Fields (GET):**
  ```json
  {
    "success": true,
    "date": "2026-10-30",
    "totalMl": 2550,
    "targetMl": 3200,
    "percentage": 80
  }
  ```

---

## 3. Priority 2: Profile & Biometrics

### 3.1 Component: `ProfileEditor`
- **File:** `src/components/profile/profile-editor.tsx`
- **Current Data Source:** 
  - `calculateHealthMetrics()` in `src/lib/health-engine.ts`
  - Next.js internal route `PUT /api/profile` writing to `src/lib/db.ts`
- **Hardcoded Arrays:**
  - `AVAILABLE_CONDITIONS = ['Diabetes', 'Hypertension', 'Thyroid', 'PCOS', ...]`
  - `AVAILABLE_ALLERGIES = ['Milk (Lactose)', 'Gluten', 'Soy', 'Peanuts', ...]`
- **Target Backend Endpoints:**
  - Read: `GET /profile`
  - Update: `POST /profile`
- **Migration Complexity:** **LOW**
- **Payload Shape (POST /profile):**
  ```json
  {
    "age": 24,
    "gender": "MALE",
    "height": 178.0,
    "weight": 74.0,
    "activity_level": "MODERATELY_ACTIVE",
    "goal_type": "FAT_LOSS",
    "diet_preference": "VEGETARIAN",
    "water_intake_target": 3200,
    "sleep_duration": 7.5,
    "conditions": ["Diabetes", "Hypertension"],
    "allergies": ["Peanuts", "Gluten"]
  }
  ```
- **Backend Response:**
  ```json
  {
    "success": true,
    "message": "Health profile updated successfully.",
    "profile": {
      "id": "prof_...",
      "bmi": 23.4,
      "bmi_category": "NORMAL",
      "bmr": 1730,
      "tdee": 2680,
      "target_calories": 2280,
      "target_protein": 148,
      "target_carbs": 265,
      "target_fat": 63,
      "target_fiber": 32,
      "health_score": 88
    }
  }
  ```

---

### 3.2 Component: `OnboardingWizard`
- **File:** `src/components/onboarding/onboarding-wizard.tsx`
- **Current Data Source:** `calculateHealthMetrics()`, calls `PUT /api/profile`
- **Target Backend Endpoint:** `POST /profile`
- **Migration Complexity:** **LOW**
- **Action:** Submits onboarding form directly to Flask `POST /profile`, stores received profile in Zustand `currentUser.profile`.

---

## 4. Priority 3: Personalized Recommendations

### 4.1 Component: `RecommendationCard`
- **File:** `src/components/widgets/recommendation-card.tsx`
- **Current Data Source:** 
  - Fed via `props.recommendations` from `seed-data.ts`
  - Simulated in `/api/recommendations/route.ts` via `src/lib/personalization-engine.ts`
- **Target Backend Endpoints:**
  - List: `GET /recommendations`
  - Dismiss / Mark Read: `POST /recommendations/read/<rec_id>`
- **Migration Complexity:** **LOW**
- **Backend Response Schema:**
  ```json
  {
    "success": true,
    "userId": "usr_alsy_iimsbp",
    "recommendations": [
      {
        "id": "rec_001",
        "category": "PROTEIN_DEFICIT",
        "priority": "HIGH",
        "title": "Protein Deficit Alert: 46g Remaining",
        "message": "You have consumed 74g of your 120g target. Request extra Paneer Lababdar at dinner.",
        "actionText": "View Dinner Menu",
        "isRead": false,
        "createdAt": "2026-10-30T10:00:00Z"
      }
    ]
  }
  ```

---

## 5. Priority 4: Today's Menu Schedule

### 5.1 Component: `TodaysMenuWidget`
- **File:** `src/components/widgets/todays-menu-widget.tsx`
- **Current Data Source:** `INITIAL_MONTHLY_MENU` from `src/lib/seed-data.ts`
- **Hardcoded Logic:** `d.dayOfWeek === 'MONDAY'`
- **Target Backend Endpoint:** `GET /menu/today`
- **Migration Complexity:** **LOW**
- **Backend Response Schema:**
  ```json
  {
    "success": true,
    "dayOfWeek": "MONDAY",
    "date": "2026-10-30",
    "menuCycle": "IIM Sambalpur October 2026 Recurring Mess Cycle",
    "meals": [
      {
        "mealType": "BREAKFAST",
        "startTime": "07:30",
        "endTime": "09:30",
        "items": [
          {
            "foodItem": {
              "id": "food_poha",
              "name": "Indori Poha",
              "category": "Snack",
              "calories": 220,
              "protein": 4.8,
              "carbohydrates": 39.0,
              "fat": 5.2,
              "fiber": 2.8
            },
            "isOptional": false
          }
        ]
      }
    ]
  }
  ```

---

### 5.2 Component: `MonthlyMenuBoard`
- **File:** `src/components/menu/monthly-menu-board.tsx`
- **Current Data Source:** Calls `/api/menu`, `/api/menu/clone`, `/api/menu/bulk-upload` against `src/lib/db.ts`
- **Target Backend Endpoints:**
  - View Full Cycle: `GET /menu`
  - View Day: `GET /menu/day/<day_of_week>` (e.g., `/menu/day/MONDAY`)
- **Migration Complexity:** **LOW**

---

## 6. Priority 5: Meal History & Logs

### 6.1 Component: Recent Meal Carousel & Meal History View
- **File:** `src/components/dashboard/student-dashboard.tsx` (lines 206–257), `src/app/page.tsx` (lines 37–49)
- **Current Data Source:** `useState<MealUploadRecord[]>(SEED_MEAL_UPLOADS)`
- **Target Backend Endpoints:**
  - List History: `GET /history?days=30`
  - Manual Log: `POST /history`
- **Migration Complexity:** **MEDIUM**
- **Backend Response Schema:**
  ```json
  {
    "success": true,
    "history": {
      "days": 30,
      "totalMealsLogged": 42,
      "rollingAverages": {
        "calories": 2240,
        "protein": 138.5,
        "carbs": 260.0,
        "fat": 62.0
      },
      "todayTotals": {
        "calories": 1850,
        "protein": 74.0,
        "carbs": 232.0,
        "fat": 58.0,
        "fiber": 24.0
      },
      "dailyRecords": [
        {
          "date": "2026-10-30",
          "meals": [
            {
              "id": "meal_101",
              "mealType": "LUNCH",
              "loggedAt": "2026-10-30T13:15:00Z",
              "totalCalories": 720,
              "totalProtein": 32.5,
              "totalCarbs": 95.0,
              "totalFat": 18.0,
              "totalFiber": 12.0,
              "mealScore": 86,
              "aiConfidence": 0.96,
              "imageUrl": "http://localhost:5000/uploads/meals/tray_101.jpg",
              "items": [
                {
                  "foodName": "Jeera Rice",
                  "portionGrams": 180,
                  "calories": 258,
                  "protein": 5.0
                }
              ]
            }
          ]
        }
      ]
    }
  }
  ```

---

## 7. Priority 6: AI Nutrition Coach

### 7.1 New Integration / Floating Assistant: `AICoachModal` / `AICoachDrawer`
- **Current Data Source:** None (unconnected mock)
- **Target Backend Endpoints:**
  - Send Query: `POST /ai-coach`
  - Chat History: `GET /ai-coach/history`
- **Migration Complexity:** **LOW**
- **Payload Shape (POST /ai-coach):**
  ```json
  {
    "message": "Can I eat Paneer Lababdar tonight if I already had chicken for lunch?"
  }
  ```
- **Backend Response:**
  ```json
  {
    "success": true,
    "answer": "Yes! Your daily protein target is 148g and you have currently logged 74g. Adding 150g of Paneer Lababdar (approx. 22g protein) will bring your total to 96g, keeping you on track for lean muscle retention."
  }
  ```

---

## 8. Priority 7: Future Menu Intelligence

### 8.1 Component: `InsightsView` (Tomorrow's Dining Strategy)
- **File:** `src/components/insights/insights-view.tsx` (lines 108–138)
- **Current Data Source:** Hardcoded conditional strings:
  ```typescript
  {activePersonaId === 'alsy' && <p>Tomorrow's IIM Sambalpur dinner menu features Paneer Lababdar...</p>}
  {activePersonaId === 'priya' && <p>Tomorrow's menu includes Idli with Sambar...</p>}
  ```
- **Target Backend Endpoint:** `GET /future-menu` (or `GET /future-menu?day=TUESDAY`)
- **Migration Complexity:** **LOW**
- **Backend Response Schema:**
  ```json
  {
    "success": true,
    "futureMenuIntelligence": {
      "targetDay": "TUESDAY",
      "proactiveStrategies": [
        "Tomorrow dinner serves Paneer Lababdar (22g protein per 150g serving). Take an extra scoop to cover your deficit.",
        "Lunch serves Dal Makhani. Avoid extra butter topping to maintain your 63g fat ceiling."
      ],
      "calorieBanking": {
        "status": "BALANCED",
        "recommendedBankingKcal": 150
      },
      "favoriteDishesScheduled": ["Paneer Lababdar", "Jeera Chaach"],
      "alerts": [
        {
          "type": "SODIUM_WARNING",
          "message": "Skip salted papad at dinner to stay below 2000mg ceiling."
        }
      ]
    }
  }
  ```

---

## 9. Priority 8: Analytics & Long-Term Trends

### 9.1 Component: `AnalyticsView`, `CalorieChart`, `MacroBreakdownChart`
- **Files:** `src/components/analytics/analytics-view.tsx`, `calorie-chart.tsx`, `macro-breakdown-chart.tsx`
- **Current Data Source:** `SEED_WEEKLY_ANALYTICS` in `src/lib/seed-data.ts`
- **Hardcoded Objects:** 7-day static array, hardcoded micronutrients array (Fiber, Calcium, Iron, Potassium, Sodium)
- **Target Backend Endpoints:**
  - `GET /analytics/health-score`
  - `GET /history?days=7` (or `days=30`)
  - `GET /analytics/photo-timeline`
- **Migration Complexity:** **MEDIUM**
- **Adapter Logic:**
  ```typescript
  const transformedChartData = historyData.dailyRecords.map(day => ({
    name: day.dayOfWeek.substring(0, 3),
    fullName: day.date,
    calories: day.totalCalories,
    targetCalories: profile.targetCalories,
    protein: day.totalProtein,
    targetProtein: profile.targetProtein,
    carbs: day.totalCarbs,
    fat: day.totalFat,
    fiber: day.totalFiber
  }));
  ```

---

## 10. Priority 9: Food Waste Tracking

### 10.1 Component: `TrayScannerModal` (Post-Meal Mode)
- **File:** `src/components/tray-uploader/tray-scanner-modal.tsx`
- **Current Data Source:** Mock tray weights (`DEMO_PRESET_TRAYS`), no post-meal waste flow
- **Target Backend Endpoints:**
  - Log Waste: `POST /food-waste`
  - Waste History: `GET /food-waste`
- **Migration Complexity:** **MEDIUM**
- **Payload Shape (POST /food-waste):**
  ```json
  {
    "mealHistoryId": "meal_101",
    "beforeImageUrl": "http://localhost:5000/uploads/meals/before_101.jpg",
    "afterImageUrl": "http://localhost:5000/uploads/meals/after_101.jpg",
    "initialWeightGrams": 650.0,
    "remainingWeightGrams": 45.0
  }
  ```
- **Backend Response Schema:**
  ```json
  {
    "success": true,
    "foodWasteAnalysis": {
      "wastePercentage": 6.9,
      "wasteScore": 93,
      "consumedGrams": 605.0,
      "classification": "EXCELLENT_MINIMAL_WASTE",
      "co2ImpactKg": 0.08,
      "sustainableDiningRewardPoints": 50
    }
  }
  ```

---

## 11. Priority 10: Gamification & Streaks

### 11.1 Component: Badges & Streaks Display
- **File:** `src/components/dashboard/student-dashboard.tsx`, `HealthScoreRing`
- **Current Data Source:** Hardcoded streaks and static badge icons
- **Target Backend Endpoints:**
  - Dashboard: `GET /gamification`
  - Unlock Badge: `POST /gamification/unlock`
- **Migration Complexity:** **LOW**
- **Backend Response Schema:**
  ```json
  {
    "success": true,
    "gamification": {
      "currentStreakDays": 12,
      "longestStreakDays": 18,
      "totalMealsLogged": 42,
      "adherenceScore": 91,
      "level": "Nutrition Master (Tier 3)",
      "badges": [
        {
          "key": "PROTEIN_CHAMPION",
          "title": "Protein Champion",
          "description": "Hit 100% daily protein target 5 days in a row",
          "isUnlocked": true,
          "unlockedAt": "2026-10-28T14:20:00Z"
        },
        {
          "key": "ZERO_WASTE_HERO",
          "title": "Zero Waste Pioneer",
          "description": "Maintained <5% tray food waste for 7 consecutive meals",
          "isUnlocked": true,
          "unlockedAt": "2026-10-29T20:10:00Z"
        }
      ]
    }
  }
  ```

---

## 12. Supporting Feature: AI Food Tray Scanning Pipeline

### 12.1 Component: `TrayScannerModal`
- **File:** `src/components/tray-uploader/tray-scanner-modal.tsx`
- **Current Data Source:** 
  - `DEMO_PRESET_TRAYS`
  - Calls internal Next.js route `/api/predict-food`
  - Uses client-side `menu-mapper.ts` & `tray-specs.ts`
- **Target Backend Endpoints:**
  1. Detect Pipeline: `POST /detect`
  2. Live Nutrition Recalculation: `POST /nutrition`
- **Migration Complexity:** **HIGH**
- **Payload (POST /detect):**
  - Accepts Multipart `FormData` (`file: File`, `mealType: 'LUNCH'`, `dayOfWeek: 'MONDAY'`)
  - OR JSON `{ "imageUrl": "...", "mealType": "LUNCH", "dayOfWeek": "MONDAY" }`
- **Backend Response Schema:**
  ```json
  {
    "success": true,
    "mealType": "LUNCH",
    "dayOfWeek": "MONDAY",
    "detections": [
      {
        "boxId": "box_1",
        "foodClass": "Jeera Rice",
        "confidence": 0.97,
        "coordinates": { "x": 14, "y": 30, "width": 40, "height": 48 },
        "estimatedWeightGrams": 180,
        "calories": 258,
        "protein": 5.0,
        "carbs": 50.4,
        "fat": 4.2,
        "fiber": 2.2
      }
    ],
    "totalNutrition": {
      "calories": 720,
      "protein": 32.5,
      "carbs": 95.0,
      "fat": 18.0,
      "fiber": 12.0
    },
    "mealScore": 88
  }
  ```
