import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { X } from 'lucide-react-native';
import {
  calculateCashoutCharge,
  formatBdtFromPaisa,
  parseBdtToPaisa,
  type ChargeMode,
  type ChargeProvider,
  type ChargeRuleDto,
  type HawlatDirection,
  type RepeatSuggestionDto,
  type WalletType,
} from '@finlo/shared';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { WalletIcon } from '../../src/components/WalletIcon';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import type { AppDispatch } from '../../src/store';
import { showToast } from '../../src/store/toastSlice';
import { useCreateHawlatMutation } from '../../src/store/hawlatApi';
import {
  useCreateExpenseMutation,
  useCreateIncomeMutation,
  useCreateTransferMutation,
  useGetCategoriesQuery,
  useGetChargeRulesQuery,
  useGetIncomeSourcesQuery,
  useGetMonthlyChargeUsageQuery,
  useGetRepeatSuggestionsQuery,
  useGetWalletsQuery,
} from '../../src/store/ledgerApi';

type EntryMode = 'expense' | 'income' | 'transfer' | 'hawlat';

function mapWalletTypeToProvider(type: WalletType): ChargeProvider | null {
  if (type === 'BKASH') return 'BKASH';
  if (type === 'NAGAD') return 'NAGAD';
  if (type === 'ROCKET') return 'ROCKET';
  if (type === 'BANK') return 'BANK_ATM';
  return null;
}

