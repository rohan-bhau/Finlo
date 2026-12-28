import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'finlo_theme_mode';

export async function loadStoredTheme(): Promise<ThemeMode> {
  try {
    if (Platform.OS === 'web') {
      const val = typeof window !== 'undefined' ? window.localStorage.getItem(THEME_STORAGE_KEY) : null;
      return val === 'dark' ? 'dark' : 'light';
    }
    const val = await SecureStore.getItemAsync(THEME_STORAGE_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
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

interface UiState {
  themeMode: ThemeMode;
  isDrawerOpen: boolean;
  isNotificationsOpen: boolean;
}

const initialState: UiState = {
  themeMode: 'light',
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
    toggleThemeMode(state) {
      state.themeMode = state.themeMode === 'dark' ? 'light' : 'dark';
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
  toggleThemeMode,
  openDrawer,
  closeDrawer,
  openNotifications,
  closeNotifications,
} = uiSlice.actions;

export const uiReducer = uiSlice.reducer;
