import { api } from './api';

export interface ChatMessage {
  id: string;
  sender: 'USER' | 'ASSISTANT' | 'SYSTEM';
  message: string;
  timestamp: string;
  contextMetadata?: Record<string, any>;
}

export interface CoachResponse {
  success: boolean;
  answer: string;
}

export interface CoachHistoryResponse {
  success: boolean;
  history: ChatMessage[];
}

export const CoachService = {
  askCoach: async (message: string): Promise<CoachResponse> => {
    const res = await api.post<CoachResponse>('/ai-coach', { message });
    return res.data;
  },

  getHistory: async (): Promise<CoachHistoryResponse> => {
    const res = await api.get<CoachHistoryResponse>('/ai-coach/history');
    return res.data;
  },
};

export default CoachService;
