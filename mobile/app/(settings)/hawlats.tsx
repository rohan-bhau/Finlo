import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Trash2 } from 'lucide-react-native';
import {
  formatBdtFromPaisa,
  parseBdtToPaisa,
  type HawlatDirection,
  type HawlatDto,
  type WalletType,
} from '@finlo/shared';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { WalletIcon } from '../../src/components/WalletIcon';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import type { AppDispatch } from '../../src/store';
import {
  useCreateHawlatMutation,
  useDeleteHawlatMutation,
  useGetHawlatsQuery,
  useSettleHawlatMutation,
} from '../../src/store/hawlatApi';
import { useGetWalletsQuery } from '../../src/store/ledgerApi';
import { showToast } from '../../src/store/toastSlice';

type FilterTab = 'OPEN' | 'SETTLED' | 'ALL';

export default function HawlatsScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const { data: hawlatRes, isLoading } = useGetHawlatsQuery();
  const { data: walletsRes } = useGetWalletsQuery();
  const [createHawlat, { isLoading: isCreating }] = useCreateHawlatMutation();
  const [settleHawlat, { isLoading: isSettling }] = useSettleHawlatMutation();
  const [deleteHawlat] = useDeleteHawlatMutation();

  const wallets = walletsRes?.data.wallets ?? [];
  const summary = hawlatRes?.data;
  const items = summary?.items ?? [];

  const [direction, setDirection] = useState<HawlatDirection>('BORROWED');
  const [personName, setPersonName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [walletId, setWalletId] = useState('');
  const [note, setNote] = useState('');
  const [filter, setFilter] = useState<FilterTab>('OPEN');
  const [error, setError] = useState<string | null>(null);

  const [settlingItem, setSettlingItem] = useState<HawlatDto | null>(null);
  const [settleAmountText, setSettleAmountText] = useState('');
  const [settleWalletId, setSettleWalletId] = useState('');

  useEffect(() => {
    if (wallets.length > 0 && !walletId) {
      const cash = wallets.find((w) => w.type === 'CASH');
      setWalletId(cash?.id ?? wallets[0]!.id);
    }
  }, [wallets, walletId]);

  const selectedWallet = wallets.find((w) => w.id === walletId);
  const amountPaisa = parseBdtToPaisa(amountText);
  const isLendInsufficient = Boolean(
    direction === 'LENT' &&
      selectedWallet &&
      amountPaisa &&
      amountPaisa > selectedWallet.balancePaisa
  );

  async function handleCreate(): Promise<void> {
    setError(null);
    if (!personName.trim()) {
      setError('Enter the person name (e.g. Tanvir)');
      return;
    }
    if (!amountPaisa || amountPaisa <= 0) {
      setError('Enter an amount greater than 0');
      return;
    }
    if (!walletId) {
      setError('Select a wallet');
      return;
    }
    if (isLendInsufficient && selectedWallet) {
      setError(
        `${selectedWallet.name} has ${formatBdtFromPaisa(selectedWallet.balancePaisa)}. Not enough balance to lend.`
      );
      return;
    }

    try {
      await createHawlat({
        direction,
        personName: personName.trim(),
        amountPaisa,
        walletId,
        note: note.trim(),
      }).unwrap();
      setPersonName('');
      setAmountText('');
      setNote('');
      dispatch(
        showToast({
          variant: 'success',
          message:
            direction === 'BORROWED'
              ? `Borrowed ${formatBdtFromPaisa(amountPaisa)} added to ${selectedWallet?.name ?? 'wallet'}`
              : `Lent ${formatBdtFromPaisa(amountPaisa)} recorded`,
        })
      );
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Unable to save hawlat');
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  function openSettleModal(item: HawlatDto): void {
    setSettlingItem(item);
    setSettleAmountText(String(item.remainingPaisa / 100));
    setSettleWalletId(item.walletId || wallets[0]?.id || '');
  }

  async function handleConfirmSettle(): Promise<void> {
    if (!settlingItem) return;
    const payPaisa = parseBdtToPaisa(settleAmountText);
    if (!payPaisa || payPaisa <= 0) {
      dispatch(showToast({ variant: 'error', message: 'Enter a valid amount' }));
      return;
    }
    if (payPaisa > settlingItem.remainingPaisa) {
      dispatch(
        showToast({
          variant: 'error',
          message: `Maximum remaining is ${formatBdtFromPaisa(settlingItem.remainingPaisa)}`,
        })
      );
      return;
    }

    try {
      await settleHawlat({
        id: settlingItem.id,
        body: { amountPaisa: payPaisa, walletId: settleWalletId },
      }).unwrap();
      dispatch(
        showToast({
          variant: 'success',
          message:
            settlingItem.direction === 'BORROWED'
              ? `Repaid ${formatBdtFromPaisa(payPaisa)} to ${settlingItem.personName}`
              : `Received ${formatBdtFromPaisa(payPaisa)} back from ${settlingItem.personName}`,
        })
      );
      setSettlingItem(null);
    } catch (err) {
      dispatch(
        showToast({
          variant: 'error',
          message: extractApiErrorMessage(err, 'Unable to settle hawlat'),
        })
      );
    }
  }

  async function handleDelete(item: HawlatDto): Promise<void> {
    try {
      await deleteHawlat(item.id).unwrap();
      dispatch(showToast({ variant: 'info', message: 'Hawlat record removed' }));
    } catch (err) {
      dispatch(
        showToast({
          variant: 'error',
          message: extractApiErrorMessage(err, 'Unable to delete record'),
        })
      );
    }
  }

  const filteredItems = items.filter((item) => {
    if (filter === 'OPEN') return item.status !== 'SETTLED';
    if (filter === 'SETTLED') return item.status === 'SETTLED';
    return true;
  });

  return (
    <ScrollView
      className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950"
      keyboardShouldPersistTaps="handled"
    >
      <View className="mb-4 flex-row gap-3">
        <View className="flex-1 rounded-2xl border border-danger/30 bg-surface p-4 dark:bg-slate-900">
          <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
            You owe (Dhar nisi)
          </Text>
          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className="mt-1.5 text-xl font-bold text-danger"
          >
            {formatBdtFromPaisa(summary?.totalOwedByMePaisa ?? 0)}
          </Text>
        </View>
        <View className="flex-1 rounded-2xl border border-brand/30 bg-surface p-4 dark:bg-slate-900">
          <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
            Owed to you (Dhar disi)
          </Text>
          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className="mt-1.5 text-xl font-bold text-brand"
          >
            {formatBdtFromPaisa(summary?.totalOwedToMePaisa ?? 0)}
          </Text>
        </View>
      </View>

      <View className="mb-5 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-3 text-base font-bold text-ink dark:text-slate-50">
          Record Hawlat / Dhar
        </Text>

        <View className="mb-3 flex-row gap-2">
          <Pressable
            onPress={() => {
              setDirection('BORROWED');
              setError(null);
            }}
            accessibilityRole="button"
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border py-2.5 ${
              direction === 'BORROWED'
                ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <ArrowDownLeft size={16} color={direction === 'BORROWED' ? '#059669' : '#94A3B8'} />
            <Text
              className={`text-sm font-semibold ${
                direction === 'BORROWED'
                  ? 'text-brand-dark dark:text-emerald-300'
                  : 'text-ink-secondary dark:text-slate-300'
              }`}
            >
              Borrowed (Nisi)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setDirection('LENT');
              setError(null);
            }}
            accessibilityRole="button"
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border py-2.5 ${
              direction === 'LENT'
                ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <ArrowUpRight size={16} color={direction === 'LENT' ? '#059669' : '#94A3B8'} />
            <Text
              className={`text-sm font-semibold ${
                direction === 'LENT'
                  ? 'text-brand-dark dark:text-emerald-300'
                  : 'text-ink-secondary dark:text-slate-300'
              }`}
            >
              Lent (Disi)
            </Text>
          </Pressable>
        </View>

        {error ? (
          <View className="mb-3 rounded-xl border border-danger/30 bg-danger/10 p-3">
            <Text className="text-sm text-danger">{error}</Text>
          </View>
        ) : null}

        <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          {direction === 'BORROWED' ? 'Borrowed from' : 'Lent to'}
        </Text>
        <TextInput
          value={personName}
          onChangeText={setPersonName}
          placeholder="e.g. Tanvir"
          placeholderTextColor="#64748B"
          className="mb-3 h-11 rounded-xl border border-surface-border bg-surface-muted px-3.5 text-base text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          Amount (BDT)
        </Text>
        <TextInput
          value={amountText}
          onChangeText={(t) => setAmountText(t.replace(/[^0-9.]/g, ''))}
          placeholder="500"
          placeholderTextColor="#64748B"
          keyboardType="decimal-pad"
          className="mb-3 h-11 rounded-xl border border-surface-border bg-surface-muted px-3.5 text-base font-semibold text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          {direction === 'BORROWED' ? 'Add to wallet' : 'Deduct from wallet'}
        </Text>
        <View className="mb-3 flex-row flex-wrap gap-2">
          {wallets.map((w) => (
            <Pressable
              key={w.id}
              onPress={() => setWalletId(w.id)}
              accessibilityRole="button"
              className={`flex-row items-center gap-2 rounded-xl border px-3 py-2 ${
                walletId === w.id
                  ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                  : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <WalletIcon type={w.type} size={20} />
              <View>
                <Text className="text-xs font-semibold text-ink dark:text-slate-100">{w.name}</Text>
                <Text className="text-[11px] text-ink-muted dark:text-slate-400">
                  {formatBdtFromPaisa(w.balancePaisa)}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
          Note (optional)
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="e.g. For mess lunch, will pay back Friday"
          placeholderTextColor="#64748B"
          className="mb-4 h-11 rounded-xl border border-surface-border bg-surface-muted px-3.5 text-sm text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        <PrimaryButton
          label={direction === 'BORROWED' ? 'Add borrowed money' : 'Record money lent'}
          isLoading={isCreating}
          disabled={isLendInsufficient}
          onPress={() => void handleCreate()}
        />
      </View>

      <View className="mb-3 flex-row gap-2">
        {(['OPEN', 'SETTLED', 'ALL'] as const).map((tab) => (
          <Pressable
            key={tab}
            onPress={() => setFilter(tab)}
            accessibilityRole="button"
            className={`rounded-lg px-3.5 py-2 ${
              filter === tab
                ? 'bg-brand'
                : 'border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                filter === tab ? 'text-white' : 'text-ink-secondary dark:text-slate-300'
              }`}
            >
              {tab === 'OPEN' ? 'Active' : tab === 'SETTLED' ? 'Settled' : 'All'}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <View className="items-center py-8">
          <ActivityIndicator color="#059669" />
        </View>
      ) : filteredItems.length === 0 ? (
        <View className="mb-8 rounded-2xl border border-surface-border bg-surface p-6 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-center text-sm font-medium text-ink-secondary dark:text-slate-400">
            No {filter === 'OPEN' ? 'active' : filter === 'SETTLED' ? 'settled' : ''} hawlat records
            yet.
          </Text>
        </View>
      ) : (
        <View className="mb-10 gap-3">
          {filteredItems.map((item) => {
            const isBorrowed = item.direction === 'BORROWED';
            const isSettled = item.status === 'SETTLED';
            return (
              <View
                key={item.id}
                className="rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-2">
                    <View className="flex-row items-center gap-2">
                      <Text className="text-base font-bold text-ink dark:text-slate-50">
                        {item.personName}
                      </Text>
                      <View
                        className={`rounded-md px-2 py-0.5 ${
                          isSettled
                            ? 'bg-brand-tint dark:bg-emerald-950'
                            : isBorrowed
                              ? 'bg-danger/10'
                              : 'bg-brand-tint dark:bg-emerald-950'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-semibold ${
                            isSettled
                              ? 'text-brand'
                              : isBorrowed
                                ? 'text-danger'
                                : 'text-brand'
                          }`}
                        >
                          {isSettled ? 'Settled' : isBorrowed ? 'You owe' : 'Owes you'}
                        </Text>
                      </View>
                    </View>
                    <View className="mt-1.5 flex-row items-center gap-1.5">
                      <WalletIcon type={item.walletType as WalletType} size={16} />
                      <Text className="text-xs text-ink-muted dark:text-slate-400">
                        {item.walletName} • {item.occurredAt.slice(0, 10)}
                        {isSettled && item.settledAt
                          ? ` • Settled ${item.settledAt.slice(0, 10)}`
                          : ''}
                      </Text>
                    </View>
                    {item.note ? (
                      <Text className="mt-1 text-xs text-ink-secondary dark:text-slate-300">
                        {item.note}
                      </Text>
                    ) : null}
                  </View>

                  <View className="items-end">
                    <Text
                      style={{ fontVariant: ['tabular-nums'] }}
                      className={`text-base font-bold ${
                        isSettled
                          ? 'text-ink-muted line-through dark:text-slate-500'
                          : isBorrowed
                            ? 'text-danger'
                            : 'text-brand'
                      }`}
                    >
                      {formatBdtFromPaisa(isSettled ? item.amountPaisa : item.remainingPaisa)}
                    </Text>
                    {item.settledPaisa > 0 && !isSettled ? (
                      <Text className="text-[11px] text-ink-muted dark:text-slate-400">
                        Paid {formatBdtFromPaisa(item.settledPaisa)} of{' '}
                        {formatBdtFromPaisa(item.amountPaisa)}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View className="mt-3 flex-row items-center justify-end gap-2 border-t border-surface-border pt-3 dark:border-slate-800">
                  {!isSettled ? (
                    <Pressable
                      onPress={() => openSettleModal(item)}
                      accessibilityRole="button"
                      className="flex-row items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2"
                    >
                      <CheckCircle2 size={15} color="#FFFFFF" />
                      <Text className="text-xs font-semibold text-white">
                        {isBorrowed ? 'Repay' : 'Received back'}
                      </Text>
                    </Pressable>
                  ) : null}
                  {item.status !== 'PARTIAL' ? (
                    <Pressable
                      onPress={() => void handleDelete(item)}
                      accessibilityRole="button"
                      className="flex-row items-center gap-1 rounded-lg border border-surface-border px-3 py-2 dark:border-slate-700"
                    >
                      <Trash2 size={14} color="#94A3B8" />
                      <Text className="text-xs font-medium text-ink-secondary dark:text-slate-300">
                        Remove
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}

      <Modal
        visible={Boolean(settlingItem)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isSettling) setSettlingItem(null);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View className="w-full max-w-sm rounded-2xl border border-surface-border bg-surface p-5 dark:border-slate-700 dark:bg-slate-900">
            <Text className="text-lg font-bold text-ink dark:text-slate-50">
              {settlingItem?.direction === 'BORROWED'
                ? `Repay ${settlingItem.personName}`
                : `Receive back from ${settlingItem?.personName ?? ''}`}
            </Text>
            <Text className="mt-1 text-xs text-ink-muted dark:text-slate-400">
              Remaining: {formatBdtFromPaisa(settlingItem?.remainingPaisa ?? 0)} (you can also enter
              a partial amount)
            </Text>

            <Text className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
              Amount (BDT)
            </Text>
            <TextInput
              value={settleAmountText}
              onChangeText={(t) => setSettleAmountText(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              className="mb-3 h-11 rounded-xl border border-surface-border bg-surface-muted px-3.5 text-base font-semibold text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
              Wallet
            </Text>
            <View className="mb-4 flex-row flex-wrap gap-2">
              {wallets.map((w) => (
                <Pressable
                  key={w.id}
                  onPress={() => setSettleWalletId(w.id)}
                  accessibilityRole="button"
                  className={`flex-row items-center gap-1.5 rounded-lg border px-2.5 py-1.5 ${
                    settleWalletId === w.id
                      ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                      : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <WalletIcon type={w.type} size={16} />
                  <Text className="text-xs font-semibold text-ink dark:text-slate-100">
                    {w.name}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setSettlingItem(null)}
                disabled={isSettling}
                accessibilityRole="button"
                className="h-11 flex-1 items-center justify-center rounded-xl border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800"
              >
                <Text className="text-sm font-semibold text-ink dark:text-slate-100">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleConfirmSettle()}
                disabled={isSettling}
                accessibilityRole="button"
                className="h-11 flex-1 items-center justify-center rounded-xl bg-brand"
              >
                {isSettling ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="text-sm font-semibold text-white">Confirm</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
