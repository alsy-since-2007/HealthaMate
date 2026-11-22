import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { api } from './api';
import { ProfileService, ProfileResponse } from './profile.service';
import { useAppStore } from '../lib/store';

vi.mock('./api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../lib/store', () => ({
  useAppStore: {
    getState: vi.fn(),
  },
}));

describe('ProfileService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('sends the active session token to the profile endpoint', async () => {
    vi.mocked(useAppStore.getState).mockReturnValue({ sessionToken: 'active-session-token' } as ReturnType<typeof useAppStore.getState>);
    const response: ProfileResponse = {
      success: true,
      profile: {} as ProfileResponse['profile'],
    };
    vi.mocked(api.get).mockResolvedValue({ data: response } as Awaited<ReturnType<typeof api.get>>);

    await expect(ProfileService.getProfile()).resolves.toEqual(response);
    expect(api.get).toHaveBeenCalledWith('/api/profile', {
      baseURL: '',
      headers: { Authorization: 'Bearer active-session-token' },
    });
  });

  it('uses the profile proxy for updates as well as reads', async () => {
    vi.mocked(useAppStore.getState).mockReturnValue({ sessionToken: 'active-session-token' } as ReturnType<typeof useAppStore.getState>);
    const payload = { age: 22 };
    vi.mocked(api.post).mockResolvedValue({ data: { success: true } } as Awaited<ReturnType<typeof api.post>>);

    await ProfileService.updateProfile(payload);

    expect(api.post).toHaveBeenCalledWith('/api/profile', payload, {
      baseURL: '',
      headers: { Authorization: 'Bearer active-session-token' },
    });
  });

  it('surfaces a clear authentication error for an unauthorized profile response', async () => {
    vi.mocked(useAppStore.getState).mockReturnValue({ sessionToken: 'expired-session-token' } as ReturnType<typeof useAppStore.getState>);
    const error = new AxiosError('Request failed with status code 401');
    error.response = {
      status: 401,
      statusText: 'Unauthorized',
      data: { success: false, error: 'Authentication required' },
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
    };
    vi.mocked(api.get).mockRejectedValue(error);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(ProfileService.getProfile()).rejects.toMatchObject({
      name: 'ProfileServiceError',
      status: 401,
      message: 'Your session is missing, expired, or invalid. Sign in again to load your profile.',
    });
  });
});
