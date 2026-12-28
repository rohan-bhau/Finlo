import { ScrollView, Text, View } from 'react-native';
import { formatBdtFromPaisa } from '@finlo/shared';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { confirmAction } from '../../src/lib/confirm';
import {
  useGetChargeRulesQuery,
  useGetMonthlyChargeUsageQuery,
} from '../../src/store/ledgerApi';
import { useResetChargeRulesMutation } from '../../src/store/phase3Api';

export default function ChargeRulesSettingsScreen(): JSX.Element {
  const { data: rulesRes } = useGetChargeRulesQuery();
  const { data: usageRes } = useGetMonthlyChargeUsageQuery();
  const [resetRules, { isLoading }] = useResetChargeRulesMutation();

  const rules = rulesRes?.data.rules ?? [];
  const usage = usageRes?.data;

  function confirmReset(): void {
    confirmAction(
      'Reset tariff rules',
      'Restore all Bangladesh MFS and NPSB ATM rates to defaults?',
      'Reset',
      () => void resetRules()
    );
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4">
      {usage ? (
        <View className="mb-4 rounded-xl border border-surface-border bg-surface p-4">
          <Text className="text-xs font-semibold uppercase text-ink-muted">
            Current month usage ({usage.yearMonth})
          </Text>
          <Text className="mt-2 text-sm font-semibold text-ink">
            bKash Priyo Agent: {formatBdtFromPaisa(usage.bkashPriyoUsedPaisa)} /{' '}
            {formatBdtFromPaisa(usage.bkashPriyoQuotaPaisa)}
          </Text>
          <Text className="mt-1 text-xs text-ink-secondary">
            Other-bank NPSB ATM withdrawals: {usage.npsbOtherAtmUsedCount} /{' '}
            {usage.npsbOtherAtmTier1Limit} discounted tier
          </Text>
        </View>
      ) : null}

      <View className="gap-2.5">
        {rules.map((r) => (
          <View
            key={r.id}
            className="rounded-xl border border-surface-border bg-surface px-4 py-3.5"
          >
            <Text className="text-sm font-bold text-ink">{r.label}</Text>
            <Text className="mt-0.5 text-xs text-ink-secondary">
              {r.ratePpm !== null
                ? `${(r.ratePpm / 1000).toFixed(2)} BDT per 1,000 (${(r.ratePpm / 10000).toFixed(3)}%)`
                : r.tier2FlatPaisa !== null
                  ? `${formatBdtFromPaisa(r.flatPaisa ?? 0)} (1st ${r.monthlyTier1Count ?? 5}/mo), then ${formatBdtFromPaisa(r.tier2FlatPaisa)}`
                  : formatBdtFromPaisa(r.flatPaisa ?? 0)}
            </Text>
          </View>
        ))}
      </View>

      <View className="my-6">
        <PrimaryButton
          label="Reset to default BD tariffs"
          variant="outline"
          isLoading={isLoading}
          onPress={confirmReset}
        />
      </View>
    </ScrollView>
  );
}
