import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, SlideInRight } from 'react-native-reanimated';
import { useDispatch, useSelector } from 'react-redux';
import {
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
import { closeDrawer } from '../store/uiSlice';
import { useAppTheme } from '../hooks/useAppTheme';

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
          <Text className="mt-0.5 text-xs text-ink-muted dark:text-slate-400">{subtitle}</Text>
        </View>
      </View>
      <ChevronRight size={18} color="#94A3B8" />
    </Pressable>
  );
}

export function RightSidebarDrawer(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const isOpen = useSelector((state: RootState) => state.ui.isDrawerOpen);
  const user = useSelector((state: RootState) => state.auth.user);
  const { mode, colors, switchTheme } = useAppTheme();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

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
    }
  }

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="none"
      onRequestClose={() => {
        dispatch(closeDrawer());
      }}
    >
      <View className="flex-1 flex-row">
        <Animated.View entering={FadeIn.duration(180)} style={{ flex: 1 }}>
          <Pressable
            onPress={() => dispatch(closeDrawer())}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            className="flex-1 bg-black/45"
          />
        </Animated.View>

        <Animated.View
          entering={SlideInRight.duration(240)}
          style={{ width: '84%', maxWidth: 340, height: '100%' }}
        >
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
                    className="text-xs text-ink-secondary dark:text-slate-400"
                  >
                    {user?.email ?? ''}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => dispatch(closeDrawer())}
                accessibilityRole="button"
                accessibilityLabel="Close sidebar"
                className="h-10 w-10 items-center justify-center rounded-full"
              >
                <X size={22} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView className="flex-1 px-4 pt-4">
              <View className="mb-4 overflow-hidden rounded-xl border border-brand/30 bg-surface dark:border-emerald-900 dark:bg-slate-900">
                <DrawerRow
                  label="How to use Finlo"
                  subtitle="Wallets, cash-out fees & 3-day lock guide"
                  icon={<BookOpen size={20} color={colors.brand} />}
                  onPress={() => navigateTo('/(settings)/guide')}
                />
              </View>

              <View className="mb-5 rounded-xl border border-surface-border bg-surface p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <Text className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                  Appearance
                </Text>
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => switchTheme('light')}
                    accessibilityRole="button"
                    className={`flex-1 flex-row items-center justify-center gap-2 rounded-lg py-2.5 ${
                      mode === 'light'
                        ? 'bg-brand'
                        : 'border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    <Sun size={16} color={mode === 'light' ? '#FFFFFF' : colors.inkSecondary} />
                    <Text
                      className={`text-sm font-semibold ${
                        mode === 'light' ? 'text-white' : 'text-ink-secondary dark:text-slate-300'
                      }`}
                    >
                      Light
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => switchTheme('dark')}
                    accessibilityRole="button"
                    className={`flex-1 flex-row items-center justify-center gap-2 rounded-lg py-2.5 ${
                      mode === 'dark'
                        ? 'bg-brand'
                        : 'border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
                    }`}
                  >
                    <Moon size={16} color={mode === 'dark' ? '#FFFFFF' : colors.inkSecondary} />
                    <Text
                      className={`text-sm font-semibold ${
                        mode === 'dark' ? 'text-white' : 'text-ink-secondary dark:text-slate-300'
                      }`}
                    >
                      Dark
                    </Text>
                  </Pressable>
                </View>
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
                Account & guide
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
