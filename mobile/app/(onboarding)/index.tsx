import { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useDispatch, useSelector } from 'react-redux';
import { Check } from 'lucide-react-native';
import { parseBdtToPaisa } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { WalletIcon } from '../../src/components/WalletIcon';
import { clearLedgerSnapshots } from '../../src/lib/ledgerSnapshotCache';
import { saveStoredUser } from '../../src/lib/tokenStorage';
import type { AppDispatch, RootState } from '../../src/store';
import { setAuthenticated } from '../../src/store/authSlice';
import {
  ledgerApi,
  useCompleteOnboardingMutation,
  useGetWalletsQuery,
} from '../../src/store/ledgerApi';
import { showToast } from '../../src/store/toastSlice';

function detectDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka';
  } catch {
    return 'Asia/Dhaka';
  }
}

export default function OnboardingScreen(): JSX.Element {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const authStatus = useSelector((state: RootState) => state.auth.status);
  const { data, isLoading, isError, refetch } = useGetWalletsQuery(undefined, {
    skip: authStatus !== 'authenticated',
  });
  const [completeOnboarding] = useCompleteOnboardingMutation();

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detectedTimezone = detectDeviceTimezone();

  const wallets = data?.data.wallets ?? [];

  useEffect(() => {
    if (wallets.length > 0 && Object.keys(balances).length === 0) {
      const initialBalances: Record<string, string> = {};
      const initialSelected: Record<string, boolean> = {};
      for (const w of wallets) {
        initialBalances[w.id] = w.balancePaisa > 0 ? String(w.balancePaisa / 100) : '0';
        // Pre-select Cash & bKash by default; user can freely toggle any wallet on or off
        initialSelected[w.id] = w.type === 'CASH' || w.type === 'BKASH';
      }
      setBalances(initialBalances);
      setSelectedIds(initialSelected);
    }
  }, [wallets, balances]);

  function toggleWallet(id: string): void {
    setSelectedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      const activeCount = Object.values(next).filter(Boolean).length;
      if (activeCount === 0) {
        dispatch(showToast({ variant: 'info', message: 'Keep at least 1 wallet selected' }));
        return prev;
      }
      return next;
    });
  }

  async function handleFinish(): Promise<void> {
    if (isSubmitting) return;
    Keyboard.dismiss();
    setError(null);

    const chosenWallets = wallets.filter((w) => selectedIds[w.id]);
    if (chosenWallets.length === 0) {
      setError('Select at least one wallet to start tracking.');
      return;
    }

    const payload: Array<{ walletId: string; balancePaisa: number }> = [];
    for (const wallet of chosenWallets) {
      const raw = (balances[wallet.id] ?? '0').trim() || '0';
      const paisa = parseBdtToPaisa(raw);
      if (paisa === null) {
        setError(`Enter a valid amount for ${wallet.name}`);
        return;
      }
      payload.push({ walletId: wallet.id, balancePaisa: paisa });
    }

    setIsSubmitting(true);
    try {
      // Clear any previous local snapshot so Home never flashes unselected wallets
      await clearLedgerSnapshots();

      await completeOnboarding({
        timezone: detectedTimezone,
        wallets: payload,
      }).unwrap();

      // Hydrate the fresh dashboard with only chosen wallets before navigating to Home
      await dispatch(
        ledgerApi.endpoints.getDashboard.initiate(undefined, { forceRefetch: true })
      )
        .unwrap()
        .catch(() => null);

      if (user) {
        const nextUser = {
          ...user,
          timezone: detectedTimezone,
          hasCompletedOnboarding: true,
        };
        await saveStoredUser(nextUser);
        dispatch(setAuthenticated(nextUser));
      }
      dispatch(showToast({ variant: 'success', message: 'Wallets ready!' }));
      router.replace('/(tabs)');
    } catch {
      setError('Unable to save initial balances. Try again.');
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted dark:bg-slate-950">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1 px-6 pt-6" keyboardShouldPersistTaps="always">
          <View className="items-center">
            <FinloLogo size={44} showWordmark={false} />
            <Text className="mt-4 text-center text-2xl font-bold text-ink dark:text-slate-50">
              Choose your wallets
            </Text>
            <Text className="mt-1.5 text-center text-sm text-ink-secondary dark:text-slate-400">
              Tap to select the wallets you use and set their starting balances. You can add or
              change wallets anytime in Settings.
            </Text>
          </View>

          {error ? (
            <View className="mt-4 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
              <Text className="text-sm text-danger">{error}</Text>
            </View>
          ) : null}

          {isLoading ? (
            <View className="mt-6 gap-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <View key={i} className="h-16 rounded-2xl bg-surface-border dark:bg-slate-800" />
              ))}
            </View>
          ) : isError ? (
            <View className="mt-6 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
              <Text className="text-sm text-ink-secondary dark:text-slate-400">
                Could not load your wallets.
              </Text>
              <View className="mt-3">
                <PrimaryButton label="Retry" variant="outline" onPress={() => void refetch()} />
              </View>
            </View>
          ) : (
            <View className="mt-6 gap-3 pb-10">
              {wallets.map((wallet) => {
                const isSelected = Boolean(selectedIds[wallet.id]);
                return (
                  <View
                    key={wallet.id}
                    className={`rounded-2xl border px-4 py-3.5 ${
                      isSelected
                        ? 'border-brand bg-surface dark:border-emerald-700 dark:bg-slate-900'
                        : 'border-surface-border bg-surface/60 opacity-70 dark:border-slate-800 dark:bg-slate-900/50'
                    }`}
                  >
                    <View className="flex-row items-center justify-between">
                      <Pressable
                        onPress={() => toggleWallet(wallet.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isSelected }}
                        className="flex-1 flex-row items-center gap-3 pr-2"
                      >
                        <View
                          className={`h-6 w-6 items-center justify-center rounded-md border ${
                            isSelected
                              ? 'border-brand bg-brand'
                              : 'border-surface-border bg-surface-muted dark:border-slate-600 dark:bg-slate-800'
                          }`}
                        >
                          {isSelected ? <Check size={15} color="#FFFFFF" /> : null}
                        </View>
                        <WalletIcon type={wallet.type} size={32} />
                        <View className="flex-1">
                          <Text className="text-base font-semibold text-ink dark:text-slate-100">
                            {wallet.name}
                          </Text>
                          <Text className="text-xs text-ink-muted dark:text-slate-400">
                            {isSelected ? 'Included' : 'Tap to include'}
                          </Text>
                        </View>
                      </Pressable>

                      {isSelected ? (
                        <View className="w-32 flex-row items-center rounded-xl border border-surface-border bg-surface-muted px-3 dark:border-slate-700 dark:bg-slate-800">
                          <Text className="mr-1 text-xs font-semibold text-ink-secondary dark:text-slate-400">
                            BDT
                          </Text>
                          <TextInput
                            value={balances[wallet.id] ?? '0'}
                            onChangeText={(text) =>
                              setBalances((prev) => ({
                                ...prev,
                                [wallet.id]: text.replace(/[^0-9.]/g, ''),
                              }))
                            }
                            keyboardType="decimal-pad"
                            accessibilityLabel={`${wallet.name} starting balance`}
                            className="h-10 flex-1 text-right text-base font-semibold text-ink dark:text-slate-50"
                          />
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}

              <View className="mt-4">
                <PrimaryButton
                  label="Start tracking"
                  isLoading={isSubmitting}
                  onPress={() => void handleFinish()}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
