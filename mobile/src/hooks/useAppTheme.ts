import { useColorScheme } from 'nativewind';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import { saveStoredTheme, setThemeMode, type ThemeMode } from '../store/uiSlice';

export interface AppThemeColors {
  isDark: boolean;
  bg: string;
  card: string;
  border: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  brand: string;
  danger: string;
  warning: string;
  info: string;
}

export function useAppTheme(): {
  mode: ThemeMode;
  colors: AppThemeColors;
  switchTheme: (next: ThemeMode) => void;
} {
  const dispatch = useDispatch<AppDispatch>();
  const mode = useSelector((state: RootState) => state.ui.themeMode);
  const { setColorScheme } = useColorScheme();
  const isDark = mode === 'dark';

  function switchTheme(next: ThemeMode): void {
    dispatch(setThemeMode(next));
    setColorScheme(next);
    void saveStoredTheme(next);
  }

  return {
    mode,
    switchTheme,
    colors: {
      isDark,
      bg: isDark ? '#020617' : '#F8FAFC',
      card: isDark ? '#0F172A' : '#FFFFFF',
      border: isDark ? '#1E293B' : '#E2E8F0',
      ink: isDark ? '#F8FAFC' : '#0F172A',
      inkSecondary: isDark ? '#CBD5E1' : '#475569',
      inkMuted: isDark ? '#94A3B8' : '#64748B',
      brand: isDark ? '#10B981' : '#059669',
      danger: '#EF4444',
      warning: '#F59E0B',
      info: '#3B82F6',
    },
  };
}
