import { useEffect, useRef } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import {
  finishThemeTransition,
  saveStoredTheme,
  setThemeMode,
} from '../store/uiSlice';

export function ThemeTransitionOverlay(): JSX.Element | null {
  const dispatch = useDispatch<AppDispatch>();
  const { setColorScheme } = useColorScheme();
  const transition = useSelector((state: RootState) => state.ui.pendingThemeTransition);

  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const activeIdRef = useRef<number | null>(null);

  const { width, height } = Dimensions.get('window');
  const maxRadius = Math.ceil(Math.hypot(width, height));

  useEffect(() => {
    if (!transition || activeIdRef.current === transition.id) {
      return;
    }
    activeIdRef.current = transition.id;

    // Phase 1: Solid radial reveal expands outward from the tapped Sun/Moon icon
    scale.value = 0.01;
    opacity.value = 1;

    scale.value = withTiming(1.05, {
      duration: 340,
      easing: Easing.out(Easing.cubic),
    });

    // Phase 2: Switch actual app theme seamlessly while the radial circle covers the screen
    const applyTimer = setTimeout(() => {
      dispatch(setThemeMode(transition.target));
      setColorScheme(transition.target);
      void saveStoredTheme(transition.target);
    }, 220);

    // Phase 3: Smoothly dissolve the overlay to reveal the freshly themed screen underneath
    const fadeTimer = setTimeout(() => {
      const doneId = transition.id;
      opacity.value = withTiming(
        0,
        { duration: 200, easing: Easing.out(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(dispatch)(finishThemeTransition(doneId));
          }
        }
      );
    }, 340);

    return () => {
      clearTimeout(applyTimer);
      clearTimeout(fadeTimer);
    };
  }, [transition, dispatch, setColorScheme, scale, opacity]);

  const circleStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  if (!transition) {
    return null;
  }

  const revealBg = transition.target === 'dark' ? '#020617' : '#F8FAFC';

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', zIndex: 9999 }]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: transition.x - maxRadius,
            top: transition.y - maxRadius,
            width: maxRadius * 2,
            height: maxRadius * 2,
            borderRadius: maxRadius,
            backgroundColor: revealBg,
          },
          circleStyle,
        ]}
      />
    </View>
  );
}
