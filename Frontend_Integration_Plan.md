# HealthMate Frontend Integration Plan & Service Layer Architecture
**Lead Full-Stack Architecture Roadmap**  
**Platform:** HealthMate AI-Powered Nutrition Intelligence Platform (IIM Sambalpur)  
**Backend:** `http://localhost:5000` (Flask + SQLite/SQLAlchemy)  
**Frontend:** Next.js 15, TypeScript, Tailwind, Zustand  
**Date:** October 30, 2026  
**Document Version:** 1.0.0  

---

## 1. Architectural Principles

To ensure zero downtime, zero UI regression, and clean separation of concerns, the frontend migration adheres to three architectural tenets:
1. **Zero UI/UX Modification:** Existing layout grids, component structures, Tailwind styles, and Framer Motion animations remain untouched. Only data fetching hooks and state binders are swapped.
2. **Centralized Service Layer (`src/services/`):** No component or widget will call `fetch()` directly. All HTTP requests flow through strongly typed, single-responsibility services wrapping an Axios/Fetch client with automatic token injection and error handling.
3. **Graceful Fallback & Skeleton States:** During initial fetch or in the event of temporary network blips, components gracefully render existing skeleton loaders (`loading-skeletons.tsx`) without layout shifting or unhandled JavaScript exceptions.

---

## 2. Phased Integration Roadmap

```mermaid
graph TD
    subgraph Phase 1: Core Foundation
        P1_A[GET /health] --> P1_B[GET /profile]
        P1_B --> P1_C[GET /menu/today]
        P1_C --> P1_D[GET /recommendations]
    end

    subgraph Phase 2: Historical Telemetry & Pipeline
        P2_A[GET /history] --> P2_B[GET /future-menu]
        P2_B --> P2_C[POST /detect]
        P2_C --> P2_D[POST /nutrition]
    end

    subgraph Phase 3: Intelligent Services
        P3_A[POST /ai-coach] --> P3_B[POST /food-waste]
        P3_B --> P3_C[GET /gamification]
        P3_C --> P3_D[GET /analytics/*]
    end

    Phase 1 --> Phase 2 --> Phase 3
```

---

### Phase 1: Foundation Services (Sprint 1)
**Objective:** Establish authenticated session baseline and hydrate the core Dashboard and Profile with real database records.

#### 1. Endpoints to Connect:
- `GET /health` -> System health, database connection status, and AI engine status
- `GET /profile` & `POST /profile` -> Student biometric profile, targets, clinical conditions, allergies
- `GET /menu/today` & `GET /menu/day/<day>` -> Today's live IIM Sambalpur dining hall schedule
- `GET /recommendations` & `POST /recommendations/read/<id>` -> Personalized clinical and macro recommendations

#### 2. Components Updated:
- `src/components/dashboard/student-dashboard.tsx`
- `src/components/profile/profile-editor.tsx`
- `src/components/onboarding/onboarding-wizard.tsx`
- `src/components/widgets/todays-menu-widget.tsx`
- `src/components/widgets/recommendation-card.tsx`

#### 3. Verification Criteria:
- Dashboard greets logged-in student with real name and active profile goal (e.g., "FAT LOSS").
- Profile updates persist into SQLite `profiles` table.
- Today's menu matches `backend/database/menu_data.csv` for the current day.
- Recommendations accurately reflect user allergies and medical conditions.

---

### Phase 2: History, Detection & Future Planning (Sprint 2)
**Objective:** Replace simulated tray logs with historical SQLite records, wire the live YOLO detection pipeline, and enable proactive menu planning.

#### 1. Endpoints to Connect:
- `GET /history` & `POST /history` -> 30-day meal log history, daily totals, and manual meal logging
- `GET /future-menu` -> Tomorrow's dining strategy, calorie banking, and favorite food alerts
- `POST /detect` -> Multipart image upload to Flask YOLOv8 + segmentation + volume pipeline
- `POST /nutrition` -> Instant macro and calorie recalculation when user adjusts slider weights

#### 2. Components Updated:
- `src/app/page.tsx` (`mealHistory` state)
- `src/components/dashboard/student-dashboard.tsx` (Recent Tray Carousel)
- `src/components/insights/insights-view.tsx` (Replacing hardcoded persona text with `futureMenuIntelligence`)
- `src/components/tray-uploader/tray-scanner-modal.tsx` (Replacing `/api/predict-food` with `POST /detect`)

