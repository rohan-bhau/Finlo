import { useEffect, useState } from 'react';
import { Dimensions, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useDispatch, useSelector } from 'react-redux';
import {
  ALargeSmall,
  BookOpen,
  ChevronRight,
  Download,
  Landmark,
  Layers,
  LogOut,
  Moon,
  PieChart,
  Shield,
  Sun,
  User,
  Wallet,
  X,
} from 'lucide-react-native';
import { clearStoredToken } from '../lib/tokenStorage';
import type { AppDispatch, RootState } from '../store';
import { baseApi } from '../store/api';
import { useLogoutMutation } from '../store/authApi';
import { setUnauthenticated } from '../store/authSlice';
import { showToast } from '../store/toastSlice';
import { closeDrawer, type FontScalePreset } from '../store/uiSlice';
import { useAppTheme } from '../hooks/useAppTheme';
import { useFontScale } from '../hooks/useFontScale';

interface DrawerItemProps {
  label: string;
  subtitle: string;
  icon: JSX.Element;
  onPress: () => void;
}

function DrawerRow({ label, subtitle, icon, onPress }: DrawerItemProps): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center justify-between border-b border-surface-border px-4 py-3.5 active:bg-surface-muted dark:border-slate-800 dark:active:bg-slate-800"
    >
      <View className="flex-1 flex-row items-center gap-3 pr-2">
        {icon}
        <View className="flex-1">
          <Text className="text-base font-semibold text-ink dark:text-slate-100">{label}</Text>
          <Text className="mt-0.5 text-sm text-ink-muted dark:text-slate-400">{subtitle}</Text>
        </View>
      </View>
      <ChevronRight size={19} color="#94A3B8" />
    </Pressable>
  );
}

const DRAWER_WIDTH = Math.min(Dimensions.get('window').width * 0.85, 350);

