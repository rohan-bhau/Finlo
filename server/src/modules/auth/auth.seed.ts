import type { Prisma } from '@prisma/client';
import {
  DEFAULT_BD_CHARGE_RULES,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_SOURCES,
  DEFAULT_WALLETS,
} from '@finlo/shared';

export async function seedUserDefaults(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  const existingWalletCount = await tx.wallet.count({ where: { userId } });
  if (existingWalletCount > 0) {
    return;
  }

  await Promise.all([
    tx.wallet.createMany({
      data: DEFAULT_WALLETS.map((wallet, index) => ({
        userId,
        name: wallet.name,
        type: wallet.type,
        balancePaisa: 0n,
        sortOrder: index,
      })),
    }),
    tx.category.createMany({
      data: DEFAULT_EXPENSE_CATEGORIES.map((category, index) => ({
        userId,
        name: category.name,
        type: 'EXPENSE' as const,
        icon: category.icon,
        presetDescriptions: category.presetDescriptions,
        isSystem: category.isSystem,
        sortOrder: index,
      })),
      skipDuplicates: true,
    }),
    tx.incomeSource.createMany({
      data: DEFAULT_INCOME_SOURCES.map((name, index) => ({
        userId,
        name,
        sortOrder: index,
      })),
      skipDuplicates: true,
    }),
    tx.chargeRule.createMany({
      data: DEFAULT_BD_CHARGE_RULES.map((rule) => ({
        userId,
        provider: rule.provider,
        mode: rule.mode,
        label: rule.label,
        ratePpm: rule.ratePpm,
        flatPaisa: rule.flatPaisa,
        tier2FlatPaisa: rule.tier2FlatPaisa,
        monthlyQuotaPaisa:
          rule.monthlyQuotaPaisa !== null ? BigInt(rule.monthlyQuotaPaisa) : null,
        monthlyTier1Count: rule.monthlyTier1Count,
      })),
      skipDuplicates: true,
    }),
  ]);
}
