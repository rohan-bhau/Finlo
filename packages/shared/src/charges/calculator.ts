import {
  DEFAULT_BD_CHARGE_RULES,
  type ChargeMode,
  type ChargeProvider,
  type DefaultChargeRule,
} from '../constants/defaults.js';

export interface ChargeCalculationRule {
  provider: ChargeProvider;
  mode: ChargeMode;
  label: string;
  ratePpm: number | null;
  flatPaisa: number | null;
  tier2FlatPaisa: number | null;
  monthlyQuotaPaisa: number | null;
  monthlyTier1Count: number | null;
}

export interface ChargeCalculationInput {
  amountPaisa: number;
  rule: ChargeCalculationRule;
  fallbackNormalRatePpm?: number;
  usedMonthlyQuotaPaisa?: number;
  usedMonthlyTier1Count?: number;
  overrideChargePaisa?: number | null;
}

export interface ChargeCalculationResult {
  chargePaisa: number;
  totalDeductedPaisa: number;
  autoDescription: string;
  isQuotaExceeded: boolean;
  isSplitQuota: boolean;
  priyoPortionPaisa: number;
  normalPortionPaisa: number;
  remainingQuotaAfterPaisa: number | null;
  warningMessage: string | null;
}

export function formatBdtFromPaisa(paisa: number): string {
  const isNegative = paisa < 0;
  const abs = Math.abs(paisa);
  const taka = Math.floor(abs / 100);
  const remainder = abs % 100;
  const formattedTaka = taka.toLocaleString('en-BD');
  const formatted =
    remainder === 0
      ? formattedTaka
      : `${formattedTaka}.${remainder.toString().padStart(2, '0')}`;
  return `${isNegative ? '-' : ''}${formatted} BDT`;
}

export function parseBdtToPaisa(input: string): number | null {
  const cleaned = input.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const [wholePart = '0', fracPart = ''] = cleaned.split('.');
  const paddedFrac = fracPart.padEnd(2, '0');
  const paisa = Number(wholePart) * 100 + Number(paddedFrac);
  if (!Number.isSafeInteger(paisa) || paisa < 0) {
    return null;
  }
  return paisa;
}

function computeRateCharge(amountPaisa: number, ratePpm: number): number {
  return Math.round((amountPaisa * ratePpm) / 1_000_000);
}

export function getDefaultRule(
  provider: ChargeProvider,
  mode: ChargeMode
): DefaultChargeRule | undefined {
  return DEFAULT_BD_CHARGE_RULES.find(
    (rule) => rule.provider === provider && rule.mode === mode
  );
}

export function calculateCashoutCharge(
  input: ChargeCalculationInput
): ChargeCalculationResult {
  const {
    amountPaisa,
    rule,
    fallbackNormalRatePpm = 18500,
    usedMonthlyQuotaPaisa = 0,
    usedMonthlyTier1Count = 0,
    overrideChargePaisa = null,
  } = input;

  let chargePaisa = 0;
  let isQuotaExceeded = false;
  let isSplitQuota = false;
  let priyoPortionPaisa = 0;
  let normalPortionPaisa = 0;
  let remainingQuotaAfterPaisa: number | null = null;
  let warningMessage: string | null = null;

  if (rule.ratePpm !== null) {
    if (rule.monthlyQuotaPaisa !== null && rule.monthlyQuotaPaisa > 0) {
      const remainingBefore = Math.max(0, rule.monthlyQuotaPaisa - usedMonthlyQuotaPaisa);
      priyoPortionPaisa = Math.min(amountPaisa, remainingBefore);
      normalPortionPaisa = amountPaisa - priyoPortionPaisa;
      remainingQuotaAfterPaisa = Math.max(0, remainingBefore - priyoPortionPaisa);

      const priyoCharge = computeRateCharge(priyoPortionPaisa, rule.ratePpm);
      const normalCharge = computeRateCharge(normalPortionPaisa, fallbackNormalRatePpm);
      chargePaisa = priyoCharge + normalCharge;

      if (normalPortionPaisa > 0 && priyoPortionPaisa > 0) {
        isSplitQuota = true;
        isQuotaExceeded = true;
        warningMessage = `Priyo monthly limit crossed: ${formatBdtFromPaisa(priyoPortionPaisa)} at Priyo rate and ${formatBdtFromPaisa(normalPortionPaisa)} at Normal Agent rate.`;
      } else if (normalPortionPaisa > 0 && priyoPortionPaisa === 0) {
        isQuotaExceeded = true;
        warningMessage = 'Monthly Priyo Agent limit reached. Normal Agent rate applied.';
      }
    } else {
      chargePaisa = computeRateCharge(amountPaisa, rule.ratePpm);
    }
  } else if (rule.flatPaisa !== null) {
    if (
      rule.monthlyTier1Count !== null &&
      rule.tier2FlatPaisa !== null &&
      usedMonthlyTier1Count >= rule.monthlyTier1Count
    ) {
      chargePaisa = rule.tier2FlatPaisa;
      warningMessage = `Monthly ${rule.monthlyTier1Count}-withdrawal discounted ATM tier used. Standard ${formatBdtFromPaisa(rule.tier2FlatPaisa)} fee applied.`;
    } else {
      chargePaisa = rule.flatPaisa;
    }
  }

  if (overrideChargePaisa !== null && overrideChargePaisa >= 0) {
    chargePaisa = overrideChargePaisa;
  }

  const autoDescription =
    rule.provider === 'BANK_ATM'
      ? `${rule.label} withdrawal fee (${formatBdtFromPaisa(amountPaisa)})`
      : `${rule.label} cash-out charge (${formatBdtFromPaisa(amountPaisa)})`;

  return {
    chargePaisa,
    totalDeductedPaisa: amountPaisa + chargePaisa,
    autoDescription,
    isQuotaExceeded,
    isSplitQuota,
    priyoPortionPaisa,
    normalPortionPaisa,
    remainingQuotaAfterPaisa,
    warningMessage,
  };
}