#### 3. Verification Criteria:
- Logged meals appear in the carousel with real photos, calories, and macros.
- AI Tray Scanner sends actual camera/upload photos to Flask, receiving bounding boxes and volume in grams.
- Future menu intelligence correctly identifies tomorrow's menu items from SQLite.

---

### Phase 3: AI Intelligence, Waste & Gamification (Sprint 3)
**Objective:** Connect the conversational AI Nutrition Coach, pre/post tray food waste estimation, achievement badges, and long-term health scoring.

#### 1. Endpoints to Connect:
- `POST /ai-coach` & `GET /ai-coach/history` -> Interactive conversational AI assistant
- `POST /food-waste` & `GET /food-waste` -> Before/after meal comparison and waste score
- `GET /gamification` & `POST /gamification/unlock` -> Consecutive streaks and badges
- `GET /analytics/health-score` -> Dynamic health score, nutrition score, subscores, and improvement suggestions
- `GET /analytics/hydration` & `POST /analytics/hydration` -> Persistent fluid tracking
- `GET /analytics/photo-timeline` -> Photo gallery of logged trays

#### 2. Components Updated:
- `src/components/widgets/hydration-tracker.tsx`
- `src/components/widgets/health-score-ring.tsx`
- `src/components/analytics/analytics-view.tsx`
- `src/components/analytics/calorie-chart.tsx`
- `src/components/analytics/macro-breakdown-chart.tsx`
- `src/components/reports/report-generator.tsx`
- `src/components/admin/admin-dashboard-view.tsx`

#### 3. Verification Criteria:
- Fluid logging persists across page reloads.
- Health Score ring reflects real algorithm calculations from `HealthScoreEngine`.
- Calorie and Macro charts plot real database timestamps rather than static 7-day mock arrays.
- AI Coach responds with context-aware answers tailored to the student's profile.

---

## 3. Deliverable 4: API Service Layer Architecture

The service layer is structured under `src/services/` using a clean, strongly typed, modular design.

### Directory Structure:
```
src/services/
├── api.ts                     # Core Axios HTTP client with interceptors
├── health.service.ts          # /health & /analytics/health-score
├── profile.service.ts         # /profile (biometrics, conditions, allergies)
├── menu.service.ts            # /menu/today, /menu/day/<day>, /menu
├── recommendation.service.ts  # /recommendations, /recommendations/read
├── history.service.ts         # /history (meal logs, daily totals)
├── detect.service.ts          # /detect (YOLO tray AI pipeline)
├── nutrition.service.ts       # /nutrition (macro and dish recalculation)
├── coach.service.ts           # /ai-coach (chat & history)
├── future-menu.service.ts     # /future-menu (proactive planning)
├── analytics.service.ts       # /analytics (hydration, sleep, photo timeline)
├── food-waste.service.ts      # /food-waste (pre/post tray comparison)
└── gamification.service.ts    # /gamification (streaks & badges)
```

---

### 3.1 Core API Client (`src/services/api.ts`)
```typescript
import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';

const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export class ApiClient {
  private instance: AxiosInstance;

  constructor() {
    this.instance = axios.create({
      baseURL: BACKEND_BASE_URL,
      timeout: 30000, // 30s for YOLO/depth pipeline
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request Interceptor: Attach JWT Bearer Token if available
    this.instance.interceptors.request.use(
      (config) => {
        if (typeof window !== 'undefined') {
          const token = localStorage.getItem('healthmate_token');
          if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response Interceptor: Format errors and handle 401
    this.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error) => {
        if (error.response?.status === 401 && typeof window !== 'undefined') {
          // Token expired or invalid
          console.warn('Session expired or unauthorized. Falling back to demo user.');
        }
        return Promise.reject(error);
      }
    );
  }

  public get<T>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.instance.get<T>(url, config);
  }

  public post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.instance.post<T>(url, data, config);
  }

  public put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.instance.put<T>(url, data, config);
  }

  public delete<T>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.instance.delete<T>(url, config);
  }
}

export const api = new ApiClient();
```

---

### 3.2 Service Implementation Contracts

