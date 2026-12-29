import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, Lock } from 'lucide-react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { AppHeader } from '../../src/components/AppHeader';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { useGetMonthCardsQuery } from '../../src/store/phase3Api';

export default function MonthsArchiveScreen(): JSX.Element {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useGetMonthCardsQuery();
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const months = data?.data.months ?? [];

  async function handleManualRefresh(): Promise<void> {
    setIsManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsManualRefreshing(false);
    }
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-surface-muted dark:bg-slate-950">
      <AppHeader
        title="Monthly summary"
        subtitle="Past months lock permanently after 3-day grace"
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
        {isLoading && !data ? (
          <View className="gap-3">
            {[1, 2, 3].map((i) => (
              <View key={i} className="h-36 rounded-2xl bg-surface-border dark:bg-slate-800" />
            ))}
          </View>
        ) : isError && !data ? (
          <View className="rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-800 dark:bg-slate-900">
            <Text className="text-base font-semibold text-ink dark:text-slate-100">
              Unable to load monthly summaries right now.
            </Text>
            <View className="mt-3">
              <PrimaryButton label="Retry" variant="outline" onPress={() => void refetch()} />
            </View>
          </View>
        ) : months.length === 0 ? (
          <View className="rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-800 dark:bg-slate-900">
            <Text className="text-sm text-ink-secondary dark:text-slate-400">
              No monthly ledgers recorded yet.
            </Text>
          </View>
        ) : (
          <View className="gap-3.5 pb-8">
            {months.map((m) => (
              <Pressable
                key={m.id}
                onPress={() =>
                  router.push({
                    pathname: '/(modals)/month-detail',
                    params: { yearMonth: m.yearMonth },
                  })
                }
                accessibilityRole="button"
                className="rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-lg font-bold text-ink dark:text-slate-50">
                    {m.yearMonth}
                  </Text>
                  <View
                    className={`flex-row items-center gap-1 rounded-full px-3 py-1 ${
                      m.status === 'OPEN'
                        ? 'bg-brand-tint dark:bg-emerald-950'
                        : m.status === 'GRACE'
                          ? 'bg-warning/15'
                          : 'bg-surface-muted dark:bg-slate-800'
                    }`}
                  >
                    {m.status === 'LOCKED' ? <Lock size={12} color="#64748B" /> : null}
                    {m.status === 'GRACE' ? <Clock size={12} color="#D97706" /> : null}
                    <Text
                      className={`text-xs font-semibold ${
                        m.status === 'OPEN'
                          ? 'text-brand-dark dark:text-emerald-300'
                          : m.status === 'GRACE'
                            ? 'text-warning'
                            : 'text-ink-secondary dark:text-slate-300'
                      }`}
                    >
                      {m.status === 'OPEN'
                        ? 'Active'
                        : m.status === 'GRACE'
                          ? 'Grace editable'
                          : 'Locked'}
                    </Text>
                  </View>
                </View>

                <View className="mt-3.5 flex-row justify-between border-t border-surface-border pt-3.5 dark:border-slate-800">
                  <View>
                    <Text className="text-xs text-ink-muted dark:text-slate-400">Opening</Text>
                    <Text className="mt-0.5 text-sm font-semibold text-ink dark:text-slate-100">
                      {formatBdtFromPaisa(m.openingBalancePaisa)}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-xs text-ink-muted dark:text-slate-400">Received</Text>
                    <Text className="mt-0.5 text-sm font-semibold text-brand">
                      +{formatBdtFromPaisa(m.totalReceivedPaisa)}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-xs text-ink-muted dark:text-slate-400">Spent</Text>
                    <Text className="mt-0.5 text-sm font-semibold text-danger">
                      -{formatBdtFromPaisa(m.totalSpentPaisa)}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-xs text-ink-muted dark:text-slate-400">Remaining</Text>
                    <Text className="mt-0.5 text-sm font-bold text-ink dark:text-slate-50">
                      {formatBdtFromPaisa(m.closingBalancePaisa)}
                    </Text>
                  </View>
                </View>

                {m.topCategories.length > 0 ? (
                  <View className="mt-3 flex-row flex-wrap gap-1.5">
                    {m.topCategories.map((cat) => (
                      <View
                        key={cat.categoryName}
                        className="rounded-lg bg-surface-muted px-2.5 py-1 dark:bg-slate-800"
                      >
                        <Text className="text-xs font-medium text-ink-secondary dark:text-slate-300">
                          {cat.categoryName} ({cat.percentage}%)
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
