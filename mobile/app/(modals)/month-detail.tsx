import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, X } from 'lucide-react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { useGetTransactionsQuery } from '../../src/store/ledgerApi';
import { useGetMonthDetailQuery } from '../../src/store/phase3Api';

export default function MonthDetailModal(): JSX.Element {
  const router = useRouter();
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
    <SafeAreaView className="flex-1 bg-surface-muted">
      <View className="flex-row items-center justify-between border-b border-surface-border bg-surface px-4 py-3">
        <View className="flex-row items-center gap-2">
          <Text className="text-lg font-bold text-ink">{yearMonth}</Text>
          {detail && !detail.isWritable ? <Lock size={16} color="#475569" /> : null}
        </View>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          className="h-10 w-10 items-center justify-center"
        >
          <X size={22} color="#0F172A" />
        </Pressable>
      </View>

      <ScrollView className="flex-1 px-4 pt-4">
        {isLoading || !detail ? (
          <View className="gap-3">
            <View className="h-28 rounded-xl bg-surface-border" />
            <View className="h-40 rounded-xl bg-surface-border" />
          </View>
        ) : (
          <View className="gap-4 pb-8">
            {!detail.isWritable ? (
              <View className="flex-row items-center gap-2 rounded-xl border border-surface-border bg-surface p-3">
                <Lock size={15} color="#475569" />
                <Text className="text-xs text-ink-secondary">
                  Permanently locked. View-only archive.
                </Text>
              </View>
            ) : null}

            <View className="rounded-xl border border-surface-border bg-surface p-4">
              <View className="flex-row justify-between">
                <View>
                  <Text className="text-xs text-ink-muted">Opening</Text>
                  <Text className="text-sm font-semibold text-ink">
                    {formatBdtFromPaisa(detail.card.openingBalancePaisa)}
                  </Text>
                </View>
                <View>
                  <Text className="text-xs text-ink-muted">Received</Text>
                  <Text className="text-sm font-semibold text-brand">
                    +{formatBdtFromPaisa(detail.card.totalReceivedPaisa)}
                  </Text>
                </View>
                <View>
                  <Text className="text-xs text-ink-muted">Spent</Text>
                  <Text className="text-sm font-semibold text-danger">
                    -{formatBdtFromPaisa(detail.card.totalSpentPaisa)}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-xs text-ink-muted">Closing</Text>
                  <Text className="text-sm font-bold text-ink">
                    {formatBdtFromPaisa(detail.card.closingBalancePaisa)}
                  </Text>
                </View>
              </View>
            </View>

            {detail.categoryBreakdown.length > 0 ? (
              <View className="rounded-xl border border-surface-border bg-surface p-4">
                <Text className="mb-3 text-xs font-semibold uppercase text-ink-muted">
                  Category breakdown
                </Text>
                <View className="gap-2.5">
                  {detail.categoryBreakdown.map((item) => (
                    <View key={item.categoryName}>
                      <View className="flex-row justify-between">
                        <Text className="text-xs font-medium text-ink">{item.categoryName}</Text>
                        <Text className="text-xs font-semibold text-ink">
                          {formatBdtFromPaisa(item.totalPaisa)} ({item.percentage}%)
                        </Text>
                      </View>
                      <View className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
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
                  className={`flex-1 items-center rounded-lg py-2 ${
                    tab === key ? 'bg-brand' : 'bg-surface border border-surface-border'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      tab === key ? 'text-white' : 'text-ink-secondary'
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

            <View className="gap-2">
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
                  className="flex-row items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3"
                >
                  <View className="flex-1 pr-3">
                    <Text className="text-sm font-semibold text-ink">{tx.description}</Text>
                    <Text className="text-xs text-ink-muted">
                      {tx.occurredAt.slice(0, 10)} | {tx.walletName}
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
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