#### 1. `profile.service.ts`
```typescript
import { api } from './api';
import { Profile, User } from '@/lib/types';

export interface UpdateProfilePayload {
  age?: number;
  gender?: string;
  height?: number;
  weight?: number;
  activity_level?: string;
  goal_type?: string;
  diet_preference?: string;
  water_intake_target?: number;
  sleep_duration?: number;
  conditions?: string[];
  allergies?: string[];
}

export interface ProfileResponse {
  success: boolean;
  user: User;
  profile: Profile;
}

export const ProfileService = {
  getProfile: async (): Promise<ProfileResponse> => {
    const res = await api.get<ProfileResponse>('/profile');
    return res.data;
  },

  updateProfile: async (payload: UpdateProfilePayload): Promise<ProfileResponse> => {
    const res = await api.post<ProfileResponse>('/profile', payload);
    return res.data;
  },
};
```

#### 2. `menu.service.ts`
```typescript
import { api } from './api';
import { MealType } from '@/lib/types';

export interface TodayMenuResponse {
  success: boolean;
  dayOfWeek: string;
  date: string;
  menuCycle: string;
  meals: Array<{
    id: string;
    mealType: MealType;
    startTime: string;
    endTime: string;
    items: Array<{
      foodItem: {
        id: string;
        name: string;
        category: string;
        calories: number;
        protein: number;
        carbohydrates: number;
        fat: number;
        fiber: number;
      };
      isOptional: boolean;
    }>;
  }>;
}

export const MenuService = {
  getTodayMenu: async (): Promise<TodayMenuResponse> => {
    const res = await api.get<TodayMenuResponse>('/menu/today');
    return res.data;
  },

  getMenuByDay: async (dayOfWeek: string): Promise<TodayMenuResponse> => {
    const res = await api.get<TodayMenuResponse>(`/menu/day/${dayOfWeek.toUpperCase()}`);
    return res.data;
  },

  getFullMonthlyMenu: async () => {
    const res = await api.get('/menu');
    return res.data;
  },
};
```

#### 3. `recommendation.service.ts`
```typescript
import { api } from './api';
import { RecommendationItem } from '@/lib/types';

export interface RecommendationsResponse {
  success: boolean;
  userId: string;
  recommendations: RecommendationItem[];
}

export const RecommendationService = {
  getRecommendations: async (): Promise<RecommendationsResponse> => {
    const res = await api.get<RecommendationsResponse>('/recommendations');
    return res.data;
  },

  markAsRead: async (recId: string): Promise<{ success: boolean }> => {
    const res = await api.post<{ success: boolean }>(`/recommendations/read/${recId}`);
    return res.data;
  },
};
```

#### 4. `history.service.ts`
```typescript
import { api } from './api';
import { MealUploadRecord } from '@/lib/types';

export interface HistoryResponse {
  success: boolean;
  userId: string;
  history: {
    days: number;
    totalMealsLogged: number;
    rollingAverages: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    };
    todayTotals: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
    };
    dailyRecords: Array<{
      date: string;
      dayOfWeek: string;
      totalCalories: number;
      totalProtein: number;
      totalCarbs: number;
      totalFat: number;
      totalFiber: number;
      meals: MealUploadRecord[];
    }>;
  };
}

export const HistoryService = {
  getMealHistory: async (days: number = 30): Promise<HistoryResponse> => {
    const res = await api.get<HistoryResponse>(`/history?days=${days}`);
    return res.data;
  },

  logManualMeal: async (payload: {
    mealType: string;
    notes?: string;
    items: Array<{ foodName: string; quantity: number }>;
  }) => {
    const res = await api.post('/history', payload);
    return res.data;
  },
};
```

#### 5. `detect.service.ts`
```typescript
import { api } from './api';

export interface FoodDetectionResult {
  boxId: string;
  foodClass: string;
  confidence: number;
  coordinates: { x: number; y: number; width: number; height: number };
  estimatedWeightGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface DetectionResponse {
  success: boolean;
  mealType: string;
  dayOfWeek: string;
  detections: FoodDetectionResult[];
  totalNutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  mealScore: number;
}

export const DetectService = {
  analyzeTrayImage: async (formDataOrJson: FormData | object): Promise<DetectionResponse> => {
    const isFormData = formDataOrJson instanceof FormData;
    const res = await api.post<DetectionResponse>('/detect', formDataOrJson, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return res.data;
  },
};
```

