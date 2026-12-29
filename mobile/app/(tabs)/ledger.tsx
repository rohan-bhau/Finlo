import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, ReceiptText, Search, X } from 'lucide-react-native';
import { formatBdtFromPaisa, type TransactionDto } from '@finlo/shared';
import { AppHeader } from '../../src/components/AppHeader';
import { WalletIcon } from '../../src/components/WalletIcon';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { useGetTransactionsQuery, useGetWalletsQuery } from '../../src/store/ledgerApi';

type FilterType = 'ALL' | 'EXPENSE' | 'INCOME' | 'TRANSFER';

export default function HisabLedgerScreen(): JSX.Element {
  const router = useRouter();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ type?: string; walletId?: string; reset?: string }>();

  const [typeFilter, setTypeFilter] = useState<FilterType>('ALL');
  const [walletFilter, setWalletFilter] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  useEffect(() => {
    if (params.type === 'ALL' && params.reset) {
      setTypeFilter('ALL');
      setWalletFilter(undefined);
      setSearch('');
      return;
    }
    if (params.type === 'EXPENSE' || params.type === 'INCOME' || params.type === 'TRANSFER') {
      setTypeFilter(params.type);
    }
    if (params.walletId) {
      setWalletFilter(params.walletId);
    }
  }, [params.type, params.walletId, params.reset]);

  // Uses the prefetched cache key and filters client-side so tab/wallet switches are 0ms with zero stale glitch
  const { data: walletsRes } = useGetWalletsQuery();
  const { data, isLoading, refetch } = useGetTransactionsQuery({ limit: 50 });

  async function handleManualRefresh(): Promise<void> {
    setIsManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsManualRefreshing(false);
    }
  }

  const wallets = walletsRes?.data.wallets ?? [];
  const allItems = data?.data.items ?? [];

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allItems.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) {
        return false;
      }
      if (walletFilter && tx.walletId !== walletFilter && tx.toWalletId !== walletFilter) {
        return false;
      }
      if (query) {
        const hay = `${tx.description} ${tx.walletName} ${tx.toWalletName ?? ''} ${tx.categoryName ?? ''}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [allItems, typeFilter, walletFilter, search]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, TransactionDto[]>();
    for (const item of filteredItems) {
      const dateKey = item.occurredAt.slice(0, 10);
      const list = groups.get(dateKey) ?? [];
      list.push(item);
      groups.set(dateKey, list);
    }
    return Array.from(groups.entries());
  }, [filteredItems]);

  const hasActiveFilters =
    typeFilter !== 'ALL' || walletFilter !== undefined || search.trim().length > 0;
  const activeWalletName = wallets.find((w) => w.id === walletFilter)?.name;

  const quickAddMode =
    typeFilter === 'INCOME' ? 'income' : typeFilter === 'TRANSFER' ? 'transfer' : 'expense';
  const quickAddLabel =
    typeFilter === 'INCOME'
      ? 'Receive'
      : typeFilter === 'TRANSFER'
        ? 'Cash-out'
        : typeFilter === 'EXPENSE'
          ? 'Expense'
          : 'Add';

  function openContextualAdd(): void {
    router.push({
      pathname: '/(modals)/quick-add',
      params: {
        mode: quickAddMode,
        ...(walletFilter ? { walletId: walletFilter } : {}),
      },
    });
  }

  function clearFilters(): void {
    setTypeFilter('ALL');
    setWalletFilter(undefined);
    setSearch('');
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-surface-muted dark:bg-slate-950">
      <AppHeader
        title="Hisab"
        subtitle="All transactions and transfers"
        rightExtra={
          <Pressable
            onPress={openContextualAdd}
            accessibilityRole="button"
            className="h-10 flex-row items-center gap-1 rounded-xl bg-brand px-3.5"
          >
            <Plus size={17} color="#FFFFFF" />
            <Text className="text-sm font-semibold text-white">{quickAddLabel}</Text>
          </Pressable>
        }
      />

      <View className="border-b border-surface-border bg-surface px-4 pb-3.5 pt-3 dark:border-slate-800 dark:bg-slate-900">
        <View className="flex-row gap-1.5">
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
              className={`flex-1 items-center rounded-xl py-2.5 ${
                typeFilter === tab.key
                  ? 'bg-brand'
                  : 'bg-surface-muted dark:bg-slate-800'
              }`}
            >
              <Text
                numberOfLines={1}
                className={`text-sm font-semibold ${
                  typeFilter === tab.key
                    ? 'text-white'
                    : 'text-ink-secondary dark:text-slate-300'
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View className="mt-3 flex-row items-center rounded-xl border border-surface-border bg-surface-muted px-3.5 dark:border-slate-700 dark:bg-slate-800">
          <Search size={18} color="#64748B" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search description, wallet, category..."
            placeholderTextColor="#94A3B8"
            className="ml-2.5 h-11 flex-1 text-base text-ink dark:text-slate-100"
          />
          {search.length > 0 ? (
            <Pressable
              onPress={() => setSearch('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              className="p-1"
            >
              <X size={16} color="#94A3B8" />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3">
          <View className="flex-row gap-2">
            <Pressable
              onPress={() => setWalletFilter(undefined)}
              accessibilityRole="button"
              className={`rounded-full border px-4 py-2 ${
                !walletFilter
                  ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                  : 'border-surface-border bg-surface dark:border-slate-700 dark:bg-slate-900'
              }`}
            >
              <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                All wallets
              </Text>
            </Pressable>
            {wallets.map((w) => (
              <Pressable
                key={w.id}
                onPress={() => setWalletFilter(w.id)}
                accessibilityRole="button"
                className={`flex-row items-center gap-2 rounded-full border px-3.5 py-1.5 ${
                  walletFilter === w.id
                    ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                    : 'border-surface-border bg-surface dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                <WalletIcon type={w.type} size={20} />
                <Text className="text-sm font-semibold text-ink dark:text-slate-100">{w.name}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={isManualRefreshing}
            onRefresh={() => void handleManualRefresh()}
          />
        }
      >
        {isLoading && !data ? (
          <View className="gap-2.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <View key={i} className="h-18 rounded-2xl bg-surface-border dark:bg-slate-800" />
            ))}
          </View>
        ) : groupedByDate.length === 0 ? (
          <View className="mt-6 items-center rounded-2xl border border-surface-border bg-surface px-6 py-8 dark:border-slate-800 dark:bg-slate-900">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-brand-tint dark:bg-emerald-950">
              <ReceiptText size={28} color={colors.brand} />
            </View>
            <Text className="mt-4 text-center text-lg font-bold text-ink dark:text-slate-50">
              {activeWalletName
                ? `No entries in ${activeWalletName}`
                : hasActiveFilters
                  ? 'No matching transactions'
                  : 'No transactions yet'}
            </Text>
            <Text className="mt-1.5 text-center text-sm leading-5 text-ink-secondary dark:text-slate-400">
              {hasActiveFilters
                ? 'Try switching filters or add a new entry for this wallet.'
                : 'Record your first expense, allowance received, or cash-out transfer.'}
            </Text>
            <View className="mt-5 flex-row gap-2.5">
              {hasActiveFilters ? (
                <Pressable
                  onPress={clearFilters}
                  accessibilityRole="button"
                  className="rounded-xl border border-surface-border bg-surface-muted px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                    Clear filters
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={openContextualAdd}
                accessibilityRole="button"
                className="flex-row items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5"
              >
                <Plus size={16} color="#FFFFFF" />
                <Text className="text-sm font-semibold text-white">
                  {quickAddLabel === 'Add' ? 'Add entry' : `Add ${quickAddLabel.toLowerCase()}`}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View className="gap-4 pb-8">
            {groupedByDate.map(([dateKey, dayItems]) => (
              <View key={dateKey}>
                <Text className="mb-2 text-sm font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                  {dateKey}
                </Text>
                <View className="gap-2.5">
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
                      className="flex-row items-center justify-between rounded-2xl border border-surface-border bg-surface px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <View className="flex-1 pr-3">
                        <Text className="text-base font-semibold text-ink dark:text-slate-100">
                          {tx.description}
                        </Text>
                        <Text className="mt-1 text-sm text-ink-muted dark:text-slate-400">
                          {tx.walletName}
                          {tx.toWalletName ? ` -> ${tx.toWalletName}` : ''}
                          {tx.categoryName ? ` | ${tx.categoryName}` : ''}
                          {tx.createdVia === 'AUTO_CHARGE' ? ' | Auto charge' : ''}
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
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
