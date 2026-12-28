import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import {
  useGetMonthCardsQuery,
  useLazyExportLedgerDataQuery,
} from '../../src/store/phase3Api';

export default function ExportDataScreen(): JSX.Element {
  const { data: monthsRes } = useGetMonthCardsQuery();
  const [triggerExport, { isFetching }] = useLazyExportLedgerDataQuery();

  const [selectedMonth, setSelectedMonth] = useState<string | undefined>(undefined);
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [error, setError] = useState<string | null>(null);

  const months = monthsRes?.data.months ?? [];

  async function handleExport(): Promise<void> {
    setError(null);
    try {
      const res = await triggerExport({
        ...(selectedMonth ? { yearMonth: selectedMonth } : {}),
        format,
      }).unwrap();

      await Share.share({
        title: res.data.filename,
        message: res.data.content,
      });
    } catch {
      setError('Unable to export ledger data.');
    }
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      {error ? (
        <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
          <Text className="text-sm text-danger">{error}</Text>
        </View>
      ) : null}

      <View className="rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          Select month
        </Text>
        <View className="mb-4 flex-row flex-wrap gap-2">
          <Pressable
            onPress={() => setSelectedMonth(undefined)}
            accessibilityRole="button"
            className={`rounded-lg border px-3.5 py-2 ${
              selectedMonth === undefined
                ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <Text className="text-sm font-semibold text-ink dark:text-slate-100">All months</Text>
          </Pressable>
          {months.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => setSelectedMonth(m.yearMonth)}
              accessibilityRole="button"
              className={`rounded-lg border px-3.5 py-2 ${
                selectedMonth === m.yearMonth
                  ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                  : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                {m.yearMonth}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          Format
        </Text>
        <View className="mb-5 flex-row gap-2">
          {(['csv', 'json'] as const).map((fmt) => (
            <Pressable
              key={fmt}
              onPress={() => setFormat(fmt)}
              accessibilityRole="button"
              className={`flex-1 items-center rounded-xl border py-3 ${
                format === fmt
                  ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                  : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <Text className="text-sm font-semibold uppercase text-ink dark:text-slate-100">
                {fmt}
              </Text>
            </Pressable>
          ))}
        </View>

        <PrimaryButton
          label={`Export ${format.toUpperCase()}`}
          isLoading={isFetching}
          onPress={() => void handleExport()}
        />
      </View>
    </ScrollView>
  );
}
