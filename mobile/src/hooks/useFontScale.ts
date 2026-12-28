import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import {
  clampFontScale,
  saveStoredFontScale,
  setFontScale,
} from '../store/uiSlice';

export function useFontScale(): {
  multiplier: number;
  fs: (basePx: number) => number;
  updateFontScale: (next: number) => void;
} {
  const dispatch = useDispatch<AppDispatch>();
  const multiplier = useSelector((state: RootState) => state.ui.fontScale);

  function fs(basePx: number): number {
    return Math.round(basePx * multiplier);
  }

  function updateFontScale(next: number): void {
    const safe = clampFontScale(next);
    dispatch(setFontScale(safe));
    void saveStoredFontScale(safe);
  }

  return { multiplier, fs, updateFontScale };
}
