import { Dimensions } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import {
  startThemeTransition,
  type ThemeMode,
  type ThemeOrigin,
} from '../store/uiSlice';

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
  switchTheme: (next: ThemeMode, origin?: ThemeOrigin) => void;
} {
  const dispatch = useDispatch<AppDispatch>();
  const mode = useSelector((state: RootState) => state.ui.themeMode);
  const isDark = mode === 'dark';

  function switchTheme(next: ThemeMode, origin?: ThemeOrigin): void {
    if (next === mode) {
      return;
    }
    const { width } = Dimensions.get('window');
    dispatch(
      startThemeTransition({
        target: next,
        x: origin?.x ?? width - 110,
        y: origin?.y ?? 64,
      })
    );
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
