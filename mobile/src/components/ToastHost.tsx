import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useDispatch, useSelector } from 'react-redux';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import type { AppDispatch, RootState } from '../store';
import { hideToast } from '../store/toastSlice';

export function ToastHost(): JSX.Element | null {
  const dispatch = useDispatch<AppDispatch>();
  const toast = useSelector((state: RootState) => state.toast.current);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => {
      dispatch(hideToast(toast.id));
    }, 3000);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);

  if (!toast) {
    return null;
  }

  const containerStyle =
    toast.variant === 'success'
      ? 'border-brand/40 bg-emerald-950 dark:bg-emerald-950'
      : toast.variant === 'error'
        ? 'border-danger/50 bg-red-950 dark:bg-red-950'
        : 'border-info/40 bg-slate-900 dark:bg-slate-800';

  const icon =
    toast.variant === 'success' ? (
      <CheckCircle2 size={18} color="#34D399" />
    ) : toast.variant === 'error' ? (
      <AlertCircle size={18} color="#F87171" />
    ) : (
      <Info size={18} color="#60A5FA" />
    );

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: insets.top + 10,
        left: 16,
        right: 16,
        zIndex: 10000,
      }}
    >
      <Animated.View
        key={toast.id}
        entering={FadeInUp.duration(220)}
        exiting={FadeOutUp.duration(180)}
      >
        <Pressable
          onPress={() => dispatch(hideToast(toast.id))}
          accessibilityRole="alert"
          className={`flex-row items-center gap-2.5 rounded-xl border px-4 py-3 shadow-lg ${containerStyle}`}
        >
          {icon}
          <Text className="flex-1 text-sm font-medium text-white">{toast.message}</Text>
          <X size={16} color="#94A3B8" />
        </Pressable>
      </Animated.View>
    </View>
  );
}
