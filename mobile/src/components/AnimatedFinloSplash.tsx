import { useEffect } from 'react';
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
  const badgeScale = useSharedValue(0.7);
  const badgeOpacity = useSharedValue(0);
  const stemScaleY = useSharedValue(0);
  const topBarScaleX = useSharedValue(0);
  const bottomBarScaleX = useSharedValue(0);

  useEffect(() => {
    badgeOpacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    badgeScale.value = withSpring(1, { damping: 14, stiffness: 150 });

    stemScaleY.value = withDelay(
      220,
      withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) })
    );
    topBarScaleX.value = withDelay(
      460,
      withSpring(1, { damping: 15, stiffness: 170 })
    );
    bottomBarScaleX.value = withDelay(
      620,
      withSpring(1, { damping: 15, stiffness: 170 })
    );

    if (!onAnimationComplete) {
      return;
    }
    const timer = setTimeout(() => {
      onAnimationComplete();
    }, 1150);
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
            width: 96,
            height: 96,
            borderRadius: 24,
            backgroundColor: '#059669',
            padding: 22,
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
              width: 14,
              height: '100%',
              backgroundColor: '#FFFFFF',
              borderTopLeftRadius: 4,
              borderBottomLeftRadius: 4,
              borderBottomRightRadius: 4,
              transformOrigin: 'bottom',
            },
          ]}
        />
        <View style={{ flex: 1, justifyContent: 'flex-start', gap: 10 }}>
          <Animated.View
            style={[
              topBarStyle,
              {
                height: 14,
                width: '100%',
                backgroundColor: '#FFFFFF',
                borderTopRightRadius: 4,
                borderBottomRightRadius: 4,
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
                borderTopRightRadius: 4,
                borderBottomRightRadius: 4,
                transformOrigin: 'left',
              },
            ]}
          />
        </View>
      </Animated.View>
    </View>
  );
}
