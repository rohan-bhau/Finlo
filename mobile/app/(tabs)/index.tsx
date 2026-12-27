import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowDownLeft, ArrowLeftRight, Plus } from 'lucide-react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { clearStoredToken } from '../../src/lib/tokenStorage';
import type { AppDispatch, RootState } from '../../src/store';
import { baseApi } from '../../src/store/api';
import { useLogoutMutation } from '../../src/store/authApi';
import { setUnauthenticated } from '../../src/store/authSlice';
import { useGetTransactionsQuery, useGetWalletsQuery } from '../../src/store/ledgerApi';

export default function HomeScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const { data: walletsRes, isLoading } = useGetWalletsQuery();
  const { data: txRes } = useGetTransactionsQuery({ limit: 5 });
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const wallets = walletsRes?.data.wallets ?? [];
  const totalBalancePaisa = wallets.reduce((sum, w) => sum + w.balancePaisa, 0);
  const recentTx = txRes?.data.items ?? [];

  async function handleSignOut(): Promise<void> {
    try {
      await logout().unwrap();
    } catch {
      // Clear local credentials even if offline
    } finally {
      await clearStoredToken();
      dispatch(setUnauthenticated());
      dispatch(baseApi.util.resetApiState());
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted">
      <ScrollView className="flex-1 px-4 pt-4">
        <View className="flex-row items-center justify-between">
          <FinloLogo size={32} />
          <Text className="text-xs font-medium text-ink-muted">{user?.timezone}</Text>
        </View>

        <View className="mt-5 rounded-xl bg-brand p-5">
          <Text className="text-xs font-medium uppercase text-brand-light">Available now</Text>
          <Text className="mt-1 text-3xl font-bold text-white">
            {isLoading ? '...' : formatBdtFromPaisa(totalBalancePaisa)}
          </Text>
        </View>

        <View className="mt-4 flex-row gap-2">
          <Pressable
            onPress={() => router.push({ pathname: '/(modals)/quick-add', params: { mode: 'expense' } })}
            accessibilityRole="button"
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg bg-surface py-3 border border-surface-border"
          >
            <Plus size={16} color="#DC2626" />
            <Text className="text-xs font-semibold text-ink">Expense</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push({ pathname: '/(modals)/quick-add', params: { mode: 'income' } })}
            accessibilityRole="button"
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg bg-surface py-3 border border-surface-border"
          >
            <ArrowDownLeft size={16} color="#059669" />
            <Text className="text-xs font-semibold text-ink">Receive</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push({ pathname: '/(modals)/quick-add', params: { mode: 'transfer' } })}
            accessibilityRole="button"
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg bg-surface py-3 border border-surface-border"
          >
            <ArrowLeftRight size={16} color="#2563EB" />
            <Text className="text-xs font-semibold text-ink">Cash-out</Text>
          </Pressable>
        </View>

        <Text className="mt-6 text-xs font-semibold uppercase text-ink-muted">Wallets</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
          <View className="flex-row gap-2.5">
            {wallets.map((w) => (
              <View
                key={w.id}
                className="w-36 rounded-xl border border-surface-border bg-surface p-3.5"
              >
                <Text className="text-xs text-ink-muted">{w.name}</Text>
                <Text className="mt-1 text-base font-bold text-ink">
                  {formatBdtFromPaisa(w.balancePaisa)}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>

        <Text className="mt-6 text-xs font-semibold uppercase text-ink-muted">
          Recent activity
        </Text>
        {recentTx.length === 0 ? (
          <View className="mt-2 rounded-xl border border-surface-border bg-surface p-4">
            <Text className="text-sm text-ink-secondary">
              No transactions yet. Add your first expense, income, or cash-out above.
            </Text>
          </View>
        ) : (
          <View className="mt-2 gap-2">
            {recentTx.map((tx) => (
              <View
                key={tx.id}
                className="flex-row items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3"
              >
                <View className="flex-1 pr-3">
                  <Text className="text-sm font-semibold text-ink">{tx.description}</Text>
                  <Text className="text-xs text-ink-muted">
                    {tx.walletName}
                    {tx.toWalletName ? ` -> ${tx.toWalletName}` : ''}
                    {tx.categoryName ? ` | ${tx.categoryName}` : ''}
                  </Text>
                </View>
                <Text
                  className={`text-sm font-bold ${
                    tx.type === 'INCOME'
                      ? 'text-brand'
                      : tx.type === 'EXPENSE'
                        ? 'text-danger'
                        : 'text-info'
                  }`}
                >
                  {tx.type === 'INCOME' ? '+' : tx.type === 'EXPENSE' ? '-' : ''}
                  {formatBdtFromPaisa(tx.amountPaisa)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View className="my-8">
          <PrimaryButton
            label="Sign out"
            variant="outline"
            isLoading={isLoggingOut}
            onPress={() => void handleSignOut()}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
