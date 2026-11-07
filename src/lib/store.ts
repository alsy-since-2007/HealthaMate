import { create } from 'zustand';
import { User, Profile, MealUploadRecord, DetectedFoodPrediction, ConsentPreferences } from './types';

export type ViewStage = 'landing' | 'login' | 'signup' | 'onboarding' | 'app';

const STORAGE_KEYS = {
  token: 'healthmate_token',
  user: 'healthmate_user',
  viewStage: 'healthmate_view_stage',
};

const defaultConsent: ConsentPreferences = {
  essential: true,
  analytics: true,
  personalization: true,
  updatedAt: '1970-01-01T00:00:00.000Z'
};

const readStorageItem = <T>(key: string, fallback: T): T => {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = localStorage.getItem(key);
    if (!value || value === 'undefined') return fallback;
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

const readPlainString = (key: string, fallback: string | null): string | null => {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = localStorage.getItem(key);
    if (!value || value === 'undefined') return fallback;
    return value;
  } catch {
    return fallback;
  }
};

const getPersistedViewStage = (): ViewStage => {
  if (typeof window === 'undefined') return 'landing';
  const savedStage = localStorage.getItem(STORAGE_KEYS.viewStage);
  if (!savedStage || savedStage === 'undefined') return 'landing';
  const parsed = JSON.parse(savedStage) as ViewStage;
  return parsed && ['landing', 'login', 'signup', 'onboarding', 'app'].includes(parsed) ? parsed : 'landing';
};

interface AppState {
  viewStage: ViewStage;
  setViewStage: (stage: ViewStage) => void;
  currentUser: User | null;
  sessionToken: string | null;
  isAuthenticated: boolean;
  setCurrentUser: (user: User | null, token?: string) => void;
  updateCurrentUserProfile: (profile: Profile) => void;
  logout: () => void;
  hydrate: () => void;
  activePersonaId: 'alsy' | 'priya' | 'rahul' | 'admin';
  switchPersona: (personaId: 'alsy' | 'priya' | 'rahul' | 'admin') => void;
  viewMode: 'desktop' | 'mobile';
  setViewMode: (mode: 'desktop' | 'mobile') => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  hasSeenSplash: boolean;
  setHasSeenSplash: (seen: boolean) => void;
  activeTrayImage: string | null;
  detectedPredictions: DetectedFoodPrediction[];
  selectedMealType: 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER';
  setActiveTrayImage: (img: string | null) => void;
  setDetectedPredictions: (preds: DetectedFoodPrediction[]) => void;
  setSelectedMealType: (type: 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER') => void;
  clearActiveTray: () => void;
  hydrationLoggedMl: number;
  addHydration: (amountMl: number) => void;
  resetHydration: () => void;
  consent: ConsentPreferences | null;
  setConsent: (consent: ConsentPreferences) => void;
  unreadNotifications: number;
  decrementUnread: () => void;
  setUnreadNotifications: (count: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  viewStage: 'landing',
  setViewStage: (viewStage) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.viewStage, JSON.stringify(viewStage));
    }
    set({ viewStage });
  },

  currentUser: null,
  sessionToken: null,
  isAuthenticated: false,
  setCurrentUser: (user, token) => {
    const nextToken = token || null;
    if (typeof window !== 'undefined') {
      if (nextToken) {
        localStorage.setItem(STORAGE_KEYS.token, nextToken);
      } else {
        localStorage.removeItem(STORAGE_KEYS.token);
      }
      if (user) {
        localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
      } else {
        localStorage.removeItem(STORAGE_KEYS.user);
      }
      localStorage.setItem(STORAGE_KEYS.viewStage, JSON.stringify(user ? 'app' : 'landing'));
    }
    set({
      currentUser: user,
      sessionToken: nextToken,
      isAuthenticated: !!user && !!nextToken,
      viewStage: user && nextToken ? 'app' : 'landing'
    });
  },

  updateCurrentUserProfile: (profile) =>
    set((state) => ({
      currentUser: state.currentUser ? { ...state.currentUser, profile } : null
    })),

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.token);
      localStorage.removeItem(STORAGE_KEYS.user);
      localStorage.removeItem(STORAGE_KEYS.viewStage);
    }
    set({
      currentUser: null,
      sessionToken: null,
      isAuthenticated: false,
      viewStage: 'landing'
    });
  },

  hydrate: () => {
    if (typeof window === 'undefined') return;

    const persistedUser = readStorageItem<User | null>(STORAGE_KEYS.user, null);
    const persistedToken = readPlainString(STORAGE_KEYS.token, null);
    const savedStage = getPersistedViewStage();
    const hasPersistedSession = !!persistedUser && !!persistedToken;
    const persistedStage = hasPersistedSession
      ? 'app'
      : savedStage === 'login' || savedStage === 'signup'
        ? savedStage
        : 'landing';

    set({
      viewStage: persistedStage,
      currentUser: persistedUser,
      sessionToken: persistedToken,
      isAuthenticated: !!persistedToken && !!persistedUser,
      consent: readStorageItem<ConsentPreferences | null>('healthmate_consent', defaultConsent),
      hydrationLoggedMl: readStorageItem<number>('healthmate_hydration_ml', 2300),
      unreadNotifications: readStorageItem<number>('healthmate_unread_notifications', 3),
      activePersonaId: 'alsy'
    });
  },

  activePersonaId: 'alsy',
  switchPersona: (personaId) => {
    set({ activePersonaId: personaId });
  },

  viewMode: 'desktop',
  setViewMode: (viewMode) => set({ viewMode }),

  theme: 'dark',
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  setTheme: (theme) => set({ theme }),

  hasSeenSplash: false,
  setHasSeenSplash: (hasSeenSplash) => set({ hasSeenSplash }),

  activeTrayImage: null,
  detectedPredictions: [],
  selectedMealType: 'LUNCH',
  setActiveTrayImage: (activeTrayImage) => set({ activeTrayImage }),
  setDetectedPredictions: (detectedPredictions) => set({ detectedPredictions }),
  setSelectedMealType: (selectedMealType) => set({ selectedMealType }),
  clearActiveTray: () => set({ activeTrayImage: null, detectedPredictions: [] }),

  hydrationLoggedMl: 2300,
  addHydration: (amountMl) =>
    set((state) => ({ hydrationLoggedMl: state.hydrationLoggedMl + amountMl })),
  resetHydration: () => set({ hydrationLoggedMl: 0 }),

  consent: defaultConsent,
  setConsent: (consent) => set({ consent }),

  unreadNotifications: 3,
  decrementUnread: () =>
    set((state) => ({ unreadNotifications: Math.max(0, state.unreadNotifications - 1) })),
  setUnreadNotifications: (unreadNotifications) => set({ unreadNotifications })
}));
