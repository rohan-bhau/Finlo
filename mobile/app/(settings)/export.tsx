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
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4">
      {error ? (
        <View className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-3">
          <Text className="text-xs text-danger">{error}</Text>
        </View>
      ) : null}

      <View className="rounded-xl border border-surface-border bg-surface p-4">
        <Text className="mb-2 text-xs font-semibold uppercase text-ink-muted">Select month</Text>
        <View className="mb-4 flex-row flex-wrap gap-2">
          <Pressable
            onPress={() => setSelectedMonth(undefined)}
            accessibilityRole="button"
            className={`rounded-lg border px-3 py-1.5 ${
              selectedMonth === undefined
                ? 'border-brand bg-brand-tint'
                : 'border-surface-border bg-surface-muted'
            }`}
          >
            <Text className="text-xs font-semibold text-ink">All months</Text>
          </Pressable>
          {months.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => setSelectedMonth(m.yearMonth)}
              accessibilityRole="button"
              className={`rounded-lg border px-3 py-1.5 ${
                selectedMonth === m.yearMonth
                  ? 'border-brand bg-brand-tint'
                  : 'border-surface-border bg-surface-muted'
              }`}
            >
              <Text className="text-xs font-semibold text-ink">{m.yearMonth}</Text>
            </Pressable>
          ))}
        </View>

        <Text className="mb-2 text-xs font-semibold uppercase text-ink-muted">Format</Text>
        <View className="mb-5 flex-row gap-2">
          {(['csv', 'json'] as const).map((fmt) => (
            <Pressable
              key={fmt}
              onPress={() => setFormat(fmt)}
              accessibilityRole="button"
              className={`flex-1 items-center rounded-lg border py-2.5 ${
                format === fmt
                  ? 'border-brand bg-brand-tint'
                  : 'border-surface-border bg-surface-muted'
              }`}
            >
              <Text className="text-xs font-semibold uppercase text-ink">{fmt}</Text>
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
