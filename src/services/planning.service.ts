import { api } from './api';

export type PlanningEventType =
  | 'SKIP_BREAKFAST'
  | 'SKIP_LUNCH'
  | 'SKIP_DINNER'
  | 'FASTING_DAY'
  | 'RELIGIOUS_DAY'
  | 'PARTY_DAY'
  | 'OUTSIDE_FOOD'
  | 'TRAVEL_DAY'
  | 'EXAM_DAY'
  | 'GYM_DAY';

export interface DailyPlanResponse {
  success: boolean;
  message?: string;
  plan: {
    userId: string;
    date: string;
    dailyCalorieTarget: number;
    safetyFloorCalories: number;
    activeEvent: {
      eventType: PlanningEventType;
      metadata: Record<string, any>;
      declaredAt: string;
    } | null;
    mealTargets: Record<
      string,
      {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        skipped?: boolean;
        cappingApplied?: boolean;
        notes?: string;
      }
    >;
    tradeOffExplanation: string;
    planningNotes: string[];
    futureMenuRecommendations?: any[];
  };
}

export const PlanningService = {
  getTodayPlan: async (): Promise<DailyPlanResponse> => {
    const res = await api.get<DailyPlanResponse>('/planning/today');
    return res.data;
  },

  setPlanningEvent: async (
    eventType: PlanningEventType,
    metadata: Record<string, any> = {}
  ): Promise<DailyPlanResponse> => {
    const res = await api.post<DailyPlanResponse>('/planning/event', {
      eventType,
      metadata,
    });
    return res.data;
  },

  clearPlanningEvent: async (): Promise<DailyPlanResponse> => {
    const res = await api.post<DailyPlanResponse>('/planning/clear');
    return res.data;
  },
};

export default PlanningService;
