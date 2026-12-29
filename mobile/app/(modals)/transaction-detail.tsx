import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { Lock, Trash2, X } from 'lucide-react-native';
import { formatBdtFromPaisa, parseBdtToPaisa, type TransactionDto } from '@finlo/shared';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { confirmAction } from '../../src/lib/confirm';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import type { AppDispatch } from '../../src/store';
import { showToast } from '../../src/store/toastSlice';
import {
  useDeleteTransactionMutation,
  useUpdateTransactionMutation,
} from '../../src/store/ledgerApi';
import { useGetMonthDetailQuery } from '../../src/store/phase3Api';

export default function TransactionDetailModal(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ txJson?: string }>();
  const tx: TransactionDto | null = params.txJson ? (JSON.parse(params.txJson) as TransactionDto) : null;

  const { data: monthRes } = useGetMonthDetailQuery(tx?.yearMonth ?? '', { skip: !tx });
  const [updateTx, { isLoading: isUpdating }] = useUpdateTransactionMutation();
  const [deleteTx, { isLoading: isDeleting }] = useDeleteTransactionMutation();

  const [amountText, setAmountText] = useState(tx ? String(tx.amountPaisa / 100) : '');
  const [description, setDescription] = useState(tx?.description ?? '');
  const [error, setError] = useState<string | null>(null);

  const isWritable = monthRes?.data.isWritable ?? false;

  if (!tx) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-surface-muted p-6">
        <Text className="text-sm text-ink-secondary">Transaction details unavailable.</Text>
      </SafeAreaView>
    );
  }

  const currentTx = tx;

  async function handleSave(): Promise<void> {
    setError(null);
    const amountPaisa = parseBdtToPaisa(amountText);
    if (!amountPaisa || amountPaisa <= 0) {
      setError('Enter a valid amount greater than 0');
      return;
    }
    if (!description.trim()) {
      setError('Description is required');
      return;
    }

    try {
      await updateTx({
        id: currentTx.id,
        body: { amountPaisa, description: description.trim() },
      }).unwrap();
      dispatch(showToast({ variant: 'success', message: 'Transaction updated' }));
      router.back();
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Unable to update transaction. This month may be locked.');
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  function confirmDelete(): void {
    confirmAction(
      'Delete transaction',
      currentTx.type === 'TRANSFER'
        ? 'Deleting this transfer will also remove any linked auto-charge expense and restore wallet balances.'
        : 'This will remove the entry and restore your wallet balance.',
      'Delete',
      () => {
        dispatch(showToast({ variant: 'success', message: 'Transaction deleted' }));
        router.back();
        void deleteTx(currentTx.id)
          .unwrap()
          .catch((err: unknown) => {
            dispatch(
              showToast({
                variant: 'error',
                message: extractApiErrorMessage(err, 'Unable to delete transaction.'),
              })
            );
          });
      }
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted dark:bg-slate-950">
      <View className="flex-row items-center justify-between border-b border-surface-border bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <Text className="text-lg font-bold text-ink dark:text-slate-50">Transaction details</Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          className="h-10 w-10 items-center justify-center"
        >
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView className="flex-1 px-4 pt-4">
        {!isWritable ? (
          <View className="mb-4 flex-row items-center gap-2 rounded-xl border border-surface-border bg-surface p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <Lock size={16} color={colors.inkSecondary} />
            <Text className="flex-1 text-sm text-ink-secondary dark:text-slate-300">
              {currentTx.yearMonth} is permanently locked. This entry is read-only.
            </Text>
          </View>
        ) : null}

        {error ? (
          <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
            <Text className="text-sm text-danger">{error}</Text>
          </View>
        ) : null}

        <View className="gap-2 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
            {currentTx.type}
          </Text>
          <Text className="text-2xl font-bold text-ink dark:text-slate-50">
            {formatBdtFromPaisa(currentTx.amountPaisa)}
          </Text>
          <Text className="text-sm text-ink-secondary dark:text-slate-300">
            Wallet: {currentTx.walletName}
            {currentTx.toWalletName ? ` -> ${currentTx.toWalletName}` : ''}
          </Text>
          {currentTx.categoryName ? (
            <Text className="text-sm text-ink-secondary dark:text-slate-300">
              Category: {currentTx.categoryName}
            </Text>
          ) : null}
          <Text className="text-xs text-ink-muted dark:text-slate-400">
            Month: {currentTx.yearMonth} | Recorded: {currentTx.occurredAt.slice(0, 10)}
          </Text>
        </View>

        {isWritable ? (
          <View className="mt-5 gap-4 pb-8">
            <View>
              <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Amount (BDT)
              </Text>
              <TextInput
                value={amountText}
                onChangeText={(t) => setAmountText(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                className="h-12 rounded-xl border border-surface-border bg-surface px-4 text-base font-semibold text-ink dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </View>

            <View>
              <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Description
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                className="h-12 rounded-xl border border-surface-border bg-surface px-4 text-base text-ink dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </View>

            <PrimaryButton
              label="Save changes"
              isLoading={isUpdating}
              onPress={() => void handleSave()}
            />

            <Pressable
              onPress={confirmDelete}
              disabled={isDeleting}
              accessibilityRole="button"
              className="mt-2 h-12 flex-row items-center justify-center gap-2 rounded-xl bg-danger active:opacity-90"
            >
              <Trash2 size={16} color="#FFFFFF" />
              <Text className="text-base font-semibold text-white">Delete transaction</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