export default function QuickAddModal(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ mode?: string; walletId?: string }>();
  const initialMode: EntryMode =
    params.mode === 'income' || params.mode === 'transfer' || params.mode === 'hawlat'
      ? params.mode
      : 'expense';

  const [mode, setMode] = useState<EntryMode>(initialMode);
  const [hawlatDirection, setHawlatDirection] = useState<HawlatDirection>('BORROWED');
  const [personName, setPersonName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [selectedWalletId, setSelectedWalletId] = useState(params.walletId ?? '');
  const [toWalletId, setToWalletId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [selectedChargeMode, setSelectedChargeMode] = useState<ChargeMode | 'NONE'>('NONE');
  const [customChargeText, setCustomChargeText] = useState('');
  const [isEditingCharge, setIsEditingCharge] = useState(false);
  const [usedSuggestion, setUsedSuggestion] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: walletsRes } = useGetWalletsQuery();
  const { data: categoriesRes } = useGetCategoriesQuery();
  const { data: sourcesRes } = useGetIncomeSourcesQuery();
  const { data: rulesRes } = useGetChargeRulesQuery();
  const { data: usageRes } = useGetMonthlyChargeUsageQuery();
  const { data: suggestionsRes } = useGetRepeatSuggestionsQuery();

  const [createExpense, { isLoading: isSavingExpense }] = useCreateExpenseMutation();
  const [createIncome, { isLoading: isSavingIncome }] = useCreateIncomeMutation();
  const [createTransfer, { isLoading: isSavingTransfer }] = useCreateTransferMutation();
  const [createHawlat, { isLoading: isSavingHawlat }] = useCreateHawlatMutation();

  const wallets = walletsRes?.data.wallets ?? [];
  const categories = (categoriesRes?.data.categories ?? []).filter((c) => !c.isSystem);
  const sources = sourcesRes?.data.sources ?? [];
  const chargeRules = rulesRes?.data.rules ?? [];
  const usage = usageRes?.data;
  const suggestions = suggestionsRes?.data.suggestions ?? [];

  useEffect(() => {
    if (wallets.length > 0 && !selectedWalletId) {
      const cash = wallets.find((w) => w.type === 'CASH');
      const bkash = wallets.find((w) => w.type === 'BKASH');
      if (mode === 'transfer') {
        setSelectedWalletId(bkash?.id ?? wallets[0]!.id);
        setToWalletId(cash?.id ?? wallets[1]?.id ?? wallets[0]!.id);
      } else {
        setSelectedWalletId(cash?.id ?? wallets[0]!.id);
      }
    }
  }, [wallets, selectedWalletId, mode]);

  useEffect(() => {
    if (categories.length > 0 && !selectedCategoryId) {
      setSelectedCategoryId(categories[0]!.id);
    }
  }, [categories, selectedCategoryId]);

  useEffect(() => {
    if (sources.length > 0 && !selectedSourceId) {
      setSelectedSourceId(sources[0]!.id);
    }
  }, [sources, selectedSourceId]);

  const fromWallet = wallets.find((w) => w.id === selectedWalletId);
  const toWallet = wallets.find((w) => w.id === toWalletId);
  const activeProvider = fromWallet ? mapWalletTypeToProvider(fromWallet.type) : null;

  const providerRules: ChargeRuleDto[] = useMemo(() => {
    if (!activeProvider) return [];
    return chargeRules.filter((r) => r.provider === activeProvider && r.isActive);
  }, [activeProvider, chargeRules]);

  useEffect(() => {
    if (mode === 'transfer' && toWallet?.type === 'CASH' && providerRules.length > 0) {
      setSelectedChargeMode(providerRules[0]!.mode);
    } else {
      setSelectedChargeMode('NONE');
    }
    setIsEditingCharge(false);
    setCustomChargeText('');
  }, [mode, selectedWalletId, toWallet?.type, providerRules]);

  const amountPaisa = parseBdtToPaisa(amountText);
  const overridePaisa =
    isEditingCharge && customChargeText.trim().length > 0
      ? parseBdtToPaisa(customChargeText)
      : null;

  const chargePreview = useMemo(() => {
    if (mode !== 'transfer' || !amountPaisa || amountPaisa <= 0 || selectedChargeMode === 'NONE') {
      return null;
    }
    const rule = providerRules.find((r) => r.mode === selectedChargeMode);
    if (!rule) return null;
    const normalBkash = chargeRules.find(
      (r) => r.provider === 'BKASH' && r.mode === 'NORMAL_AGENT'
    );
    return calculateCashoutCharge({
      amountPaisa,
      rule,
      fallbackNormalRatePpm: normalBkash?.ratePpm ?? 18500,
      usedMonthlyQuotaPaisa: usage?.bkashPriyoUsedPaisa ?? 0,
      usedMonthlyTier1Count: usage?.npsbOtherAtmUsedCount ?? 0,
      overrideChargePaisa: overridePaisa,
    });
  }, [mode, amountPaisa, selectedChargeMode, providerRules, chargeRules, usage, overridePaisa]);

  const activeCategory = categories.find((c) => c.id === selectedCategoryId);

  const requiredPaisa = useMemo(() => {
    if (!amountPaisa || amountPaisa <= 0) return 0;
    if (mode === 'expense') return amountPaisa;
    if (mode === 'transfer') return amountPaisa + (chargePreview?.chargePaisa ?? 0);
    if (mode === 'hawlat' && hawlatDirection === 'LENT') return amountPaisa;
    return 0;
  }, [mode, hawlatDirection, amountPaisa, chargePreview]);

  const isInsufficientBalance = Boolean(
    fromWallet && requiredPaisa > 0 && fromWallet.balancePaisa < requiredPaisa
  );
  const shortagePaisa =
    fromWallet && isInsufficientBalance ? requiredPaisa - fromWallet.balancePaisa : 0;
  const alternativeWallet = useMemo(() => {
    if (!isInsufficientBalance) return null;
    return wallets.find((w) => w.id !== selectedWalletId && w.balancePaisa >= requiredPaisa) ?? null;
  }, [isInsufficientBalance, wallets, selectedWalletId, requiredPaisa]);

  function applySuggestion(item: RepeatSuggestionDto): void {
    setAmountText(String(item.amountPaisa / 100));
    setSelectedCategoryId(item.categoryId);
    setSelectedWalletId(item.walletId);
    setDescription(item.description);
    setUsedSuggestion(true);
  }

  async function handleSubmit(): Promise<void> {
    setError(null);
    if (!amountPaisa || amountPaisa <= 0) {
      const msg = 'Enter an amount greater than 0';
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
      return;
    }
    if (!selectedWalletId) {
      const msg = 'Select a wallet';
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
      return;
    }
    if (isInsufficientBalance && fromWallet) {
      const msg = `Insufficient balance in ${fromWallet.name}. Available: ${formatBdtFromPaisa(fromWallet.balancePaisa)}, needed: ${formatBdtFromPaisa(requiredPaisa)}.`;
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
      return;
    }

    try {
      if (mode === 'expense') {
        if (!selectedCategoryId) {
          const msg = 'Select a category';
          setError(msg);
          dispatch(showToast({ variant: 'error', message: msg }));
          return;
        }
        if (!description.trim()) {
          const msg = 'Choose a description chip or type a short note';
          setError(msg);
          dispatch(showToast({ variant: 'error', message: msg }));
          return;
        }
        // Optimistic cache updates apply immediately; close modal right away for instant feel
        const promise = createExpense({
          amountPaisa,
          walletId: selectedWalletId,
          categoryId: selectedCategoryId,
          description: description.trim(),
          createdVia: usedSuggestion ? 'QUICK_SUGGESTION' : 'MANUAL',
        }).unwrap();
        dispatch(
          showToast({
            variant: 'success',
            message: `Expense ${formatBdtFromPaisa(amountPaisa)} saved`,
          })
        );
        router.back();
        promise.catch((err: unknown) => {
          dispatch(
            showToast({
              variant: 'error',
              message: extractApiErrorMessage(err, 'Failed to save expense. Reverted.'),
            })
          );
        });
        return;
      } else if (mode === 'income') {
        const sourceName = sources.find((s) => s.id === selectedSourceId)?.name ?? 'Income';
        const promise = createIncome({
          amountPaisa,
          walletId: selectedWalletId,
          incomeSourceId: selectedSourceId,
          description: description.trim() || `Received from ${sourceName}`,
        }).unwrap();
        dispatch(
          showToast({
            variant: 'success',
            message: `Received ${formatBdtFromPaisa(amountPaisa)} recorded`,
          })
        );
        router.back();
        promise.catch((err: unknown) => {
          dispatch(
            showToast({
              variant: 'error',
              message: extractApiErrorMessage(err, 'Failed to record income. Reverted.'),
            })
          );
        });
        return;
      } else if (mode === 'hawlat') {
        if (!personName.trim()) {
          const msg = 'Enter the person name (e.g. Tanvir)';
          setError(msg);
          dispatch(showToast({ variant: 'error', message: msg }));
          return;
        }
        await createHawlat({
          direction: hawlatDirection,
          personName: personName.trim(),
          amountPaisa,
          walletId: selectedWalletId,
          note: description.trim(),
        }).unwrap();
        dispatch(
          showToast({
            variant: 'success',
            message:
              hawlatDirection === 'BORROWED'
                ? `Borrowed ${formatBdtFromPaisa(amountPaisa)} from ${personName.trim()}`
                : `Lent ${formatBdtFromPaisa(amountPaisa)} to ${personName.trim()}`,
          })
        );
        router.back();
        return;
      } else {
        if (!toWalletId || toWalletId === selectedWalletId) {
          const msg = 'Choose a different destination wallet';
          setError(msg);
          dispatch(showToast({ variant: 'error', message: msg }));
          return;
        }
        await createTransfer({
          amountPaisa,
          walletId: selectedWalletId,
          toWalletId,
          description: description.trim() || undefined,
          chargeProvider:
            selectedChargeMode !== 'NONE' && activeProvider ? activeProvider : null,
          chargeMode: selectedChargeMode !== 'NONE' ? selectedChargeMode : null,
          overrideChargePaisa: overridePaisa,
        }).unwrap();
        dispatch(
          showToast({
            variant: 'success',
            message: `Transfer ${formatBdtFromPaisa(amountPaisa)} completed`,
          })
        );
        router.back();
      }
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(
        err,
        'Failed to save entry. Please check your connection and try again.'
      );
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  const isBusy = isSavingExpense || isSavingIncome || isSavingTransfer || isSavingHawlat;

  return (
    <SafeAreaView className="flex-1 bg-surface-muted dark:bg-slate-950">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="flex-row items-center justify-between border-b border-surface-border bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-lg font-bold text-ink dark:text-slate-50">New entry</Text>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="h-10 w-10 items-center justify-center rounded-full"
          >
            <X size={22} color={colors.ink} />
          </Pressable>
        </View>

        <View className="flex-row gap-1.5 bg-surface px-4 pb-3 pt-2 dark:bg-slate-900">
          {(
            [
              { key: 'expense', label: 'Expense' },
              { key: 'income', label: 'Receive' },
              { key: 'transfer', label: 'Cash-out' },
              { key: 'hawlat', label: 'Hawlat' },
            ] as const
          ).map((tab) => (
            <Pressable
              key={tab.key}
              onPress={() => {
                setMode(tab.key);
                setError(null);
              }}
              accessibilityRole="button"
              className={`flex-1 items-center rounded-lg py-2.5 ${
                mode === tab.key ? 'bg-brand' : 'bg-surface-muted dark:bg-slate-800'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  mode === tab.key ? 'text-white' : 'text-ink-secondary dark:text-slate-300'
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView className="flex-1 px-4 pt-4" keyboardShouldPersistTaps="handled">
          {error ? (
            <View className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
              <Text className="text-sm text-danger">{error}</Text>
            </View>
          ) : null}

          <View className="mb-4 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
            <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
              Amount (BDT)
            </Text>
            <TextInput
              value={amountText}
              onChangeText={(text) => {
                setAmountText(text.replace(/[^0-9.]/g, ''));
                setUsedSuggestion(false);
              }}
              placeholder="0"
              placeholderTextColor="#64748B"
              keyboardType="decimal-pad"
              accessibilityLabel="Amount in BDT"
              className="mt-1.5 text-3xl font-bold text-ink dark:text-slate-50"
            />
          </View>

          {isInsufficientBalance && fromWallet ? (
            <View className="mb-4 rounded-2xl border border-danger/35 bg-danger/10 p-3.5">
              <Text className="text-sm font-semibold text-danger">
                Not enough balance in {fromWallet.name}
              </Text>
              <Text className="mt-1 text-xs text-ink-secondary dark:text-slate-300">
                Available: {formatBdtFromPaisa(fromWallet.balancePaisa)} — short by{' '}
                {formatBdtFromPaisa(shortagePaisa)}.
              </Text>
              <View className="mt-3 flex-row flex-wrap gap-2">
                {alternativeWallet ? (
                  <Pressable
                    onPress={() => {
                      setSelectedWalletId(alternativeWallet.id);
                      setError(null);
                    }}
                    accessibilityRole="button"
                    className="rounded-lg bg-brand px-3 py-2"
                  >
                    <Text className="text-xs font-semibold text-white">
                      Use {alternativeWallet.name} ({formatBdtFromPaisa(alternativeWallet.balancePaisa)})
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => {
                    setMode('hawlat');
                    setHawlatDirection('BORROWED');
                    setError(null);
                  }}
                  accessibilityRole="button"
                  className="rounded-lg border border-brand bg-surface px-3 py-2 dark:bg-slate-900"
                >
                  <Text className="text-xs font-semibold text-brand">Record Hawlat (Dhar)</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMode('income');
                    setError(null);
                  }}
                  accessibilityRole="button"
                  className="rounded-lg border border-surface-border bg-surface px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <Text className="text-xs font-semibold text-ink dark:text-slate-200">
                    Add Receive first
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {mode === 'expense' && suggestions.length > 0 ? (
            <View className="mb-4">
              <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Quick repeat
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {suggestions.map((item) => (
                    <Pressable
                      key={`${item.description}-${item.amountPaisa}`}
                      onPress={() => applySuggestion(item)}
                      accessibilityRole="button"
                      className="rounded-xl border border-surface-border bg-surface px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                        {item.description}
                      </Text>
                      <Text className="text-xs font-semibold text-brand">
                        {formatBdtFromPaisa(item.amountPaisa)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          ) : null}

          <View className="mb-4">
            <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
              {mode === 'transfer' ? 'From wallet' : mode === 'income' ? 'To wallet' : 'Wallet'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2.5">
                {wallets.map((w) => (
                  <Pressable
                    key={w.id}
                    onPress={() => setSelectedWalletId(w.id)}
                    accessibilityRole="button"
                    className={`flex-row items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${
                      selectedWalletId === w.id
                        ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                        : 'border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <WalletIcon type={w.type} size={26} />
                    <View>
                      <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                        {w.name}
                      </Text>
                      <Text className="text-xs text-ink-muted dark:text-slate-400">
                        {formatBdtFromPaisa(w.balancePaisa)}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          {mode === 'transfer' ? (
            <>
              <View className="mb-4">
                <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                  To wallet
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2.5">
                    {wallets
                      .filter((w) => w.id !== selectedWalletId)
                      .map((w) => (
                        <Pressable
                          key={w.id}
                          onPress={() => setToWalletId(w.id)}
                          accessibilityRole="button"
                          className={`flex-row items-center gap-2 rounded-xl border px-3.5 py-2.5 ${
                            toWalletId === w.id
                              ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                              : 'border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                          }`}
                        >
                          <WalletIcon type={w.type} size={22} />
                          <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                            {w.name}
                          </Text>
                        </Pressable>
                      ))}
                  </View>
                </ScrollView>
              </View>

              {providerRules.length > 0 ? (
                <View className="mb-4">
                  <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                    Cash-out / ATM charge mode
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {providerRules.map((rule) => (
                      <Pressable
                        key={rule.id}
                        onPress={() => setSelectedChargeMode(rule.mode)}
                        accessibilityRole="button"
                        className={`rounded-xl border px-3.5 py-2 ${
                          selectedChargeMode === rule.mode
                            ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                            : 'border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                          {rule.label}
                        </Text>
                      </Pressable>
                    ))}
                    <Pressable
                      onPress={() => setSelectedChargeMode('NONE')}
                      accessibilityRole="button"
                      className={`rounded-xl border px-3.5 py-2 ${
                        selectedChargeMode === 'NONE'
                          ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                          : 'border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                        No Charge
                      </Text>
                    </Pressable>
                  </View>

                  {activeProvider === 'BKASH' && selectedChargeMode === 'PRIYO_AGENT' && usage ? (
                    <Text className="mt-2 text-xs text-ink-secondary dark:text-slate-400">
                      Priyo monthly quota used: {formatBdtFromPaisa(usage.bkashPriyoUsedPaisa)} /{' '}
                      {formatBdtFromPaisa(usage.bkashPriyoQuotaPaisa)}
                    </Text>
                  ) : null}

                  {activeProvider === 'BANK_ATM' &&
                  selectedChargeMode === 'OTHER_BANK_ATM' &&
                  usage ? (
                    <Text className="mt-2 text-xs text-ink-secondary dark:text-slate-400">
                      Other-bank ATM withdrawals this month: {usage.npsbOtherAtmUsedCount} /{' '}
                      {usage.npsbOtherAtmTier1Limit} at 15 BDT
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {chargePreview ? (
                <View className="mb-4 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                      Auto-charge preview
                    </Text>
                    <Pressable
                      onPress={() => setIsEditingCharge((prev) => !prev)}
                      accessibilityRole="button"
                    >
                      <Text className="text-xs font-semibold text-brand">
                        {isEditingCharge ? 'Use auto rate' : 'Edit charge'}
                      </Text>
                    </Pressable>
                  </View>

                  {isEditingCharge ? (
                    <TextInput
                      value={customChargeText}
                      onChangeText={(t) => setCustomChargeText(t.replace(/[^0-9.]/g, ''))}
                      placeholder="Actual charge in BDT"
                      placeholderTextColor="#64748B"
                      keyboardType="decimal-pad"
                      className="mt-2 h-11 rounded-xl border border-surface-border bg-surface-muted px-3 text-sm text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  ) : null}

                  <View className="mt-2 gap-1">
                    <Text className="text-sm text-ink dark:text-slate-100">
                      Auto expense: {formatBdtFromPaisa(chargePreview.chargePaisa)}
                    </Text>
                    <Text className="text-sm font-semibold text-ink dark:text-slate-50">
                      Total deducted from {fromWallet?.name}:{' '}
                      {formatBdtFromPaisa(chargePreview.totalDeductedPaisa)}
                    </Text>
                    <Text className="text-xs text-ink-muted dark:text-slate-400">
                      Description: {chargePreview.autoDescription}
                    </Text>
                  </View>

                  {chargePreview.warningMessage ? (
                    <Text className="mt-2 text-xs font-medium text-warning">
                      {chargePreview.warningMessage}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </>
          ) : null}

          {mode === 'hawlat' ? (
            <View className="mb-4 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
              <View className="mb-3 flex-row items-center justify-between">
                <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                  Hawlat type
                </Text>
                <Pressable
                  onPress={() => router.replace('/(settings)/hawlats')}
                  accessibilityRole="button"
                >
                  <Text className="text-xs font-semibold text-brand">View & repay all</Text>
                </Pressable>
              </View>
              <View className="mb-3 flex-row gap-2">
                <Pressable
                  onPress={() => {
                    setHawlatDirection('BORROWED');
                    setError(null);
                  }}
                  accessibilityRole="button"
                  className={`flex-1 items-center rounded-xl border py-2.5 ${
                    hawlatDirection === 'BORROWED'
                      ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                      : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      hawlatDirection === 'BORROWED'
                        ? 'text-brand-dark dark:text-emerald-300'
                        : 'text-ink-secondary dark:text-slate-300'
                    }`}
                  >
                    Borrowed (Dhar nisi)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setHawlatDirection('LENT');
                    setError(null);
                  }}
                  accessibilityRole="button"
                  className={`flex-1 items-center rounded-xl border py-2.5 ${
                    hawlatDirection === 'LENT'
                      ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                      : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      hawlatDirection === 'LENT'
                        ? 'text-brand-dark dark:text-emerald-300'
                        : 'text-ink-secondary dark:text-slate-300'
                    }`}
                  >
                    Lent (Dhar disi)
                  </Text>
                </Pressable>
              </View>
              <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                {hawlatDirection === 'BORROWED' ? 'Borrowed from' : 'Lent to'}
              </Text>
              <TextInput
                value={personName}
                onChangeText={setPersonName}
                placeholder="e.g. Tanvir"
                placeholderTextColor="#64748B"
                className="h-11 rounded-xl border border-surface-border bg-surface-muted px-3.5 text-base text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </View>
          ) : null}

          {mode === 'expense' ? (
            <View className="mb-4">
              <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Category
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {categories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    onPress={() => setSelectedCategoryId(cat.id)}
                    accessibilityRole="button"
                    className={`rounded-xl border px-3.5 py-2 ${
                      selectedCategoryId === cat.id
                        ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                        : 'border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {mode === 'income' ? (
            <View className="mb-4">
              <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                Source
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {sources.map((src) => (
                  <Pressable
                    key={src.id}
                    onPress={() => setSelectedSourceId(src.id)}
                    accessibilityRole="button"
                    className={`rounded-xl border px-3.5 py-2 ${
                      selectedSourceId === src.id
                        ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                        : 'border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <Text className="text-sm font-semibold text-ink dark:text-slate-100">
                      {src.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View className="mb-6">
            <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
              Description / short note
            </Text>

            {mode === 'expense' && activeCategory && activeCategory.presetDescriptions.length > 0 ? (
              <View className="mb-2.5 flex-row flex-wrap gap-2">
                {activeCategory.presetDescriptions.map((preset) => (
                  <Pressable
                    key={preset}
                    onPress={() => setDescription(preset)}
                    accessibilityRole="button"
                    className={`rounded-full border px-3.5 py-1.5 ${
                      description === preset
                        ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                        : 'border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <Text className="text-sm text-ink dark:text-slate-100">{preset}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder={
                mode === 'transfer'
                  ? 'Optional transfer note'
                  : mode === 'income'
                    ? 'e.g. Monthly allowance from Baba'
                    : 'Choose a chip above or type note'
              }
              placeholderTextColor="#64748B"
              className="h-12 rounded-xl border border-surface-border bg-surface px-4 text-base text-ink dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </View>

          <View className="pb-10">
            <PrimaryButton
              label={
                mode === 'expense'
                  ? 'Save expense'
                  : mode === 'income'
                    ? 'Save received'
                    : mode === 'hawlat'
                      ? hawlatDirection === 'BORROWED'
                        ? 'Add borrowed money'
                        : 'Record money lent'
                      : 'Confirm transfer'
              }
              isLoading={isBusy}
              disabled={isInsufficientBalance}
              onPress={() => void handleSubmit()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
