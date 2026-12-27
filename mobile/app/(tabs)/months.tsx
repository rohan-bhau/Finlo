import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, Lock } from 'lucide-react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { useGetMonthCardsQuery } from '../../src/store/phase3Api';

export default function MonthsArchiveScreen(): JSX.Element {
  const router = useRouter();
  const { data, isLoading, isFetching, refetch } = useGetMonthCardsQuery();
  const months = data?.data.months ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface-muted">
      <View className="border-b border-surface-border bg-surface px-4 py-4">
        <Text className="text-xl font-bold text-ink">Monthly summary</Text>
        <Text className="mt-0.5 text-xs text-ink-secondary">
          Past months lock permanently after the 3-day grace window.
        </Text>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={
          <RefreshControl refreshing={isFetching && !isLoading} onRefresh={() => void refetch()} />
        }
      >
        {isLoading ? (
          <View className="gap-3">
            {[1, 2, 3].map((i) => (
              <View key={i} className="h-36 rounded-xl bg-surface-border" />
            ))}
          </View>
        ) : months.length === 0 ? (
          <View className="rounded-xl border border-surface-border bg-surface p-5">
            <Text className="text-sm text-ink-secondary">No monthly ledgers recorded yet.</Text>
          </View>
        ) : (
          <View className="gap-3 pb-8">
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
                className="rounded-xl border border-surface-border bg-surface p-4"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-base font-bold text-ink">{m.yearMonth}</Text>
                  <View
                    className={`flex-row items-center gap-1 rounded-full px-2.5 py-0.5 ${
                      m.status === 'OPEN'
                        ? 'bg-brand-tint'
                        : m.status === 'GRACE'
                          ? 'bg-warning/15'
                          : 'bg-surface-muted'
                    }`}
                  >
                    {m.status === 'LOCKED' ? <Lock size={12} color="#475569" /> : null}
                    {m.status === 'GRACE' ? <Clock size={12} color="#D97706" /> : null}
                    <Text
                      className={`text-xs font-semibold ${
                        m.status === 'OPEN'
                          ? 'text-brand-dark'
                          : m.status === 'GRACE'
                            ? 'text-warning'
                            : 'text-ink-secondary'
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

                <View className="mt-3 flex-row justify-between border-t border-surface-border pt-3">
                  <View>
                    <Text className="text-xs text-ink-muted">Opening</Text>
                    <Text className="text-sm font-semibold text-ink">
                      {formatBdtFromPaisa(m.openingBalancePaisa)}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-xs text-ink-muted">Received</Text>
                    <Text className="text-sm font-semibold text-brand">
                      +{formatBdtFromPaisa(m.totalReceivedPaisa)}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-xs text-ink-muted">Spent</Text>
                    <Text className="text-sm font-semibold text-danger">
                      -{formatBdtFromPaisa(m.totalSpentPaisa)}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-xs text-ink-muted">Remaining</Text>
                    <Text className="text-sm font-bold text-ink">
                      {formatBdtFromPaisa(m.closingBalancePaisa)}
                    </Text>
                  </View>
                </View>

                {m.topCategories.length > 0 ? (
                  <View className="mt-3 flex-row flex-wrap gap-1.5">
                    {m.topCategories.map((cat) => (
                      <View
                        key={cat.categoryName}
                        className="rounded-md bg-surface-muted px-2 py-1"
                      >
                        <Text className="text-xs text-ink-secondary">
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
