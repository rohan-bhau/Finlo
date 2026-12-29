import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, X } from 'lucide-react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { useGetTransactionsQuery } from '../../src/store/ledgerApi';
import { useGetMonthDetailQuery } from '../../src/store/phase3Api';

export default function MonthDetailModal(): JSX.Element {
  const router = useRouter();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ yearMonth?: string }>();
  const yearMonth = params.yearMonth ?? '';

  const [tab, setTab] = useState<'ALL' | 'EXPENSE' | 'INCOME' | 'TRANSFER'>('ALL');
  const { data: detailRes, isLoading } = useGetMonthDetailQuery(yearMonth, { skip: !yearMonth });
  const { data: txRes } = useGetTransactionsQuery(
    {
      yearMonth,
      ...(tab !== 'ALL' ? { type: tab } : {}),
      limit: 50,
    },
    { skip: !yearMonth }
  );

  const detail = detailRes?.data;
  const transactions = txRes?.data.items ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface-muted dark:bg-slate-950">
      <View className="flex-row items-center justify-between border-b border-surface-border bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <View className="flex-row items-center gap-2">
          <Text className="text-lg font-bold text-ink dark:text-slate-50">{yearMonth}</Text>
          {detail && !detail.isWritable ? <Lock size={16} color={colors.inkSecondary} /> : null}
        </View>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          className="h-10 w-10 items-center justify-center"
        >
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView className="flex-1 px-4 pt-4">
        {isLoading || !detail ? (
          <View className="gap-3">
            <View className="h-28 rounded-2xl bg-surface-border dark:bg-slate-800" />
            <View className="h-40 rounded-2xl bg-surface-border dark:bg-slate-800" />
          </View>
        ) : (
          <View className="gap-4 pb-8">
            {!detail.isWritable ? (
              <View className="flex-row items-center gap-2 rounded-xl border border-surface-border bg-surface p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <Lock size={15} color={colors.inkSecondary} />
                <Text className="text-sm text-ink-secondary dark:text-slate-300">
                  Permanently locked. View-only archive.
                </Text>
              </View>
            ) : null}

            <View className="rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
              <View className="flex-row justify-between">
                <View>
                  <Text className="text-xs text-ink-muted dark:text-slate-400">Opening</Text>
                  <Text className="mt-0.5 text-sm font-semibold text-ink dark:text-slate-100">
                    {formatBdtFromPaisa(detail.card.openingBalancePaisa)}
                  </Text>
                </View>
                <View>
                  <Text className="text-xs text-ink-muted dark:text-slate-400">Received</Text>
                  <Text className="mt-0.5 text-sm font-semibold text-brand">
                    +{formatBdtFromPaisa(detail.card.totalReceivedPaisa)}
                  </Text>
                </View>
                <View>
                  <Text className="text-xs text-ink-muted dark:text-slate-400">Spent</Text>
                  <Text className="mt-0.5 text-sm font-semibold text-danger">
                    -{formatBdtFromPaisa(detail.card.totalSpentPaisa)}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-xs text-ink-muted dark:text-slate-400">Closing</Text>
                  <Text className="mt-0.5 text-sm font-bold text-ink dark:text-slate-50">
                    {formatBdtFromPaisa(detail.card.closingBalancePaisa)}
                  </Text>
                </View>
              </View>
            </View>

            {detail.categoryBreakdown.length > 0 ? (
              <View className="rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
                <Text className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                  Category breakdown
                </Text>
                <View className="gap-3">
                  {detail.categoryBreakdown.map((item) => (
                    <View key={item.categoryName}>
                      <View className="flex-row justify-between">
                        <Text className="text-sm font-medium text-ink dark:text-slate-100">
                          {item.categoryName}
                        </Text>
                        <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                          {formatBdtFromPaisa(item.totalPaisa)} ({item.percentage}%)
                        </Text>
                      </View>
                      <View className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted dark:bg-slate-800">
                        <View
                          className="h-2 rounded-full bg-brand"
                          style={{ width: `${Math.min(100, item.percentage)}%` }}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View className="flex-row gap-1.5">
              {(['ALL', 'EXPENSE', 'INCOME', 'TRANSFER'] as const).map((key) => (
                <Pressable
                  key={key}
                  onPress={() => setTab(key)}
                  accessibilityRole="button"
                  className={`flex-1 items-center rounded-xl py-2.5 ${
                    tab === key
                      ? 'bg-brand'
                      : 'border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      tab === key ? 'text-white' : 'text-ink-secondary dark:text-slate-300'
                    }`}
                  >
                    {key === 'ALL'
                      ? 'All'
                      : key === 'EXPENSE'
                        ? 'Expenses'
                        : key === 'INCOME'
                          ? 'Received'
                          : 'Transfers'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View className="gap-2.5">
              {transactions.map((tx) => (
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
                      {tx.occurredAt.slice(0, 10)} | {tx.walletName}
                    </Text>
                  </View>
                  <Text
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
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
