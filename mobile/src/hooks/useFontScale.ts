import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import {
  FONT_SCALE_MULTIPLIERS,
  saveStoredFontScale,
  setFontScale,
  type FontScalePreset,
} from '../store/uiSlice';

export function useFontScale(): {
  preset: FontScalePreset;
  multiplier: number;
  fs: (basePx: number) => number;
  updateFontScale: (next: FontScalePreset) => void;
} {
  const dispatch = useDispatch<AppDispatch>();
  const preset = useSelector((state: RootState) => state.ui.fontScale);
  const multiplier = FONT_SCALE_MULTIPLIERS[preset];

  function fs(basePx: number): number {
    return Math.round(basePx * multiplier);
  }

  function updateFontScale(next: FontScalePreset): void {
    dispatch(setFontScale(next));
    void saveStoredFontScale(next);
  }

  return { preset, multiplier, fs, updateFontScale };
}
