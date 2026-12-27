import {
  ERROR_CODES,
  type BudgetWithSpendDto,
  type UpsertBudgetInput,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import { getYearMonthInTimezone } from '../months/month.helper.js';

export async function listMonthlyBudgets(
  userId: string,
  yearMonthOverride?: string
): Promise<{ yearMonth: string; budgets: BudgetWithSpendDto[] }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const yearMonth =
    yearMonthOverride ?? getYearMonthInTimezone(new Date(), user?.timezone ?? 'Asia/Dhaka');

  const [budgets, ledger] = await Promise.all([
    prisma.monthlyBudget.findMany({
      where: { userId, yearMonth },
      include: { category: { select: { name: true } } },
      orderBy: [{ categoryId: 'asc' }],
    }),
    prisma.monthLedger.findUnique({
      where: { userId_yearMonth: { userId, yearMonth } },
      select: { id: true },
    }),
  ]);

  let totalSpentPaisa = 0;
  const spentByCategory = new Map<string, number>();

  if (ledger) {
    const grouped = await prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId, monthLedgerId: ledger.id, type: 'EXPENSE' },
      _sum: { amountPaisa: true },
    });

    for (const row of grouped) {
      const amount = Number(row._sum.amountPaisa ?? 0n);
      totalSpentPaisa += amount;
      if (row.categoryId) {
        spentByCategory.set(row.categoryId, amount);
      }
    }
  }

  return {
    yearMonth,
    budgets: budgets.map((b) => {
      const limitPaisa = Number(b.limitPaisa);
      const spentPaisa = b.categoryId
        ? (spentByCategory.get(b.categoryId) ?? 0)
        : totalSpentPaisa;
      const percentUsed = limitPaisa > 0 ? Math.round((spentPaisa / limitPaisa) * 100) : 0;

      return {
        id: b.id,
        yearMonth: b.yearMonth,
        categoryId: b.categoryId,
        categoryName: b.category?.name ?? null,
        limitPaisa,
        spentPaisa,
        percentUsed,
      };
    }),
  };
}

export async function upsertMonthlyBudget(
  userId: string,
  input: UpsertBudgetInput
): Promise<BudgetWithSpendDto> {
  if (input.categoryId) {
    const owned = await prisma.category.findFirst({
      where: { id: input.categoryId, userId, type: 'EXPENSE' },
    });
    if (!owned) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Category not found');
    }
  }

  const existing = await prisma.monthlyBudget.findFirst({
    where: {
      userId,
      yearMonth: input.yearMonth,
      categoryId: input.categoryId,
    },
  });

  const saved = existing
    ? await prisma.monthlyBudget.update({
        where: { id: existing.id },
        data: { limitPaisa: BigInt(input.limitPaisa) },
        include: { category: { select: { name: true } } },
      })
    : await prisma.monthlyBudget.create({
        data: {
          userId,
          yearMonth: input.yearMonth,
          categoryId: input.categoryId,
          limitPaisa: BigInt(input.limitPaisa),
        },
        include: { category: { select: { name: true } } },
      });

  const { budgets } = await listMonthlyBudgets(userId, input.yearMonth);
  const found = budgets.find((b) => b.id === saved.id);
  return (
    found ?? {
      id: saved.id,
      yearMonth: saved.yearMonth,
      categoryId: saved.categoryId,
      categoryName: saved.category?.name ?? null,
      limitPaisa: Number(saved.limitPaisa),
      spentPaisa: 0,
      percentUsed: 0,
    }
  );
}
