import { useRef, useState } from 'react';
import { PanResponder, Text, View } from 'react-native';
import { useFontScale } from '../hooks/useFontScale';
import { MAX_FONT_SCALE, MIN_FONT_SCALE } from '../store/uiSlice';

export function FontSizeSlider(): JSX.Element {
  const { multiplier, fs, updateFontScale } = useFontScale();
  const [trackWidth, setTrackWidth] = useState(240);
  const trackWidthRef = useRef(240);

  const progress = Math.max(
    0,
    Math.min(1, (multiplier - MIN_FONT_SCALE) / (MAX_FONT_SCALE - MIN_FONT_SCALE))
  );

  function updateFromLocationX(locationX: number): void {
    const w = Math.max(1, trackWidthRef.current);
    const ratio = Math.max(0, Math.min(1, locationX / w));
    const next = MIN_FONT_SCALE + ratio * (MAX_FONT_SCALE - MIN_FONT_SCALE);
    updateFontScale(next);
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        updateFromLocationX(evt.nativeEvent.locationX);
      },
      onPanResponderMove: (evt) => {
        updateFromLocationX(evt.nativeEvent.locationX);
      },
    })
  ).current;

  const pct = Math.round(multiplier * 100);

  return (
    <View className="mt-6 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          Display text size
        </Text>
        <Text className="text-sm font-bold text-brand">{pct}%</Text>
      </View>

      <View className="mt-4 flex-row items-center gap-3">
        <Text className="text-xs font-bold text-ink-secondary dark:text-slate-400">A</Text>

        <View
          {...panResponder.panHandlers}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            trackWidthRef.current = w;
            setTrackWidth(w);
          }}
          className="h-10 flex-1 justify-center"
        >
          <View className="h-2 w-full overflow-hidden rounded-full bg-surface-border dark:bg-slate-700">
            <View style={{ width: `${progress * 100}%` }} className="h-full rounded-full bg-brand" />
          </View>
          <View
            style={{
              position: 'absolute',
              left: Math.max(0, Math.min(trackWidth - 24, progress * trackWidth - 12)),
            }}
            className="h-6 w-6 rounded-full border-2 border-brand bg-surface shadow dark:bg-slate-900"
          />
        </View>

        <Text className="text-xl font-bold text-ink dark:text-slate-100">A</Text>
      </View>

      <View className="mt-3 rounded-xl bg-surface-muted p-3 dark:bg-slate-800">
        <Text
          style={{ fontSize: fs(15), lineHeight: fs(22) }}
          className="text-ink dark:text-slate-100"
        >
          Preview: Drag the slider to adjust reading size across Finlo.
        </Text>
      </View>
    </View>
  );
}
