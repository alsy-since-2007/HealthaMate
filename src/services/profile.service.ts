import { api } from './api';
import { Profile, User } from '@/lib/types';

export interface UpdateProfilePayload {
  age?: number;
  gender?: string;
  height?: number;
  weight?: number;
  activityLevel?: string;
  goalType?: string;
  completeOnboarding?: boolean;
  dietPreference?: string;
  religiousPreference?: string;
  waterIntakeTarget?: number;
  sleepDuration?: number;
  conditions?: Array<{ id?: string; name: string } | string>;
  allergies?: Array<{ id?: string; name: string } | string>;
  favoriteFoods?: Array<{ foodName: string } | string>;
  dislikedFoods?: Array<{ foodName: string } | string>;
}

export interface ProfileResponse {
  success: boolean;
  user?: User;
  profile: Profile;
  message?: string;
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

export default ProfileService;
