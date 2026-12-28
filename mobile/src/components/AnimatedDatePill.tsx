import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';

interface AnimatedDatePillProps {
  timezone?: string;
}

function formatDateAndDay(timezone: string): { dateLabel: string; dayLabel: string } {
  const now = new Date();
  try {
    const dateLabel = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(now);

    const dayLabel = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'long',
    }).format(now);

    return { dateLabel, dayLabel };
  } catch {
    const dateLabel = now.toDateString().slice(4);
    const dayLabel = now.toLocaleDateString('en-US', { weekday: 'long' });
    return { dateLabel, dayLabel };
  }
}

export function AnimatedDatePill({ timezone = 'Asia/Dhaka' }: AnimatedDatePillProps): JSX.Element {
  const [showDay, setShowDay] = useState(false);
  const [labels, setLabels] = useState(() => formatDateAndDay(timezone));

  useEffect(() => {
    setLabels(formatDateAndDay(timezone));
  }, [timezone]);

  useEffect(() => {
    const interval = setInterval(() => {
      setShowDay((prev) => !prev);
      setLabels(formatDateAndDay(timezone));
    }, 3000);

    return () => clearInterval(interval);
  }, [timezone]);

  const activeText = showDay ? labels.dayLabel : labels.dateLabel;

  return (
    <View className="h-6 min-w-[96px] justify-center overflow-hidden rounded-full bg-brand-tint px-2.5 dark:bg-emerald-950">
      <Animated.View
        key={showDay ? 'day' : 'date'}
        entering={FadeInDown.duration(340)}
        exiting={FadeOutUp.duration(280)}
      >
        <Text
          numberOfLines={1}
          className="text-center text-xs font-semibold text-brand-dark dark:text-emerald-300"
        >
          {activeText}
        </Text>
      </Animated.View>
    </View>
  );
}
