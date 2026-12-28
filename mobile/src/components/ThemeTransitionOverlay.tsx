import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

export function ThemeTransitionOverlay(): JSX.Element | null {
  const themeMode = useSelector((state: RootState) => state.ui.themeMode);
  const prevModeRef = useRef(themeMode);
  const hasMountedRef = useRef(false);
  const [overlayColor, setOverlayColor] = useState<string | null>(null);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevModeRef.current = themeMode;
      return;
    }

    if (prevModeRef.current === themeMode) {
      return;
    }

    // Fade from the previous theme surface color so the switch feels smooth rather than abrupt
    const fromColor = prevModeRef.current === 'dark' ? '#020617' : '#F8FAFC';
    prevModeRef.current = themeMode;
    setOverlayColor(fromColor);

    opacity.value = 0.72;
    opacity.value = withTiming(
      0,
      { duration: 300, easing: Easing.out(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(setOverlayColor)(null);
        }
      }
    );
  }, [themeMode, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!overlayColor) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: overlayColor, zIndex: 9999 }, animatedStyle]}
    />
  );
}
