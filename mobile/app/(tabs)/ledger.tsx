import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Search } from 'lucide-react-native';
import { formatBdtFromPaisa, type TransactionDto } from '@finlo/shared';
import { useGetTransactionsQuery, useGetWalletsQuery } from '../../src/store/ledgerApi';

type FilterType = 'ALL' | 'EXPENSE' | 'INCOME' | 'TRANSFER';

export default function HisabLedgerScreen(): JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; walletId?: string }>();

  const [typeFilter, setTypeFilter] = useState<FilterType>('ALL');
  const [walletFilter, setWalletFilter] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (params.type === 'EXPENSE' || params.type === 'INCOME' || params.type === 'TRANSFER') {
      setTypeFilter(params.type);
    }
    if (params.walletId) {
      setWalletFilter(params.walletId);
    }
  }, [params.type, params.walletId]);

  const { data: walletsRes } = useGetWalletsQuery();
  const { data, isLoading, isFetching, refetch } = useGetTransactionsQuery({
    ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
    ...(walletFilter ? { walletId: walletFilter } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    limit: 50,
  });

  const wallets = walletsRes?.data.wallets ?? [];
  const items = data?.data.items ?? [];

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, TransactionDto[]>();
    for (const item of items) {
      const dateKey = item.occurredAt.slice(0, 10);
      const list = groups.get(dateKey) ?? [];
      list.push(item);
      groups.set(dateKey, list);
    }
    return Array.from(groups.entries());
  }, [items]);

  return (
    <SafeAreaView className="flex-1 bg-surface-muted">
      <View className="border-b border-surface-border bg-surface px-4 pb-3 pt-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-ink">Hisab</Text>
          <Pressable
            onPress={() => router.push('/(modals)/quick-add')}
            accessibilityRole="button"
            className="flex-row items-center gap-1 rounded-lg bg-brand px-3 py-2"
          >
            <Plus size={16} color="#FFFFFF" />
            <Text className="text-xs font-semibold text-white">Add</Text>
          </Pressable>
        </View>

        <View className="mt-3 flex-row gap-1.5">
          {(
            [
              { key: 'ALL', label: 'All' },
              { key: 'EXPENSE', label: 'Expenses' },
              { key: 'INCOME', label: 'Received' },
              { key: 'TRANSFER', label: 'Transfers' },
            ] as const
          ).map((tab) => (
            <Pressable
              key={tab.key}
              onPress={() => setTypeFilter(tab.key)}
              accessibilityRole="button"
              className={`flex-1 items-center rounded-lg py-2 ${
                typeFilter === tab.key ? 'bg-brand' : 'bg-surface-muted'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  typeFilter === tab.key ? 'text-white' : 'text-ink-secondary'
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View className="mt-3 flex-row items-center rounded-lg border border-surface-border bg-surface-muted px-3">
          <Search size={16} color="#64748B" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search description..."
            placeholderTextColor="#94A3B8"
            className="ml-2 h-10 flex-1 text-sm text-ink"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2.5">
          <View className="flex-row gap-1.5">
            <Pressable
              onPress={() => setWalletFilter(undefined)}
              accessibilityRole="button"
              className={`rounded-full border px-3 py-1 ${
                !walletFilter ? 'border-brand bg-brand-tint' : 'border-surface-border bg-surface'
              }`}
            >
              <Text className="text-xs font-medium text-ink">All wallets</Text>
            </Pressable>
            {wallets.map((w) => (
              <Pressable
                key={w.id}
                onPress={() => setWalletFilter(w.id)}
                accessibilityRole="button"
                className={`rounded-full border px-3 py-1 ${
                  walletFilter === w.id
                    ? 'border-brand bg-brand-tint'
                    : 'border-surface-border bg-surface'
                }`}
              >
                <Text className="text-xs font-medium text-ink">{w.name}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-3"
        refreshControl={
          <RefreshControl refreshing={isFetching && !isLoading} onRefresh={() => void refetch()} />
        }
      >
        {isLoading ? (
          <View className="gap-2.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <View key={i} className="h-16 rounded-xl bg-surface-border" />
            ))}
          </View>
        ) : groupedByDate.length === 0 ? (
          <View className="mt-6 rounded-xl border border-surface-border bg-surface p-5">
            <Text className="text-sm font-medium text-ink">No matching transactions</Text>
            <Text className="mt-1 text-xs text-ink-secondary">
              Try clearing your filters or record a new transaction.
            </Text>
          </View>
        ) : (
          <View className="gap-4 pb-8">
            {groupedByDate.map(([dateKey, dayItems]) => (
              <View key={dateKey}>
                <Text className="mb-1.5 text-xs font-semibold uppercase text-ink-muted">
                  {dateKey}
                </Text>
                <View className="gap-2">
                  {dayItems.map((tx) => (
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
                          {tx.createdVia === 'AUTO_CHARGE' ? ' | Auto charge' : ''}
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
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
