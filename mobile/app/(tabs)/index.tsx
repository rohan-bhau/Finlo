import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  Globe,
  Mic,
  Plus,
  Settings,
} from 'lucide-react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import type { AppDispatch, RootState } from '../../src/store';
import { setAuthenticated } from '../../src/store/authSlice';
import { useGetDashboardQuery, useUpdateProfileMutation } from '../../src/store/phase3Api';

function detectDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka';
  } catch {
    return 'Asia/Dhaka';
  }
}

export default function HomeDashboardScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const { data, isLoading, isError, isFetching, refetch } = useGetDashboardQuery();
  const [updateProfile, { isLoading: isUpdatingTz }] = useUpdateProfileMutation();
  const [dismissedTzBanner, setDismissedTzBanner] = useState(false);

  const summary = data?.data;
  const deviceTz = detectDeviceTimezone();
  const hasTimezoneMismatch =
    Boolean(summary && !dismissedTzBanner && summary.timezone !== deviceTz);

  async function handleSwitchTimezone(): Promise<void> {
    try {
      await updateProfile({ timezone: deviceTz }).unwrap();
      if (user) {
        dispatch(setAuthenticated({ ...user, timezone: deviceTz }));
      }
      setDismissedTzBanner(true);
    } catch {
      setDismissedTzBanner(true);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={
          <RefreshControl refreshing={isFetching && !isLoading} onRefresh={() => void refetch()} />
        }
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5">
            <FinloLogo size={32} />
            {summary ? (
              <View className="rounded-full bg-brand-tint px-2.5 py-0.5">
                <Text className="text-xs font-semibold text-brand-dark">{summary.yearMonth}</Text>
              </View>
            ) : null}
          </View>
          <Pressable
            onPress={() => router.push('/(settings)')}
            accessibilityRole="button"
            accessibilityLabel="Profile and settings"
            className="h-11 w-11 items-center justify-center rounded-full border border-surface-border bg-surface"
          >
            <Settings size={20} color="#0F172A" />
          </Pressable>
        </View>

        {summary?.activeGraceMonth ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(modals)/month-detail',
                params: { yearMonth: summary.activeGraceMonth!.yearMonth },
              })
            }
            accessibilityRole="button"
            className="mt-4 flex-row items-center gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3.5"
          >
            <AlertTriangle size={18} color="#D97706" />
            <Text className="flex-1 text-xs font-medium text-ink">
              {summary.activeGraceMonth.yearMonth} locks permanently in{' '}
              {summary.activeGraceMonth.hoursRemaining}h. Tap to review or fix entries.
            </Text>
          </Pressable>
        ) : null}

        {hasTimezoneMismatch ? (
          <View className="mt-3 rounded-xl border border-info/30 bg-info/10 p-3.5">
            <View className="flex-row items-center gap-2">
              <Globe size={16} color="#2563EB" />
              <Text className="flex-1 text-xs font-medium text-ink">
                Device timezone is {deviceTz} (saved: {summary?.timezone}). Switch for upcoming
                months?
              </Text>
            </View>
            <View className="mt-2.5 flex-row gap-2">
              <Pressable
                onPress={() => void handleSwitchTimezone()}
                disabled={isUpdatingTz}
                accessibilityRole="button"
                className="rounded-lg bg-info px-3 py-1.5"
              >
                <Text className="text-xs font-semibold text-white">Switch to {deviceTz}</Text>
              </Pressable>
              <Pressable
                onPress={() => setDismissedTzBanner(true)}
                accessibilityRole="button"
                className="rounded-lg border border-surface-border bg-surface px-3 py-1.5"
              >
                <Text className="text-xs font-medium text-ink-secondary">Keep saved</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {isLoading ? (
          <View className="mt-5 gap-3">
            <View className="h-36 rounded-xl bg-surface-border" />
            <View className="flex-row gap-3">
              <View className="h-20 flex-1 rounded-xl bg-surface-border" />
              <View className="h-20 flex-1 rounded-xl bg-surface-border" />
            </View>
            <View className="h-24 rounded-xl bg-surface-border" />
          </View>
        ) : isError || !summary ? (
          <View className="mt-6 rounded-xl border border-surface-border bg-surface p-5">
            <Text className="text-sm font-medium text-ink">
              Unable to load your monthly dashboard.
            </Text>
            <View className="mt-3">
              <PrimaryButton label="Retry" variant="outline" onPress={() => void refetch()} />
            </View>
          </View>
        ) : (
          <>
            <View className="mt-4 rounded-xl bg-brand p-5">
              <Text className="text-xs font-medium uppercase text-brand-light">Available now</Text>
              <Text className="mt-1 text-3xl font-bold text-white">
                {formatBdtFromPaisa(summary.totalAvailablePaisa)}
              </Text>
              <View className="mt-3 flex-row items-center justify-between border-t border-white/20 pt-3">
                <View>
                  <Text className="text-xs text-brand-light">Opening carry-forward</Text>
                  <Text className="text-sm font-semibold text-white">
                    {formatBdtFromPaisa(summary.openingBalancePaisa)}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-xs text-brand-light">
                    Safe daily ({summary.remainingDaysInMonth}d left)
                  </Text>
                  <Text className="text-sm font-semibold text-white">
                    {formatBdtFromPaisa(summary.safeDailySpendPaisa)}/day
                  </Text>
                </View>
              </View>
            </View>

            <View className="mt-3 flex-row gap-3">
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(tabs)/ledger', params: { type: 'INCOME' } })
                }
                accessibilityRole="button"
                className="flex-1 rounded-xl border border-surface-border bg-surface p-4"
              >
                <Text className="text-xs text-ink-muted">Received this month</Text>
                <Text className="mt-1 text-lg font-bold text-brand">
                  +{formatBdtFromPaisa(summary.totalReceivedPaisa)}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(tabs)/ledger', params: { type: 'EXPENSE' } })
                }
                accessibilityRole="button"
                className="flex-1 rounded-xl border border-surface-border bg-surface p-4"
              >
                <Text className="text-xs text-ink-muted">Spent this month</Text>
                <Text className="mt-1 text-lg font-bold text-danger">
                  -{formatBdtFromPaisa(summary.totalSpentPaisa)}
                </Text>
              </Pressable>
            </View>

            <View className="mt-4 flex-row gap-2">
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(modals)/quick-add', params: { mode: 'expense' } })
                }
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1 rounded-lg border border-surface-border bg-surface px-1.5 py-3"
              >
                <Plus size={14} color="#DC2626" />
                <Text numberOfLines={1} className="text-[11px] font-semibold text-ink">
                  Expense
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(modals)/quick-add', params: { mode: 'income' } })
                }
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1 rounded-lg border border-surface-border bg-surface px-1.5 py-3"
              >
                <ArrowDownLeft size={14} color="#059669" />
                <Text numberOfLines={1} className="text-[11px] font-semibold text-ink">
                  Receive
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(modals)/quick-add', params: { mode: 'transfer' } })
                }
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1 rounded-lg border border-surface-border bg-surface px-1.5 py-3"
              >
                <ArrowLeftRight size={14} color="#2563EB" />
                <Text numberOfLines={1} className="text-[11px] font-semibold text-ink">
                  Cash-out
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/coach')}
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1 rounded-lg border border-surface-border bg-surface px-1.5 py-3"
              >
                <Mic size={14} color="#059669" />
                <Text numberOfLines={1} className="text-[11px] font-semibold text-ink">
                  Voice
                </Text>
              </Pressable>
            </View>

            <Text className="mt-5 text-xs font-semibold uppercase text-ink-muted">My wallets</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
              <View className="flex-row gap-2.5">
                {summary.wallets.map((w) => (
                  <Pressable
                    key={w.id}
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/ledger', params: { walletId: w.id } })
                    }
                    accessibilityRole="button"
                    className="w-36 rounded-xl border border-surface-border bg-surface p-3.5"
                  >
                    <Text className="text-xs text-ink-muted">{w.name}</Text>
                    <Text className="mt-1 text-base font-bold text-ink">
                      {formatBdtFromPaisa(w.balancePaisa)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View className="mt-5 flex-row items-center justify-between">
              <Text className="text-xs font-semibold uppercase text-ink-muted">
                Recent activity
              </Text>
              <Pressable onPress={() => router.push('/(tabs)/ledger')} accessibilityRole="link">
                <Text className="text-xs font-semibold text-brand">View all</Text>
              </Pressable>
            </View>

            {summary.recentTransactions.length === 0 ? (
              <View className="mt-2 mb-8 rounded-xl border border-surface-border bg-surface p-4">
                <Text className="text-sm text-ink-secondary">
                  No transactions yet this month. Add your first entry above.
                </Text>
              </View>
            ) : (
              <View className="mt-2 mb-8 gap-2">
                {summary.recentTransactions.map((tx) => (
                  <Pressable
                    key={tx.id}
                    onPress={() =>
                      router.push({
                        pathname: '/(modals)/transaction-detail',
                        params: { txJson: JSON.stringify(tx) },
                      })
                    }
                    accessibilityRole="button"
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
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
