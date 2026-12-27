import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { formatBdtFromPaisa, parseBdtToPaisa } from '@finlo/shared';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { useGetCategoriesQuery } from '../../src/store/ledgerApi';
import { useGetBudgetsQuery, useUpsertBudgetMutation } from '../../src/store/phase3Api';

export default function BudgetsSettingsScreen(): JSX.Element {
  const { data: budgetsRes } = useGetBudgetsQuery();
  const { data: catsRes } = useGetCategoriesQuery();
  const [upsertBudget, { isLoading }] = useUpsertBudgetMutation();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [limitText, setLimitText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const yearMonth = budgetsRes?.data.yearMonth ?? '';
  const budgets = budgetsRes?.data.budgets ?? [];
  const categories = (catsRes?.data.categories ?? []).filter((c) => !c.isSystem);

  async function handleSaveBudget(): Promise<void> {
    setError(null);
    const limitPaisa = parseBdtToPaisa(limitText);
    if (!yearMonth || !limitPaisa || limitPaisa <= 0) {
      setError('Enter a valid monthly budget amount');
      return;
    }
    try {
      await upsertBudget({
        yearMonth,
        categoryId: selectedCategoryId,
        limitPaisa,
      }).unwrap();
      setLimitText('');
    } catch {
      setError('Unable to save budget.');
    }
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4">
      <Text className="mb-3 text-xs font-semibold uppercase text-ink-muted">
        Active budgets ({yearMonth || '...'})
      </Text>
      {budgets.length === 0 ? (
        <View className="rounded-xl border border-surface-border bg-surface p-4">
          <Text className="text-xs text-ink-secondary">No budgets set for this month yet.</Text>
        </View>
      ) : (
        <View className="gap-2.5">
          {budgets.map((b) => (
            <View key={b.id} className="rounded-xl border border-surface-border bg-surface p-4">
              <View className="flex-row justify-between">
                <Text className="text-sm font-bold text-ink">
                  {b.categoryName ?? 'Overall monthly cap'}
                </Text>
                <Text
                  className={`text-xs font-semibold ${
                    b.percentUsed >= 100
                      ? 'text-danger'
                      : b.percentUsed >= 80
                        ? 'text-warning'
                        : 'text-brand'
                  }`}
                >
                  {b.percentUsed}%
                </Text>
              </View>
              <Text className="mt-1 text-xs text-ink-secondary">
                {formatBdtFromPaisa(b.spentPaisa)} of {formatBdtFromPaisa(b.limitPaisa)}
              </Text>
              <View className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <View
                  className={`h-2 rounded-full ${
                    b.percentUsed >= 100
                      ? 'bg-danger'
                      : b.percentUsed >= 80
                        ? 'bg-warning'
                        : 'bg-brand'
                  }`}
                  style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                />
              </View>
            </View>
          ))}
        </View>
      )}

      <View className="my-6 rounded-xl border border-surface-border bg-surface p-4">
        <Text className="mb-3 text-sm font-bold text-ink">Set or update budget</Text>
        {error ? <Text className="mb-2 text-xs text-danger">{error}</Text> : null}
        <View className="mb-3 flex-row flex-wrap gap-2">
          <Pressable
            onPress={() => setSelectedCategoryId(null)}
            accessibilityRole="button"
            className={`rounded-lg border px-3 py-1.5 ${
              selectedCategoryId === null
                ? 'border-brand bg-brand-tint'
                : 'border-surface-border bg-surface-muted'
            }`}
          >
            <Text className="text-xs font-semibold text-ink">Overall Month</Text>
          </Pressable>
          {categories.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => setSelectedCategoryId(c.id)}
              accessibilityRole="button"
              className={`rounded-lg border px-3 py-1.5 ${
                selectedCategoryId === c.id
                  ? 'border-brand bg-brand-tint'
                  : 'border-surface-border bg-surface-muted'
              }`}
            >
              <Text className="text-xs font-semibold text-ink">{c.name}</Text>
            </Pressable>
          ))}
        </View>
        <FormInput
          label="Monthly limit (BDT)"
          value={limitText}
          onChangeText={(t) => setLimitText(t.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          placeholder="e.g. 15000"
        />
        <PrimaryButton
          label="Save budget"
          isLoading={isLoading}
          onPress={() => void handleSaveBudget()}
        />
      </View>
    </ScrollView>
  );
}
