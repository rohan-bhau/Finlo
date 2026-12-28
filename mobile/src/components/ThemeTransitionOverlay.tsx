import { useEffect, useRef, useState } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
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
  const themeOrigin = useSelector((state: RootState) => state.ui.themeOrigin);
  const prevModeRef = useRef(themeMode);
  const hasMountedRef = useRef(false);

  const [ripple, setRipple] = useState<{ color: string; x: number; y: number } | null>(null);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  const { width, height } = Dimensions.get('window');
  const maxRadius = Math.ceil(Math.hypot(width, height));

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevModeRef.current = themeMode;
      return;
    }

    if (prevModeRef.current === themeMode) {
      return;
    }

    prevModeRef.current = themeMode;

    // Expand a soft radial wave of the new theme color outward from the tapped Sun/Moon icon
    const waveColor = themeMode === 'dark' ? '#0F172A' : '#FFFFFF';
    const originX = themeOrigin?.x ?? width - 110;
    const originY = themeOrigin?.y ?? 64;

    setRipple({ color: waveColor, x: originX, y: originY });

    scale.value = 0.02;
    opacity.value = 0.72;

    scale.value = withTiming(1, {
      duration: 460,
      easing: Easing.out(Easing.cubic),
    });
    opacity.value = withTiming(
      0,
      { duration: 480, easing: Easing.out(Easing.quad) },
      (finished) => {
        if (finished) {
          runOnJS(setRipple)(null);
        }
      }
    );
  }, [themeMode, themeOrigin, width, scale, opacity]);

  const circleStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  if (!ripple) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', zIndex: 9999 }]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: ripple.x - maxRadius,
            top: ripple.y - maxRadius,
            width: maxRadius * 2,
            height: maxRadius * 2,
            borderRadius: maxRadius,
            backgroundColor: ripple.color,
          },
          circleStyle,
        ]}
      />
    </View>
  );
}
