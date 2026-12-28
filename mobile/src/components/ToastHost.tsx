import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useDispatch, useSelector } from 'react-redux';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import type { AppDispatch, RootState } from '../store';
import { hideToast } from '../store/toastSlice';
import { useAppTheme } from '../hooks/useAppTheme';

export function ToastHost(): JSX.Element | null {
  const dispatch = useDispatch<AppDispatch>();
  const toast = useSelector((state: RootState) => state.toast.current);
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => {
      dispatch(hideToast(toast.id));
    }, 2800);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);

  if (!toast) {
    return null;
  }

  const badgeBg =
    toast.variant === 'success'
      ? 'bg-brand-tint dark:bg-emerald-950'
      : toast.variant === 'error'
        ? 'bg-red-50 dark:bg-red-950'
        : 'bg-blue-50 dark:bg-blue-950';

  const borderTint =
    toast.variant === 'success'
      ? 'border-brand/35 dark:border-emerald-800'
      : toast.variant === 'error'
        ? 'border-danger/40 dark:border-red-800'
        : 'border-info/35 dark:border-blue-800';

  const icon =
    toast.variant === 'success' ? (
      <CheckCircle2 size={16} color={colors.brand} />
    ) : toast.variant === 'error' ? (
      <AlertCircle size={16} color={colors.danger} />
    ) : (
      <Info size={16} color={colors.info} />
    );

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: insets.top + 68,
        left: 0,
        right: 0,
        alignItems: 'center',
        paddingHorizontal: 20,
        zIndex: 10000,
      }}
    >
      <Animated.View
        key={toast.id}
        entering={FadeInUp.duration(220)}
        exiting={FadeOutUp.duration(180)}
        style={{ maxWidth: 330, minWidth: 210 }}
      >
        <Pressable
          onPress={() => dispatch(hideToast(toast.id))}
          accessibilityRole="alert"
          style={{
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: colors.isDark ? 0.35 : 0.12,
            shadowRadius: 14,
            elevation: 8,
          }}
          className={`flex-row items-center gap-2.5 rounded-2xl border bg-surface px-3.5 py-2.5 dark:bg-slate-800 ${borderTint}`}
        >
          <View className={`h-7 w-7 items-center justify-center rounded-full ${badgeBg}`}>
            {icon}
          </View>
          <Text
            numberOfLines={2}
            className="flex-shrink text-sm font-semibold text-ink dark:text-slate-50"
          >
            {toast.message}
          </Text>
          <X size={15} color={colors.inkMuted} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