#### 6. `nutrition.service.ts`
```typescript
import { api } from './api';

export const NutritionService = {
  calculateDishNutrition: async (foodName: string, quantityGrams: number) => {
    const res = await api.post('/nutrition', {
      food_name: foodName,
      quantity: quantityGrams,
    });
    return res.data;
  },

  calculateTrayNutrition: async (items: Array<{ food_name: string; quantity: number }>) => {
    const res = await api.post('/nutrition', { items });
    return res.data;
  },
};
```

#### 7. `coach.service.ts`
```typescript
import { api } from './api';

export interface ChatMessageRecord {
  id: string;
  sender: 'USER' | 'COACH';
  message: string;
  timestamp: string;
}

export const CoachService = {
  askCoach: async (question: string): Promise<{ success: boolean; answer: string }> => {
    const res = await api.post<{ success: boolean; answer: string }>('/ai-coach', {
      message: question,
    });
    return res.data;
  },

  getChatHistory: async (): Promise<{ success: boolean; history: ChatMessageRecord[] }> => {
    const res = await api.get<{ success: boolean; history: ChatMessageRecord[] }>('/ai-coach/history');
    return res.data;
  },
};
```

#### 8. `future-menu.service.ts`
```typescript
import { api } from './api';

export interface FutureMenuIntelligence {
  targetDay: string;
  proactiveStrategies: string[];
  calorieBanking: {
    status: string;
    recommendedBankingKcal: number;
  };
  favoriteDishesScheduled: string[];
  alerts: Array<{ type: string; message: string }>;
}

export const FutureMenuService = {
  getFutureMenuStrategy: async (targetDay?: string): Promise<{ success: boolean; futureMenuIntelligence: FutureMenuIntelligence }> => {
    const url = targetDay ? `/future-menu?day=${targetDay}` : '/future-menu';
    const res = await api.get<{ success: boolean; futureMenuIntelligence: FutureMenuIntelligence }>(url);
    return res.data;
  },
};
```

#### 9. `analytics.service.ts`
```typescript
import { api } from './api';

export const AnalyticsService = {
  getHealthScore: async (dateStr?: string) => {
    const url = dateStr ? `/analytics/health-score?date=${dateStr}` : '/analytics/health-score';
    const res = await api.get(url);
    return res.data;
  },

  getHydration: async (dateStr?: string) => {
    const url = dateStr ? `/analytics/hydration?date=${dateStr}` : '/analytics/hydration';
    const res = await api.get(url);
    return res.data;
  },

  logHydration: async (amountMl: number, dateStr?: string) => {
    const res = await api.post('/analytics/hydration', {
      amount_ml: amountMl,
      date: dateStr || new Date().toISOString().split('T')[0],
    });
    return res.data;
  },

  getPhotoTimeline: async () => {
    const res = await api.get('/analytics/photo-timeline');
    return res.data;
  },
};
```

#### 10. `food-waste.service.ts`
```typescript
import { api } from './api';

export interface FoodWastePayload {
  mealHistoryId?: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  initialWeightGrams: number;
  remainingWeightGrams: number;
}

export const FoodWasteService = {
  analyzeWaste: async (payload: FoodWastePayload) => {
    const res = await api.post('/food-waste', payload);
    return res.data;
  },

  getWasteHistory: async () => {
    const res = await api.get('/food-waste');
    return res.data;
  },
};
```

#### 11. `gamification.service.ts`
```typescript
import { api } from './api';

export const GamificationService = {
  getGamificationData: async () => {
    const res = await api.get('/gamification');
    return res.data;
  },

  unlockBadge: async (badgeKey: string) => {
    const res = await api.post('/gamification/unlock', { badgeKey });
    return res.data;
  },
};
```

---

## 4. Environment & Session Token Management

1. **Environment Variable Configuration:**
   In `.env` or `.env.local`:
   ```bash
   NEXT_PUBLIC_API_URL=http://localhost:5000
   ```

2. **Session Persistence in Zustand (`src/lib/store.ts`):**
   - When authenticating via `/api/auth/verify-otp` or using `switchPersona`, store the JWT token in `localStorage.setItem('healthmate_token', token)`.
   - The `ApiClient` request interceptor automatically extracts `healthmate_token` and sets `Authorization: Bearer <token>`.
   - When no token is present, the Flask backend's `optional_jwt` middleware gracefully falls back to the default demo user `bsdsai25alsriy@iimsambalpur.ac.in`.