export function RightSidebarDrawer(): JSX.Element | null {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const isOpen = useSelector((state: RootState) => state.ui.isDrawerOpen);
  const user = useSelector((state: RootState) => state.auth.user);
  const { mode, colors, switchTheme } = useAppTheme();
  const { preset: fontPreset, updateFontScale } = useFontScale();
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const [isVisible, setIsVisible] = useState(isOpen);
  const translateX = useSharedValue(DRAWER_WIDTH);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      translateX.value = withTiming(0, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
      backdropOpacity.value = withTiming(1, { duration: 240 });
    } else if (isVisible) {
      translateX.value = withTiming(
        DRAWER_WIDTH,
        { duration: 220, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(setIsVisible)(false);
          }
        }
      );
      backdropOpacity.value = withTiming(0, { duration: 200 });
    }
  }, [isOpen, isVisible, translateX, backdropOpacity]);

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  function navigateTo(path: string): void {
    dispatch(closeDrawer());
    router.push(path as never);
  }

  async function handleSignOut(): Promise<void> {
    dispatch(closeDrawer());
    try {
      await logout().unwrap();
    } catch {
      // Clear local session regardless
    } finally {
      await clearStoredToken();
      dispatch(setUnauthenticated());
      dispatch(baseApi.util.resetApiState());
      dispatch(showToast({ variant: 'info', message: 'Signed out' }));
    }
  }

  if (!isVisible) {
    return null;
  }

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="none"
      onRequestClose={() => {
        dispatch(closeDrawer());
      }}
    >
      <View className="flex-1 flex-row">
        <Animated.View style={[{ flex: 1 }, backdropStyle]}>
          <Pressable
            onPress={() => dispatch(closeDrawer())}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            className="flex-1 bg-black/50"
          />
        </Animated.View>

        <Animated.View style={[{ width: DRAWER_WIDTH, height: '100%' }, panelStyle]}>
          <View className="flex-1 border-l border-surface-border bg-surface-muted dark:border-slate-800 dark:bg-slate-950">
            <View className="flex-row items-center justify-between border-b border-surface-border bg-surface px-4 pb-4 pt-12 dark:border-slate-800 dark:bg-slate-900">
              <View className="flex-1 flex-row items-center gap-3 pr-2">
                <View className="h-12 w-12 items-center justify-center rounded-full bg-brand">
                  <Text className="text-lg font-bold text-white">
                    {(user?.name ?? user?.email ?? 'F').slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-base font-bold text-ink dark:text-slate-50"
                  >
                    {user?.name ?? 'Finlo User'}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="text-sm text-ink-secondary dark:text-slate-400"
                  >
                    {user?.email ?? ''}
                  </Text>
                </View>
              </View>
              <View className="flex-row items-center gap-1">
                <Pressable
                  onPress={() => setShowFontPicker((prev) => !prev)}
                  accessibilityRole="button"
                  accessibilityLabel="Adjust text size"
                  className={`h-9 w-9 items-center justify-center rounded-full border ${
                    showFontPicker
                      ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                      : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <ALargeSmall size={17} color={showFontPicker ? colors.brand : colors.ink} />
                </Pressable>
                <Pressable
                  onPress={(e) =>
                    switchTheme(mode === 'dark' ? 'light' : 'dark', {
                      x: e.nativeEvent.pageX,
                      y: e.nativeEvent.pageY,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={
                    mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
                  }
                  className="h-9 w-9 items-center justify-center rounded-full border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800"
                >
                  {mode === 'dark' ? (
                    <Sun size={17} color="#FBBF24" />
                  ) : (
                    <Moon size={17} color={colors.ink} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => dispatch(closeDrawer())}
                  accessibilityRole="button"
                  accessibilityLabel="Close sidebar"
                  className="h-9 w-9 items-center justify-center rounded-full"
                >
                  <X size={21} color={colors.ink} />
                </Pressable>
              </View>
            </View>

            {showFontPicker ? (
              <View className="border-b border-surface-border bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                  Text size
                </Text>
                <View className="flex-row gap-1.5">
                  {(
                    [
                      { key: 'sm', label: 'Small' },
                      { key: 'md', label: 'Normal' },
                      { key: 'lg', label: 'Large' },
                      { key: 'xl', label: 'XL' },
                    ] as Array<{ key: FontScalePreset; label: string }>
                  ).map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        updateFontScale(opt.key);
                        dispatch(
                          showToast({ variant: 'info', message: `Text size: ${opt.label}` })
                        );
                      }}
                      accessibilityRole="button"
                      className={`flex-1 items-center rounded-lg py-2 ${
                        fontPreset === opt.key
                          ? 'bg-brand'
                          : 'border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          fontPreset === opt.key
                            ? 'text-white'
                            : 'text-ink-secondary dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <ScrollView className="flex-1 px-4 pt-4">
              <View className="mb-5 overflow-hidden rounded-xl border border-brand/30 bg-surface dark:border-emerald-900 dark:bg-slate-900">
                <DrawerRow
                  label="How to use Finlo"
                  subtitle="Wallets, cash-out fees & 3-day lock guide"
                  icon={<BookOpen size={20} color={colors.brand} />}
                  onPress={() => navigateTo('/(settings)/guide')}
                />
              </View>

              <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Finance setup
              </Text>
              <View className="mb-5 overflow-hidden rounded-xl border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900">
                <DrawerRow
                  label="Wallets"
                  subtitle="Cash, bKash, Bank, Nagad, Rocket"
                  icon={<Wallet size={20} color={colors.brand} />}
                  onPress={() => navigateTo('/(settings)/wallets')}
                />
                <DrawerRow
                  label="Categories & sources"
                  subtitle="Presets & quick chips"
                  icon={<Layers size={20} color={colors.brand} />}
                  onPress={() => navigateTo('/(settings)/categories')}
                />
                <DrawerRow
                  label="BD cash-out & ATM rules"
                  subtitle="bKash Priyo/Normal, Nagad, NPSB"
                  icon={<Landmark size={20} color={colors.brand} />}
                  onPress={() => navigateTo('/(settings)/charges')}
                />
                <DrawerRow
                  label="Monthly budgets"
                  subtitle="Overall & category limits"
                  icon={<PieChart size={20} color={colors.brand} />}
                  onPress={() => navigateTo('/(settings)/budgets')}
                />
              </View>

              <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Account & data
              </Text>
              <View className="mb-6 overflow-hidden rounded-xl border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900">
                <DrawerRow
                  label="Edit profile"
                  subtitle="Name, timezone, linked sign-in"
                  icon={<User size={20} color={colors.inkSecondary} />}
                  onPress={() => navigateTo('/(settings)/profile')}
                />
                <DrawerRow
                  label="Security & sessions"
                  subtitle="Password, OTP, active devices"
                  icon={<Shield size={20} color={colors.inkSecondary} />}
                  onPress={() => navigateTo('/(settings)/security')}
                />
                <DrawerRow
                  label="Export monthly data"
                  subtitle="Download CSV or Excel (.xlsx)"
                  icon={<Download size={20} color={colors.inkSecondary} />}
                  onPress={() => navigateTo('/(settings)/export')}
                />
              </View>

              <Pressable
                onPress={() => void handleSignOut()}
                disabled={isLoggingOut}
                accessibilityRole="button"
                className="mb-8 h-12 flex-row items-center justify-center gap-2 rounded-xl bg-danger active:opacity-90"
              >
                <LogOut size={18} color="#FFFFFF" />
                <Text className="text-base font-semibold text-white">
                  {isLoggingOut ? 'Signing out...' : 'Sign out'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
