import { api } from './api';
import { RecommendationItem } from '@/lib/types';

export interface RecommendationsResponse {
  success: boolean;
  userId?: string;
  recommendations: RecommendationItem[];
}

export const RecommendationService = {
  getRecommendations: async (): Promise<RecommendationsResponse> => {
    const res = await api.get<RecommendationsResponse>('/recommendations');
    return res.data;
  },

  markAsRead: async (recId: string): Promise<{ success: boolean; message: string }> => {
    const res = await api.post<{ success: boolean; message: string }>(`/recommendations/read/${recId}`);
    return res.data;
  },
};

export default RecommendationService;
