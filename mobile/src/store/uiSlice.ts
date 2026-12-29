import { Appearance, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ThemeMode = 'light' | 'dark';

export interface ThemeOrigin {
  x: number;
  y: number;
}

export interface PendingThemeTransition {
  id: number;
  target: ThemeMode;
  x: number;
  y: number;
}

export const MIN_FONT_SCALE = 0.85;
export const MAX_FONT_SCALE = 1.3;

const THEME_STORAGE_KEY = 'finlo_theme_mode';
const FONT_SCALE_STORAGE_KEY = 'finlo_font_scale_num';

let nextTransitionId = 1;

export function clampFontScale(value: number): number {
  const clamped = Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, value));
  return Math.round(clamped * 20) / 20;
}

export function detectDeviceTheme(): ThemeMode {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
    } catch {
      return 'light';
    }
    return 'light';
  }
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export async function loadStoredTheme(): Promise<ThemeMode> {
  try {
    const val =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(THEME_STORAGE_KEY)
          : null
        : await SecureStore.getItemAsync(THEME_STORAGE_KEY);
    if (val === 'dark' || val === 'light') {
      return val;
    }
    // No manual preference saved yet: follow device system theme
    return detectDeviceTheme();
  } catch {
    return detectDeviceTheme();
  }
}

export async function saveStoredTheme(mode: ThemeMode): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      }
      return;
    }
    await SecureStore.setItemAsync(THEME_STORAGE_KEY, mode);
  } catch {
    // Non-fatal storage error
  }
}

export async function loadStoredFontScale(): Promise<number> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(FONT_SCALE_STORAGE_KEY)
          : null
        : await SecureStore.getItemAsync(FONT_SCALE_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed)) {
      return clampFontScale(parsed);
    }
    return 1;
  } catch {
    return 1;
  }
}

export async function saveStoredFontScale(scale: number): Promise<void> {
  const serialized = String(clampFontScale(scale));
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, serialized);
      }
      return;
    }
    await SecureStore.setItemAsync(FONT_SCALE_STORAGE_KEY, serialized);
  } catch {
    // Non-fatal storage error
  }
}

interface UiState {
  themeMode: ThemeMode;
  pendingThemeTransition: PendingThemeTransition | null;
  fontScale: number;
  isDrawerOpen: boolean;
  isNotificationsOpen: boolean;
}

const initialState: UiState = {
  themeMode: 'light',
  pendingThemeTransition: null,
  fontScale: 1,
  isDrawerOpen: false,
  isNotificationsOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setThemeMode(state, action: PayloadAction<ThemeMode>) {
      state.themeMode = action.payload;
    },
    startThemeTransition(
      state,
      action: PayloadAction<{ target: ThemeMode; x: number; y: number }>
    ) {
      state.pendingThemeTransition = {
        id: nextTransitionId++,
        target: action.payload.target,
        x: action.payload.x,
        y: action.payload.y,
      };
    },
    finishThemeTransition(state, action: PayloadAction<number>) {
      if (state.pendingThemeTransition?.id === action.payload) {
        state.pendingThemeTransition = null;
      }
    },
    setFontScale(state, action: PayloadAction<number>) {
      state.fontScale = clampFontScale(action.payload);
    },
    openDrawer(state) {
      state.isDrawerOpen = true;
    },
    closeDrawer(state) {
      state.isDrawerOpen = false;
    },
    openNotifications(state) {
      state.isNotificationsOpen = true;
    },
    closeNotifications(state) {
      state.isNotificationsOpen = false;
    },
  },
});

export const {
  setThemeMode,
  startThemeTransition,
  finishThemeTransition,
  setFontScale,
  openDrawer,
  closeDrawer,
  openNotifications,
  closeNotifications,
} = uiSlice.actions;

export const uiReducer = uiSlice.reducer;
