import type { ChargeRule } from '@prisma/client';
import {
  DEFAULT_BD_CHARGE_RULES,
  ERROR_CODES,
  calculateCashoutCharge,
  type ChargeCalculationResult,
  type ChargePreviewInput,
  type ChargeRuleDto,
  type MonthlyChargeUsageDto,
  type UpdateChargeRuleInput,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import { getYearMonthInTimezone } from '../months/month.helper.js';

function toChargeRuleDto(rule: ChargeRule): ChargeRuleDto {
  return {
    id: rule.id,
    provider: rule.provider,
    mode: rule.mode,
    label: rule.label,
    ratePpm: rule.ratePpm,
    flatPaisa: rule.flatPaisa,
    tier2FlatPaisa: rule.tier2FlatPaisa,
    monthlyQuotaPaisa: rule.monthlyQuotaPaisa !== null ? Number(rule.monthlyQuotaPaisa) : null,
    monthlyTier1Count: rule.monthlyTier1Count,
    isActive: rule.isActive,
  };
}

export async function listChargeRules(userId: string): Promise<ChargeRuleDto[]> {
  const rules = await prisma.chargeRule.findMany({
    where: { userId },
    orderBy: [{ provider: 'asc' }, { mode: 'asc' }],
  });
  return rules.map(toChargeRuleDto);
}

export async function updateChargeRule(
  userId: string,
  ruleId: string,
  input: UpdateChargeRuleInput
): Promise<ChargeRuleDto> {
  const existing = await prisma.chargeRule.findFirst({
    where: { id: ruleId, userId },
  });
  if (!existing) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Charge rule not found');
  }

  const updated = await prisma.chargeRule.update({
    where: { id: existing.id },
    data: {
      ...(input.ratePpm !== undefined ? { ratePpm: input.ratePpm } : {}),
      ...(input.flatPaisa !== undefined ? { flatPaisa: input.flatPaisa } : {}),
      ...(input.tier2FlatPaisa !== undefined ? { tier2FlatPaisa: input.tier2FlatPaisa } : {}),
      ...(input.monthlyQuotaPaisa !== undefined
        ? {
            monthlyQuotaPaisa:
              input.monthlyQuotaPaisa !== null ? BigInt(input.monthlyQuotaPaisa) : null,
          }
        : {}),
      ...(input.monthlyTier1Count !== undefined
        ? { monthlyTier1Count: input.monthlyTier1Count }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  return toChargeRuleDto(updated);
}

export async function resetChargeRulesToDefault(userId: string): Promise<ChargeRuleDto[]> {
  await prisma.$transaction(async (tx) => {
    for (const def of DEFAULT_BD_CHARGE_RULES) {
      await tx.chargeRule.upsert({
        where: {
          userId_provider_mode: {
            userId,
            provider: def.provider,
            mode: def.mode,
          },
        },
        create: {
          userId,
          provider: def.provider,
          mode: def.mode,
          label: def.label,
          ratePpm: def.ratePpm,
          flatPaisa: def.flatPaisa,
          tier2FlatPaisa: def.tier2FlatPaisa,
          monthlyQuotaPaisa:
            def.monthlyQuotaPaisa !== null ? BigInt(def.monthlyQuotaPaisa) : null,
          monthlyTier1Count: def.monthlyTier1Count,
          isActive: true,
        },
        update: {
          label: def.label,
          ratePpm: def.ratePpm,
          flatPaisa: def.flatPaisa,
          tier2FlatPaisa: def.tier2FlatPaisa,
          monthlyQuotaPaisa:
            def.monthlyQuotaPaisa !== null ? BigInt(def.monthlyQuotaPaisa) : null,
          monthlyTier1Count: def.monthlyTier1Count,
          isActive: true,
        },
      });
    }
  });

  return listChargeRules(userId);
}

export async function getMonthlyChargeUsage(
  userId: string,
  yearMonthOverride?: string
): Promise<MonthlyChargeUsageDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const yearMonth =
    yearMonthOverride ?? getYearMonthInTimezone(new Date(), user?.timezone ?? 'Asia/Dhaka');

  const ledger = await prisma.monthLedger.findUnique({
    where: { userId_yearMonth: { userId, yearMonth } },
  });

  const [priyoRule, npsbRule] = await Promise.all([
    prisma.chargeRule.findUnique({
      where: {
        userId_provider_mode: { userId, provider: 'BKASH', mode: 'PRIYO_AGENT' },
      },
    }),
    prisma.chargeRule.findUnique({
      where: {
        userId_provider_mode: { userId, provider: 'BANK_ATM', mode: 'OTHER_BANK_ATM' },
      },
    }),
  ]);

  if (!ledger) {
    return {
      yearMonth,
      bkashPriyoUsedPaisa: 0,
      bkashPriyoQuotaPaisa: Number(priyoRule?.monthlyQuotaPaisa ?? 5_000_000n),
      npsbOtherAtmUsedCount: 0,
      npsbOtherAtmTier1Limit: npsbRule?.monthlyTier1Count ?? 5,
    };
  }

  const [priyoAgg, npsbCount] = await Promise.all([
    prisma.transaction.aggregate({
      where: {
        userId,
        monthLedgerId: ledger.id,
        type: 'TRANSFER',
        chargeProvider: 'BKASH',
        chargeMode: 'PRIYO_AGENT',
      },
      _sum: { amountPaisa: true },
    }),
    prisma.transaction.count({
      where: {
        userId,
        monthLedgerId: ledger.id,
        type: 'TRANSFER',
        chargeProvider: 'BANK_ATM',
        chargeMode: 'OTHER_BANK_ATM',
      },
    }),
  ]);

  return {
    yearMonth,
    bkashPriyoUsedPaisa: Number(priyoAgg._sum.amountPaisa ?? 0n),
    bkashPriyoQuotaPaisa: Number(priyoRule?.monthlyQuotaPaisa ?? 5_000_000n),
    npsbOtherAtmUsedCount: npsbCount,
    npsbOtherAtmTier1Limit: npsbRule?.monthlyTier1Count ?? 5,
  };
}

export async function previewCashoutCharge(
  userId: string,
  input: ChargePreviewInput
): Promise<ChargeCalculationResult> {
  const [rule, normalBkashRule, usage] = await Promise.all([
    prisma.chargeRule.findUnique({
      where: {
        userId_provider_mode: {
          userId,
          provider: input.provider,
          mode: input.mode,
        },
      },
    }),
    prisma.chargeRule.findUnique({
      where: {
        userId_provider_mode: {
          userId,
          provider: 'BKASH',
          mode: 'NORMAL_AGENT',
        },
      },
    }),
    getMonthlyChargeUsage(userId),
  ]);

  if (!rule) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Charge rule not found');
  }

  return calculateCashoutCharge({
    amountPaisa: input.amountPaisa,
    rule: {
      provider: rule.provider,
      mode: rule.mode,
      label: rule.label,
      ratePpm: rule.ratePpm,
      flatPaisa: rule.flatPaisa,
      tier2FlatPaisa: rule.tier2FlatPaisa,
      monthlyQuotaPaisa:
        rule.monthlyQuotaPaisa !== null ? Number(rule.monthlyQuotaPaisa) : null,
      monthlyTier1Count: rule.monthlyTier1Count,
    },
    fallbackNormalRatePpm: normalBkashRule?.ratePpm ?? 18500,
    usedMonthlyQuotaPaisa: usage.bkashPriyoUsedPaisa,
    usedMonthlyTier1Count: usage.npsbOtherAtmUsedCount,
    overrideChargePaisa: input.overrideChargePaisa ?? null,
  });
}
