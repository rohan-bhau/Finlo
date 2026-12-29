import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  WALLET_TYPES,
  formatBdtFromPaisa,
  parseBdtToPaisa,
  type WalletType,
} from '@finlo/shared';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { WalletIcon } from '../../src/components/WalletIcon';
import { useCreateWalletMutation, useGetWalletsQuery } from '../../src/store/ledgerApi';
import { useUpdateWalletMutation } from '../../src/store/phase3Api';

export default function ManageWalletsScreen(): JSX.Element {
  const { data } = useGetWalletsQuery();
  const [createWallet, { isLoading }] = useCreateWalletMutation();
  const [updateWallet] = useUpdateWalletMutation();

  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('BANK');
  const [initialText, setInitialText] = useState('0');
  const [error, setError] = useState<string | null>(null);

  const wallets = data?.data.wallets ?? [];

  async function handleAddWallet(): Promise<void> {
    setError(null);
    const paisa = parseBdtToPaisa(initialText || '0');
    if (!name.trim() || paisa === null) {
      setError('Enter a valid wallet name and balance');
      return;
    }
    try {
      await createWallet({ name: name.trim(), type, initialBalancePaisa: paisa }).unwrap();
      setName('');
      setInitialText('0');
    } catch {
      setError('Unable to add wallet');
    }
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      <View className="gap-3">
        {wallets.map((w) => (
          <View
            key={w.id}
            className="flex-row items-center justify-between rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <View className="flex-1 flex-row items-center gap-3 pr-2">
              <WalletIcon type={w.type} size={34} />
              <View className="flex-1">
                <Text className="text-base font-bold text-ink dark:text-slate-50">{w.name}</Text>
                <Text className="mt-0.5 text-sm text-ink-muted dark:text-slate-400">
                  {formatBdtFromPaisa(w.balancePaisa)}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => void updateWallet({ id: w.id, body: { isArchived: true } })}
              accessibilityRole="button"
              className="rounded-lg border border-surface-border px-3 py-1.5 dark:border-slate-700"
            >
              <Text className="text-sm font-medium text-ink-secondary dark:text-slate-300">
                Archive
              </Text>
            </Pressable>
          </View>
        ))}
      </View>

      <View className="my-6 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-3 text-base font-bold text-ink dark:text-slate-50">Add wallet</Text>
        {error ? <Text className="mb-2 text-sm text-danger">{error}</Text> : null}
        <FormInput label="Wallet name" value={name} onChangeText={setName} placeholder="e.g. City Bank" />
        <View className="mb-4 flex-row flex-wrap gap-2">
          {WALLET_TYPES.map((t) => (
            <Pressable
              key={t}
              onPress={() => setType(t)}
              accessibilityRole="button"
              className={`flex-row items-center gap-1.5 rounded-lg border px-3 py-2 ${
                type === t
                  ? 'border-brand bg-brand-tint dark:bg-emerald-950'
                  : 'border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <WalletIcon type={t} size={18} />
              <Text className="text-xs font-semibold text-ink dark:text-slate-100">{t}</Text>
            </Pressable>
          ))}
        </View>
        <FormInput
          label="Initial balance (BDT)"
          value={initialText}
          onChangeText={(t) => setInitialText(t.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
        />
        <PrimaryButton label="Add wallet" isLoading={isLoading} onPress={() => void handleAddWallet()} />
      </View>
    </ScrollView>
  );
}
