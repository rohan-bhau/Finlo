import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useDispatch } from 'react-redux';
import {
  ChevronRight,
  Download,
  Landmark,
  Layers,
  PieChart,
  Shield,
  User,
  Wallet,
} from 'lucide-react-native';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { clearStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch } from '../../src/store';
import { baseApi } from '../../src/store/api';
import { useLogoutMutation } from '../../src/store/authApi';
import { setUnauthenticated } from '../../src/store/authSlice';
import { useGetProfileQuery } from '../../src/store/phase3Api';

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
      className="flex-row items-center justify-between border-b border-surface-border px-4 py-3.5 last:border-b-0"
    >
      <View className="flex-row items-center gap-3 flex-1 pr-2">
        {icon}
        <View className="flex-1">
          <Text className="text-sm font-semibold text-ink">{label}</Text>
          {subtitle ? <Text className="text-xs text-ink-muted">{subtitle}</Text> : null}
        </View>
      </View>
      <ChevronRight size={18} color="#94A3B8" />
    </Pressable>
  );
}

export default function SettingsHubScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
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
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4">
      <Pressable
        onPress={() => router.push('/(settings)/profile')}
        accessibilityRole="button"
        className="flex-row items-center justify-between rounded-xl border border-surface-border bg-surface p-4"
      >
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-brand-tint">
            <Text className="text-lg font-bold text-brand-dark">
              {(profile?.name ?? 'F').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View>
            <Text className="text-base font-bold text-ink">{profile?.name ?? 'Loading...'}</Text>
            <Text className="text-xs text-ink-secondary">{profile?.email ?? ''}</Text>
            {profile ? (
              <Text className="mt-0.5 text-xs text-ink-muted">Timezone: {profile.timezone}</Text>
            ) : null}
          </View>
        </View>
        <ChevronRight size={18} color="#94A3B8" />
      </Pressable>

      <Text className="mb-2 mt-6 text-xs font-semibold uppercase text-ink-muted">
        Finance configuration
      </Text>
      <View className="overflow-hidden rounded-xl border border-surface-border bg-surface">
        <SettingRow
          label="Wallets"
          subtitle="Cash, bKash, Bank, Nagad, Rocket"
          icon={<Wallet size={18} color="#059669" />}
          onPress={() => router.push('/(settings)/wallets')}
        />
        <SettingRow
          label="Categories & income sources"
          subtitle="Presets and quick description chips"
          icon={<Layers size={18} color="#059669" />}
          onPress={() => router.push('/(settings)/categories')}
        />
        <SettingRow
          label="BD cash-out & ATM charge rules"
          subtitle="bKash Priyo/Normal, Nagad, Rocket, NPSB"
          icon={<Landmark size={18} color="#059669" />}
          onPress={() => router.push('/(settings)/charges')}
        />
        <SettingRow
          label="Monthly budgets"
          subtitle="Overall and per-category caps"
          icon={<PieChart size={18} color="#059669" />}
          onPress={() => router.push('/(settings)/budgets')}
        />
      </View>

      <Text className="mb-2 mt-6 text-xs font-semibold uppercase text-ink-muted">
        Account & data
      </Text>
      <View className="overflow-hidden rounded-xl border border-surface-border bg-surface">
        <SettingRow
          label="Edit profile"
          subtitle="Display name, timezone, linked sign-in"
          icon={<User size={18} color="#475569" />}
          onPress={() => router.push('/(settings)/profile')}
        />
        <SettingRow
          label="Security & active sessions"
          subtitle="Password, mandatory login OTP, devices"
          icon={<Shield size={18} color="#475569" />}
          onPress={() => router.push('/(settings)/security')}
        />
        <SettingRow
          label="Export monthly data"
          subtitle="Download or share CSV / JSON"
          icon={<Download size={18} color="#475569" />}
          onPress={() => router.push('/(settings)/export')}
        />
      </View>

      <View className="my-8">
        <PrimaryButton
          label="Sign out"
          variant="outline"
          isLoading={isLoggingOut}
          onPress={() => void handleSignOut()}
        />
        <Text className="mt-4 text-center text-xs text-ink-muted">Finlo v0.1.0</Text>
      </View>
    </ScrollView>
  );
}
