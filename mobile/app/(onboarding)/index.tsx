import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { parseBdtToPaisa } from '@finlo/shared';
import { FinloLogo } from '../../src/components/FinloLogo';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import type { AppDispatch, RootState } from '../../src/store';
import { setAuthenticated } from '../../src/store/authSlice';
import {
  useCompleteOnboardingMutation,
  useGetWalletsQuery,
} from '../../src/store/ledgerApi';

function detectDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka';
  } catch {
    return 'Asia/Dhaka';
  }
}

export default function OnboardingScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const authStatus = useSelector((state: RootState) => state.auth.status);
  const { data, isLoading, isError, refetch } = useGetWalletsQuery(undefined, {
    skip: authStatus !== 'authenticated',
  });
  const [completeOnboarding, { isLoading: isSaving }] = useCompleteOnboardingMutation();

  const [balances, setBalances] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const detectedTimezone = detectDeviceTimezone();

  const wallets = data?.data.wallets ?? [];

  useEffect(() => {
    if (wallets.length > 0 && Object.keys(balances).length === 0) {
      const initial: Record<string, string> = {};
      for (const w of wallets) {
        initial[w.id] = w.balancePaisa > 0 ? String(w.balancePaisa / 100) : '0';
      }
      setBalances(initial);
    }
  }, [wallets, balances]);

  async function handleFinish(): Promise<void> {
    setError(null);
    const payload: Array<{ walletId: string; balancePaisa: number }> = [];

    for (const wallet of wallets) {
      const raw = (balances[wallet.id] ?? '0').trim() || '0';
      const paisa = parseBdtToPaisa(raw);
      if (paisa === null) {
        setError(`Enter a valid amount for ${wallet.name}`);
        return;
      }
      payload.push({ walletId: wallet.id, balancePaisa: paisa });
    }

    try {
      await completeOnboarding({
        timezone: detectedTimezone,
        wallets: payload,
      }).unwrap();

      if (user) {
        dispatch(
          setAuthenticated({
            ...user,
            timezone: detectedTimezone,
            hasCompletedOnboarding: true,
          })
        );
      }
    } catch {
      setError('Unable to save initial balances. Try again.');
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1 px-6 pt-6" keyboardShouldPersistTaps="handled">
          <FinloLogo size={36} />
          <Text className="mt-5 text-2xl font-bold text-ink">Set your starting balances</Text>
          <Text className="mt-1.5 text-sm text-ink-secondary">
            Enter how much money you currently hold in each wallet. Detected timezone:{' '}
            {detectedTimezone}.
          </Text>

          {error ? (
            <View className="mt-4 rounded-lg border border-danger/30 bg-danger/10 p-3">
              <Text className="text-sm text-danger">{error}</Text>
            </View>
          ) : null}

          {isLoading ? (
            <View className="mt-6 gap-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <View key={i} className="h-16 rounded-xl bg-surface-border" />
              ))}
            </View>
          ) : isError ? (
            <View className="mt-6 rounded-xl border border-surface-border bg-surface p-4">
              <Text className="text-sm text-ink-secondary">Could not load your wallets.</Text>
              <View className="mt-3">
                <PrimaryButton label="Retry" variant="outline" onPress={() => void refetch()} />
              </View>
            </View>
          ) : (
            <View className="mt-6 gap-3 pb-8">
              {wallets.map((wallet) => (
                <View
                  key={wallet.id}
                  className="flex-row items-center justify-between rounded-xl border border-surface-border bg-surface px-4 py-3"
                >
                  <View className="flex-1 pr-3">
                    <Text className="text-base font-semibold text-ink">{wallet.name}</Text>
                    <Text className="text-xs text-ink-muted">{wallet.type}</Text>
                  </View>
                  <View className="w-36 flex-row items-center rounded-lg border border-surface-border bg-surface-muted px-3">
                    <Text className="mr-1 text-sm font-medium text-ink-secondary">BDT</Text>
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
                      className="h-11 flex-1 text-right text-base font-semibold text-ink"
                    />
                  </View>
                </View>
              ))}

              <View className="mt-4">
                <PrimaryButton
                  label="Start tracking"
                  isLoading={isSaving}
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
