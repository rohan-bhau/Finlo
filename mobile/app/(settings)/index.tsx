import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useDispatch } from 'react-redux';
import {
  BookOpen,
  ChevronRight,
  Download,
  Landmark,
  Layers,
  LogOut,
  PieChart,
  Shield,
  User,
  Wallet,
} from 'lucide-react-native';
import { clearStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { baseApi } from '../../src/store/api';
import { useLogoutMutation } from '../../src/store/authApi';
import { setUnauthenticated } from '../../src/store/authSlice';
import { useGetProfileQuery } from '../../src/store/phase3Api';
import { useAppTheme } from '../../src/hooks/useAppTheme';

interface SettingRowProps {
  label: string;
  subtitle?: string;
  icon: JSX.Element;
  onPress: () => void;
}

function SettingRow({ label, subtitle, icon, onPress }: SettingRowProps): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center justify-between border-b border-surface-border px-4 py-4 last:border-b-0 dark:border-slate-800"
    >
      <View className="flex-1 flex-row items-center gap-3.5 pr-2">
        {icon}
        <View className="flex-1">
          <Text className="text-base font-semibold text-ink dark:text-slate-100">{label}</Text>
          {subtitle ? (
            <Text className="mt-0.5 text-sm text-ink-muted dark:text-slate-400">{subtitle}</Text>
          ) : null}
        </View>
      </View>
      <ChevronRight size={20} color="#94A3B8" />
    </Pressable>
  );
}

export default function SettingsHubScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { colors } = useAppTheme();
  const { data } = useGetProfileQuery();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();
  const profile = data?.data.profile;

  async function handleSignOut(): Promise<void> {
    try {
      await logout().unwrap();
    } catch {
      // Clear local credentials regardless
    } finally {
      await clearStoredToken();
      dispatch(setUnauthenticated());
      dispatch(baseApi.util.resetApiState());
    }
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      <Pressable
        onPress={() => router.push('/(settings)/profile')}
        accessibilityRole="button"
        className="flex-row items-center justify-between rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <View className="flex-row items-center gap-3.5">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-brand">
            <Text className="text-xl font-bold text-white">
              {(profile?.name ?? 'F').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View>
            <Text className="text-lg font-bold text-ink dark:text-slate-50">
              {profile?.name ?? 'Loading...'}
            </Text>
            <Text className="text-sm text-ink-secondary dark:text-slate-400">
              {profile?.email ?? ''}
            </Text>
            {profile ? (
              <Text className="mt-0.5 text-xs text-ink-muted dark:text-slate-500">
                Timezone: {profile.timezone}
              </Text>
            ) : null}
          </View>
        </View>
        <ChevronRight size={20} color="#94A3B8" />
      </Pressable>

      <Text className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
        Finance configuration
      </Text>
      <View className="overflow-hidden rounded-2xl border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900">
        <SettingRow
          label="Wallets"
          subtitle="Cash, bKash, Bank, Nagad, Rocket"
          icon={<Wallet size={20} color={colors.brand} />}
          onPress={() => router.push('/(settings)/wallets')}
        />
        <SettingRow
          label="Categories & income sources"
          subtitle="Presets and quick description chips"
          icon={<Layers size={20} color={colors.brand} />}
          onPress={() => router.push('/(settings)/categories')}
        />
        <SettingRow
          label="BD cash-out & ATM charge rules"
          subtitle="bKash Priyo/Normal, Nagad, Rocket, NPSB"
          icon={<Landmark size={20} color={colors.brand} />}
          onPress={() => router.push('/(settings)/charges')}
        />
        <SettingRow
          label="Monthly budgets"
          subtitle="Overall and per-category caps"
          icon={<PieChart size={20} color={colors.brand} />}
          onPress={() => router.push('/(settings)/budgets')}
        />
      </View>

      <Text className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
        Account & guide
      </Text>
      <View className="overflow-hidden rounded-2xl border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900">
        <SettingRow
          label="Edit profile"
          subtitle="Display name, timezone, linked sign-in"
          icon={<User size={20} color={colors.inkSecondary} />}
          onPress={() => router.push('/(settings)/profile')}
        />
        <SettingRow
          label="Security & active sessions"
          subtitle="Password, mandatory login OTP, devices"
          icon={<Shield size={20} color={colors.inkSecondary} />}
          onPress={() => router.push('/(settings)/security')}
        />
        <SettingRow
          label="Export monthly data"
          subtitle="Download or share CSV / JSON"
          icon={<Download size={20} color={colors.inkSecondary} />}
          onPress={() => router.push('/(settings)/export')}
        />
        <SettingRow
          label="How to use Finlo"
          subtitle="Wallets, fees, grace lock & Coach"
          icon={<BookOpen size={20} color={colors.info} />}
          onPress={() => router.push('/(settings)/guide')}
        />
      </View>

      <View className="my-8">
        <Pressable
          onPress={() => void handleSignOut()}
          disabled={isLoggingOut}
          accessibilityRole="button"
          className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-danger active:opacity-90"
        >
          <LogOut size={18} color="#FFFFFF" />
          <Text className="text-base font-semibold text-white">
            {isLoggingOut ? 'Signing out...' : 'Sign out'}
          </Text>
        </Pressable>
        <Text className="mt-4 text-center text-xs text-ink-muted dark:text-slate-500">
          Finlo v0.1.0
        </Text>
      </View>
    </ScrollView>
  );
}
