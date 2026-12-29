import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface AnimatedFinloSplashProps {
  onAnimationComplete?: () => void;
}

export function AnimatedFinloSplash({
  onAnimationComplete,
}: AnimatedFinloSplashProps): JSX.Element {
  const onCompleteRef = useRef(onAnimationComplete);
  onCompleteRef.current = onAnimationComplete;

  const badgeScale = useSharedValue(0.76);
  const badgeOpacity = useSharedValue(0);
  const stemScaleY = useSharedValue(0);
  const topBarScaleX = useSharedValue(0);
  const bottomBarScaleX = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    badgeOpacity.value = withTiming(1, { duration: 180, easing: ease });
    badgeScale.value = withSpring(1, { damping: 14, stiffness: 180, mass: 0.7 });

    stemScaleY.value = withDelay(120, withTiming(1, { duration: 220, easing: ease }));
    topBarScaleX.value = withDelay(280, withTiming(1, { duration: 200, easing: ease }));
    bottomBarScaleX.value = withDelay(420, withTiming(1, { duration: 200, easing: ease }));

    const timer = setTimeout(() => {
      onCompleteRef.current?.();
    }, 760);
    return () => clearTimeout(timer);
  }, [badgeOpacity, badgeScale, stemScaleY, topBarScaleX, bottomBarScaleX]);

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [{ scale: badgeScale.value }],
  }));

  const stemStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: stemScaleY.value }],
    opacity: stemScaleY.value,
  }));

  const topBarStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: topBarScaleX.value }],
    opacity: topBarScaleX.value,
  }));

  const bottomBarStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: bottomBarScaleX.value }],
    opacity: bottomBarScaleX.value,
  }));

  return (
    <View className="flex-1 items-center justify-center bg-surface dark:bg-slate-950">
      <Animated.View
        style={[
          badgeStyle,
          {
            width: 92,
            height: 92,
            borderRadius: 24,
            backgroundColor: '#059669',
            padding: 21,
            flexDirection: 'row',
            alignItems: 'stretch',
            gap: 6,
            shadowColor: '#059669',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.28,
            shadowRadius: 20,
            elevation: 10,
          },
        ]}
        accessibilityLabel="Finlo"
      >
        <Animated.View
          style={[
            stemStyle,
            {
              width: 14,
              height: '100%',
              backgroundColor: '#FFFFFF',
              borderRadius: 3.5,
              transformOrigin: 'bottom',
            },
          ]}
        />
        <View style={{ flex: 1, justifyContent: 'flex-start', gap: 9 }}>
          <Animated.View
            style={[
              topBarStyle,
              {
                height: 14,
                width: '100%',
                backgroundColor: '#FFFFFF',
                borderRadius: 3.5,
                transformOrigin: 'left',
              },
            ]}
          />
          <Animated.View
            style={[
              bottomBarStyle,
              {
                height: 14,
                width: '78%',
                backgroundColor: '#A7F3D0',
                borderRadius: 3.5,
                transformOrigin: 'left',
              },
            ]}
          />
        </View>
      </Animated.View>
    </View>
  );
}
