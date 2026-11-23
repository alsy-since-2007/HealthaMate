import { api } from './api';

export interface HealthCheckResponse {
  status: string;
  database: string;
  yolo_model?: string;
  nutrition_db?: number;
  endpoints?: string[];
}

export interface HealthScoreSubscores {
  calorieAdherence: number;
  proteinGoal: number;
  macroBalance: number;
  mealQuality: number;
  hydrationAdherence: number;
}

export interface HealthScoreData {
  overallScore: number;
  grade?: string;
  subScores?: Partial<HealthScoreSubscores> | null;
  subscores?: {
    calories?: number | null;
    protein?: number | null;
    fiber?: number | null;
    diversity?: number | null;
    timing?: number | null;
    hydration?: number | null;
    goalAlignment?: number | null;
  } | null;
  cohortComparison?: string;
  improvementSuggestions?: string[];
  date?: string;
  scoreType?: 'profile' | 'daily';
}

export interface HealthScoreResponse {
  success: boolean;
  healthScore: HealthScoreData | null;
  message?: string;
}

export const HealthService = {
  getSystemHealth: async (): Promise<HealthCheckResponse> => {
    const res = await api.get<HealthCheckResponse>('/health');
    return res.data;
  },

  getHealthScore: async (dateStr?: string): Promise<HealthScoreResponse> => {
    const url = dateStr ? `/analytics/health-score?date=${dateStr}` : '/analytics/health-score';
    const res = await api.get<HealthScoreResponse>(url);
    return res.data;
  },
};

export default HealthService;
