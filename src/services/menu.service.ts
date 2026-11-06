import { api } from './api';
import { DayOfWeek, MealType, MonthlyMenu } from '@/lib/types';

export interface TodayMenuResponse {
  success: boolean;
  dayOfWeek: DayOfWeek;
  date: string;
  menuCycle: string;
  meals: Array<{
    id: string;
    mealType: MealType;
    startTime: string;
    endTime: string;
    items: Array<{
      id: string;
      foodItemId: string;
      foodItem: {
        id: string;
        name: string;
        category: any;
        dietType: any;
        servingSize: number;
        servingUnit: string;
        calories: number;
        protein: number;
        carbohydrates: number;
        fat: number;
        fiber: number;
        description?: string;
      };
      category: string;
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

  getFullMonthlyMenu: async (): Promise<{ success: boolean; menu: MonthlyMenu }> => {
    const res = await api.get<{ success: boolean; menu: MonthlyMenu }>('/menu');
    return res.data;
  },
};

export default MenuService;
