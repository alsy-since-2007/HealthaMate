import { isAxiosError } from 'axios';
import { api } from './api';
import { Profile, User } from '../lib/types';
import { useAppStore } from '../lib/store';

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

export class ProfileServiceError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string,
    public readonly originalError?: unknown,
  ) {
    super(message);
    this.name = 'ProfileServiceError';
  }
}

const profileRequest = async (method: 'GET' | 'POST', payload?: UpdateProfilePayload) => {
  const sessionToken = useAppStore.getState().sessionToken
    || (typeof window !== 'undefined' ? window.localStorage.getItem('healthmate_token') : null);
  const config = sessionToken
    ? { baseURL: '', headers: { Authorization: `Bearer ${sessionToken}` } }
    : { baseURL: '' };

  try {
    return method === 'GET'
      ? await api.get<ProfileResponse>('/api/profile', config)
      : await api.post<ProfileResponse>('/api/profile', payload, config);
  } catch (error: unknown) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    const code = isAxiosError(error) ? error.code : undefined;
    const responseData: unknown = isAxiosError(error) ? error.response?.data : undefined;
    const responseMessage = responseData && typeof responseData === 'object'
      ? ('error' in responseData && typeof responseData.error === 'string'
        ? responseData.error
        : 'message' in responseData && typeof responseData.message === 'string'
          ? responseData.message
          : undefined)
      : undefined;

    let message = responseMessage || (error instanceof Error ? error.message : 'Unknown profile request error.');
    if (status === 401) {
      message = 'Your session is missing, expired, or invalid. Sign in again to load your profile.';
    } else if (status === 403) {
      message = 'You do not have permission to access this profile.';
    } else if (status === 404) {
      message = 'The profile service endpoint was not found. Check the configured backend URL.';
    } else if (status && status >= 500) {
      message = 'The profile service encountered an error. Please try again later.';
    } else if (!status) {
      message = 'The profile service could not be reached. Check the backend URL and network connection.';
    }

    console.error('[ProfileService] Profile request failed:', {
      method,
      endpoint: '/api/profile',
      status: status ?? null,
      code: code ?? null,
      hasSessionToken: Boolean(sessionToken),
      message,
    });
    throw new ProfileServiceError(message, status, code, error);
  }
};

export const ProfileService = {
  getProfile: async (): Promise<ProfileResponse> => {
    const res = await profileRequest('GET');
    return res.data;
  },

  updateProfile: async (payload: UpdateProfilePayload): Promise<ProfileResponse> => {
    const res = await profileRequest('POST', payload);
    return res.data;
  },
};

export default ProfileService;
