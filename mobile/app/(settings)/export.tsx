import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { CheckCircle2, FileSpreadsheet, FileText } from 'lucide-react-native';
import { mobileEnv } from '../../src/config/env';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import type { AppDispatch } from '../../src/store';
import {
  useCreateExportTicketMutation,
  useGetMonthCardsQuery,
} from '../../src/store/phase3Api';
import { showToast } from '../../src/store/toastSlice';

type ExportFormat = 'xlsx' | 'csv' | 'json';

export default function ExportDataScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const { colors } = useAppTheme();
  const { data: monthsRes } = useGetMonthCardsQuery();
  const [createTicket, { isLoading }] = useCreateExportTicketMutation();

  const [selectedMonth, setSelectedMonth] = useState<string | undefined>(undefined);
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const months = monthsRes?.data.months ?? [];

  async function handleDownload(): Promise<void> {
    setError(null);
    setStatusMessage(null);

    try {
      const res = await createTicket({
        ...(selectedMonth ? { yearMonth: selectedMonth } : {}),
        format,
      }).unwrap();

      const downloadUrl = `${mobileEnv.EXPO_PUBLIC_API_URL}${res.data.downloadPath}`;

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const anchor = document.createElement('a');
        anchor.href = downloadUrl;
        anchor.download = res.data.filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } else {
        await Linking.openURL(downloadUrl);
      }

      setStatusMessage(`Download started: ${res.data.filename}`);
      dispatch(showToast({ variant: 'success', message: `Downloading ${res.data.filename}` }));
    } catch {
      const msg = 'Unable to prepare your export file. Check server connection and retry.';
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      {error ? (
        <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
          <Text className="text-sm text-danger">{error}</Text>
        </View>
      ) : null}

      {statusMessage ? (
        <View className="mb-4 flex-row items-center gap-2 rounded-xl border border-brand/30 bg-brand-tint p-3.5 dark:bg-emerald-950">
          <CheckCircle2 size={18} color={colors.brand} />
          <Text className="flex-1 text-sm font-medium text-brand-dark dark:text-emerald-300">
            {statusMessage}
          </Text>
        </View>
      ) : null}

      <View className="rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          Select month
        </Text>
        <View className="mb-5 flex-row flex-wrap gap-2">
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
          File format
        </Text>
        <View className="mb-5 gap-2.5">
          <Pressable
            onPress={() => setFormat('xlsx')}
            accessibilityRole="button"
            className={`flex-row items-center gap-3 rounded-xl border p-3.5 ${
              format === 'xlsx'
                ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <FileSpreadsheet size={22} color={colors.brand} />
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink dark:text-slate-100">
                Excel workbook (.xlsx)
              </Text>
              <Text className="text-xs text-ink-secondary dark:text-slate-400">
                Formatted spreadsheet with BDT numeric columns for Excel & Sheets
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => setFormat('csv')}
            accessibilityRole="button"
            className={`flex-row items-center gap-3 rounded-xl border p-3.5 ${
              format === 'csv'
                ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <FileText size={22} color={colors.info} />
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink dark:text-slate-100">
                CSV file (.csv)
              </Text>
              <Text className="text-xs text-ink-secondary dark:text-slate-400">
                Universal comma-separated spreadsheet file
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => setFormat('json')}
            accessibilityRole="button"
            className={`flex-row items-center justify-between rounded-xl border px-3.5 py-2.5 ${
              format === 'json'
                ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <Text className="text-sm font-semibold text-ink dark:text-slate-100">
              JSON backup (.json)
            </Text>
            <Text className="text-xs text-ink-muted dark:text-slate-400">Structured data</Text>
          </Pressable>
        </View>

        <PrimaryButton
          label={
            format === 'xlsx'
              ? 'Download Excel (.xlsx)'
              : format === 'csv'
                ? 'Download CSV (.csv)'
                : 'Download JSON (.json)'
          }
          isLoading={isLoading}
          onPress={() => void handleDownload()}
        />
      </View>
    </ScrollView>
  );
}
