import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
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

  const badgeScale = useSharedValue(0.88);
  const badgeOpacity = useSharedValue(0);
  const stemScaleY = useSharedValue(0);
  const topBarScaleX = useSharedValue(0);
  const bottomBarScaleX = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    badgeOpacity.value = withTiming(1, { duration: 160, easing: ease });
    badgeScale.value = withTiming(1, { duration: 200, easing: ease });

    stemScaleY.value = withDelay(110, withTiming(1, { duration: 180, easing: ease }));
    topBarScaleX.value = withDelay(240, withTiming(1, { duration: 160, easing: ease }));
    bottomBarScaleX.value = withDelay(350, withTiming(1, { duration: 160, easing: ease }));

    const timer = setTimeout(() => {
      onCompleteRef.current?.();
    }, 580);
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
            width: 88,
            height: 88,
            borderRadius: 22,
            backgroundColor: '#059669',
            padding: 20,
            flexDirection: 'row',
            alignItems: 'stretch',
            gap: 6,
          },
        ]}
        accessibilityLabel="Finlo"
      >
        <Animated.View
          style={[
            stemStyle,
            {
              width: 13,
              height: '100%',
              backgroundColor: '#FFFFFF',
              borderRadius: 3,
              transformOrigin: 'bottom',
            },
          ]}
        />
        <View style={{ flex: 1, justifyContent: 'flex-start', gap: 9 }}>
          <Animated.View
            style={[
              topBarStyle,
              {
                height: 13,
                width: '100%',
                backgroundColor: '#FFFFFF',
                borderRadius: 3,
                transformOrigin: 'left',
              },
            ]}
          />
          <Animated.View
            style={[
              bottomBarStyle,
              {
                height: 13,
                width: '78%',
                backgroundColor: '#A7F3D0',
                borderRadius: 3,
                transformOrigin: 'left',
              },
            ]}
          />
        </View>
      </Animated.View>
    </View>
  );
}
