import { useEffect } from 'react';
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
  const badgeScale = useSharedValue(0.88);
  const badgeOpacity = useSharedValue(0);
  const stemScaleY = useSharedValue(0);
  const topBarScaleX = useSharedValue(0);
  const bottomBarScaleX = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    badgeOpacity.value = withTiming(1, { duration: 240, easing: ease });
    badgeScale.value = withTiming(1, { duration: 280, easing: ease });

    stemScaleY.value = withDelay(180, withTiming(1, { duration: 260, easing: ease }));
    topBarScaleX.value = withDelay(380, withTiming(1, { duration: 220, easing: ease }));
    bottomBarScaleX.value = withDelay(520, withTiming(1, { duration: 220, easing: ease }));

    if (!onAnimationComplete) {
      return;
    }
    const timer = setTimeout(() => {
      onAnimationComplete();
    }, 950);
    return () => clearTimeout(timer);
  }, [badgeOpacity, badgeScale, stemScaleY, topBarScaleX, bottomBarScaleX, onAnimationComplete]);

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
    <View className="flex-1 items-center justify-center bg-surface">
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
