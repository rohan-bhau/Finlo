import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ChevronRight,
  Globe,
  HandCoins,
  Mic,
  Plus,
} from 'lucide-react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { AnimatedDatePill } from '../../src/components/AnimatedDatePill';
import { AppHeader } from '../../src/components/AppHeader';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { WalletIcon } from '../../src/components/WalletIcon';
import type { AppDispatch, RootState } from '../../src/store';
import { setAuthenticated } from '../../src/store/authSlice';
import { useGetHawlatsQuery } from '../../src/store/hawlatApi';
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
  const { data, isLoading, isError, refetch } = useGetDashboardQuery();
  const { data: hawlatRes, refetch: refetchHawlats } = useGetHawlatsQuery();
  const [updateProfile, { isLoading: isUpdatingTz }] = useUpdateProfileMutation();
  const [dismissedTzBanner, setDismissedTzBanner] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const summary = data?.data;
  const hawlatSummary = hawlatRes?.data;
  const deviceTz = detectDeviceTimezone();
  const hasTimezoneMismatch =
    Boolean(summary && !dismissedTzBanner && summary.timezone !== deviceTz);

  async function handleManualRefresh(): Promise<void> {
    setIsManualRefreshing(true);
    try {
      await Promise.all([refetch(), refetchHawlats()]);
    } finally {
      setIsManualRefreshing(false);
    }
  }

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
    <SafeAreaView edges={['top']} className="flex-1 bg-surface-muted dark:bg-slate-950">
      <AppHeader
        showLogo
        badgeElement={<AnimatedDatePill timezone={summary?.timezone ?? deviceTz} />}
      />

      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={isManualRefreshing}
            onRefresh={() => void handleManualRefresh()}
          />
        }
      >
        {summary?.activeGraceMonth ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(modals)/month-detail',
                params: { yearMonth: summary.activeGraceMonth!.yearMonth },
              })
            }
            accessibilityRole="button"
            className="mb-3.5 flex-row items-center gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3.5"
          >
            <AlertTriangle size={18} color="#D97706" />
            <Text className="flex-1 text-sm font-medium text-ink dark:text-slate-100">
              {summary.activeGraceMonth.yearMonth} locks permanently in{' '}
              {summary.activeGraceMonth.hoursRemaining}h. Tap to review entries.
            </Text>
          </Pressable>
        ) : null}

        {hasTimezoneMismatch ? (
          <View className="mb-3.5 rounded-xl border border-info/30 bg-info/10 p-3.5">
            <View className="flex-row items-center gap-2">
              <Globe size={18} color="#2563EB" />
              <Text className="flex-1 text-sm font-medium text-ink dark:text-slate-100">
                Device timezone is {deviceTz} (saved: {summary?.timezone}). Switch for upcoming
                months?
              </Text>
            </View>
            <View className="mt-3 flex-row gap-2">
              <Pressable
                onPress={() => void handleSwitchTimezone()}
                disabled={isUpdatingTz}
                accessibilityRole="button"
                className="rounded-lg bg-info px-3.5 py-2"
              >
                <Text className="text-xs font-semibold text-white">Switch to {deviceTz}</Text>
              </Pressable>
              <Pressable
                onPress={() => setDismissedTzBanner(true)}
                accessibilityRole="button"
                className="rounded-lg border border-surface-border bg-surface px-3.5 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <Text className="text-xs font-medium text-ink-secondary dark:text-slate-300">
                  Keep saved
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {isLoading && !summary ? (
          <View className="gap-3">
            <View className="h-40 rounded-2xl bg-surface-border dark:bg-slate-800" />
            <View className="flex-row gap-3">
              <View className="h-24 flex-1 rounded-2xl bg-surface-border dark:bg-slate-800" />
              <View className="h-24 flex-1 rounded-2xl bg-surface-border dark:bg-slate-800" />
            </View>
            <View className="h-24 rounded-2xl bg-surface-border dark:bg-slate-800" />
          </View>
        ) : !summary ? (
          <View className="mt-4 rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-800 dark:bg-slate-900">
            <Text className="text-base font-semibold text-ink dark:text-slate-100">
              {isError ? 'Unable to load your monthly dashboard.' : 'Loading your dashboard...'}
            </Text>
            <View className="mt-3">
              <PrimaryButton label="Retry" variant="outline" onPress={() => void refetch()} />
            </View>
          </View>
        ) : (
          <>
            <View className="rounded-2xl bg-brand p-5">
              <Text className="text-xs font-semibold uppercase tracking-wider text-brand-light">
                Available now
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="mt-1.5 text-3xl font-bold text-white"
              >
                {formatBdtFromPaisa(summary.totalAvailablePaisa)}
              </Text>
              <View className="mt-4 flex-row items-center justify-between border-t border-white/20 pt-3.5">
                <View>
                  <Text className="text-xs text-brand-light">Opening carry-forward</Text>
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="mt-0.5 text-sm font-semibold text-white"
                  >
                    {formatBdtFromPaisa(summary.openingBalancePaisa)}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-xs text-brand-light">
                    Safe daily ({summary.remainingDaysInMonth}d left)
                  </Text>
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="mt-0.5 text-sm font-semibold text-white"
                  >
                    {formatBdtFromPaisa(summary.safeDailySpendPaisa)}/day
                  </Text>
                </View>
              </View>
            </View>

            <View className="mt-3.5 flex-row gap-3">
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(tabs)/ledger', params: { type: 'INCOME' } })
                }
                accessibilityRole="button"
                className="flex-1 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <Text className="text-sm font-medium text-ink-muted dark:text-slate-400">
                  Received this month
                </Text>
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="mt-1.5 text-xl font-bold text-brand"
                >
                  +{formatBdtFromPaisa(summary.totalReceivedPaisa)}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(tabs)/ledger', params: { type: 'EXPENSE' } })
                }
                accessibilityRole="button"
                className="flex-1 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <Text className="text-sm font-medium text-ink-muted dark:text-slate-400">
                  Spent this month
                </Text>
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="mt-1.5 text-xl font-bold text-danger"
                >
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
                className="flex-1 flex-row items-center justify-center gap-1 rounded-xl border border-surface-border bg-surface px-1.5 py-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <Plus size={15} color="#DC2626" />
                <Text
                  numberOfLines={1}
                  className="text-xs font-semibold text-ink dark:text-slate-100"
                >
                  Expense
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(modals)/quick-add', params: { mode: 'income' } })
                }
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1 rounded-xl border border-surface-border bg-surface px-1.5 py-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <ArrowDownLeft size={15} color="#059669" />
                <Text
                  numberOfLines={1}
                  className="text-xs font-semibold text-ink dark:text-slate-100"
                >
                  Receive
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(modals)/quick-add', params: { mode: 'transfer' } })
                }
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1 rounded-xl border border-surface-border bg-surface px-1.5 py-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <ArrowLeftRight size={15} color="#2563EB" />
                <Text
                  numberOfLines={1}
                  className="text-xs font-semibold text-ink dark:text-slate-100"
                >
                  Cash-out
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/coach')}
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1 rounded-xl border border-surface-border bg-surface px-1.5 py-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <Mic size={15} color="#059669" />
                <Text
                  numberOfLines={1}
                  className="text-xs font-semibold text-ink dark:text-slate-100"
                >
                  Voice
                </Text>
              </Pressable>
            </View>

            {hawlatSummary && hawlatSummary.openCount > 0 ? (
              <Pressable
                onPress={() => router.push('/(settings)/hawlats')}
                accessibilityRole="button"
                className="mt-4 flex-row items-center justify-between rounded-2xl border border-surface-border bg-surface px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-1 flex-row items-center gap-3 pr-2">
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-brand-tint dark:bg-emerald-950">
                    <HandCoins size={18} color="#059669" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-ink dark:text-slate-100">
                      Hawlat / Dhar
                    </Text>
                    <Text className="mt-0.5 text-xs text-ink-muted dark:text-slate-400">
                      {hawlatSummary.totalOwedByMePaisa > 0 && hawlatSummary.totalOwedToMePaisa > 0
                        ? `You owe ${formatBdtFromPaisa(hawlatSummary.totalOwedByMePaisa)} • Owed to you ${formatBdtFromPaisa(hawlatSummary.totalOwedToMePaisa)}`
                        : hawlatSummary.totalOwedByMePaisa > 0
                          ? `You owe ${formatBdtFromPaisa(hawlatSummary.totalOwedByMePaisa)}`
                          : `Owed to you ${formatBdtFromPaisa(hawlatSummary.totalOwedToMePaisa)}`}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </Pressable>
            ) : null}

            <Text className="mt-6 text-sm font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
              My wallets
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2.5">
              <View className="flex-row gap-2.5">
                {summary.wallets.map((w) => (
                  <Pressable
                    key={w.id}
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/ledger', params: { walletId: w.id } })
                    }
                    accessibilityRole="button"
                    className="w-44 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <View className="flex-row items-center gap-2">
                      <WalletIcon type={w.type} size={26} />
                      <Text
                        numberOfLines={1}
                        className="flex-1 text-sm font-semibold text-ink-secondary dark:text-slate-300"
                      >
                        {w.name}
                      </Text>
                    </View>
                    <Text
                      style={{ fontVariant: ['tabular-nums'] }}
                      className="mt-2 text-lg font-bold text-ink dark:text-slate-50"
                    >
                      {formatBdtFromPaisa(w.balancePaisa)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View className="mt-6 flex-row items-center justify-between">
              <Text className="text-sm font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Recent activity
              </Text>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/ledger',
                    params: { type: 'ALL', reset: String(Date.now()) },
                  })
                }
                accessibilityRole="link"
              >
                <Text className="text-sm font-semibold text-brand">View all</Text>
              </Pressable>
            </View>

            {summary.recentTransactions.length === 0 ? (
              <View className="mb-8 mt-2.5 rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-800 dark:bg-slate-900">
                <Text className="text-sm text-ink-secondary dark:text-slate-400">
                  No transactions yet this month. Add your first entry above.
                </Text>
              </View>
            ) : (
              <View className="mb-8 mt-2.5 gap-2.5">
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
                    className="flex-row items-center justify-between rounded-2xl border border-surface-border bg-surface px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <View className="flex-1 pr-3">
                      <Text className="text-base font-semibold text-ink dark:text-slate-100">
                        {tx.description}
                      </Text>
                      <Text className="mt-0.5 text-xs text-ink-muted dark:text-slate-400">
                        {tx.walletName}
                        {tx.toWalletName ? ` -> ${tx.toWalletName}` : ''}
                        {tx.categoryName ? ` | ${tx.categoryName}` : ''}
                      </Text>
                    </View>
                    <Text
                      style={{ fontVariant: ['tabular-nums'] }}
                      className={`text-base font-bold ${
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
