import { api } from './api';
import { MealUploadRecord } from '@/lib/types';

export interface DailyHistoryRecord {
  date: string;
  dayOfWeek: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  meals: MealUploadRecord[];
}

export interface HistoricalAnalysisData {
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
  dailyRecords: DailyHistoryRecord[];
}

export interface HistoryResponse {
  success: boolean;
  userId: string;
  history: HistoricalAnalysisData;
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
  }): Promise<{ success: boolean; message: string; meal: any }> => {
    const res = await api.post<{ success: boolean; message: string; meal: any }>('/history', payload);
    return res.data;
  },
};

export default HistoryService;
