import type { Prisma } from '@prisma/client';
import {
  ERROR_CODES,
  calculateCashoutCharge,
  formatBdtFromPaisa,
  type CreateExpenseInput,
  type CreateIncomeInput,
  type CreateTransferInput,
  type ListTransactionsQuery,
  type RepeatSuggestionDto,
  type TransactionDto,
  type UpdateTransactionInput,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import {
  assertLedgerWritable,
  getPreviousYearMonth,
  getYearMonthInTimezone,
  propagateGraceMonthDeltas,
  resolveWritableLedgerForDate,
} from '../months/month.helper.js';

const txInclude = {
  monthLedger: { select: { yearMonth: true } },
  wallet: { select: { name: true } },
  toWallet: { select: { name: true } },
  category: { select: { name: true, icon: true } },
  incomeSource: { select: { name: true } },
} satisfies Prisma.TransactionInclude;

type TxWithRelations = Prisma.TransactionGetPayload<{ include: typeof txInclude }>;

function toTransactionDto(tx: TxWithRelations): TransactionDto {
  return {
    id: tx.id,
    monthLedgerId: tx.monthLedgerId,
    yearMonth: tx.monthLedger.yearMonth,
    type: tx.type,
    amountPaisa: Number(tx.amountPaisa),
    walletId: tx.walletId,
    walletName: tx.wallet.name,
    toWalletId: tx.toWalletId,
    toWalletName: tx.toWallet?.name ?? null,
    categoryId: tx.categoryId,
    categoryName: tx.category?.name ?? null,
    categoryIcon: tx.category?.icon ?? null,
    incomeSourceId: tx.incomeSourceId,
    incomeSourceName: tx.incomeSource?.name ?? null,
    description: tx.description,
    linkedTransferId: tx.linkedTransferId,
    chargeProvider: tx.chargeProvider,
    chargeMode: tx.chargeMode,
    createdVia: tx.createdVia,
    occurredAt: tx.occurredAt.toISOString(),
  };
}

function addDelta(map: Map<string, bigint>, walletId: string, delta: bigint): void {
  map.set(walletId, (map.get(walletId) ?? 0n) + delta);
}

function assertSufficientBalance(
  walletName: string,
  availablePaisa: bigint,
  requiredPaisa: bigint
): void {
  if (availablePaisa < requiredPaisa) {
    throw new AppError(
      400,
      ERROR_CODES.INSUFFICIENT_BALANCE,
      `Insufficient balance in ${walletName}. Available: ${formatBdtFromPaisa(Number(availablePaisa))}, needed: ${formatBdtFromPaisa(Number(requiredPaisa))}.`
    );
  }
}

async function applyWalletDeltas(
  tx: Prisma.TransactionClient,
  deltas: Map<string, bigint>
): Promise<void> {
  for (const [walletId, delta] of deltas.entries()) {
    if (delta === 0n) {
      continue;
    }
    await tx.wallet.update({
      where: { id: walletId },
      data: { balancePaisa: { increment: delta } },
    });
  }
}

async function getUserTimezone(tx: Prisma.TransactionClient, userId: string): Promise<string> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  return user?.timezone ?? 'Asia/Dhaka';
}

export async function createIncomeTransaction(
  userId: string,
  input: CreateIncomeInput
): Promise<TransactionDto> {
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  const amount = BigInt(input.amountPaisa);

  const created = await prisma.$transaction(async (tx) => {
    const timezone = await getUserTimezone(tx, userId);
    const wallet = await tx.wallet.findFirst({
      where: { id: input.walletId, userId, isArchived: false },
    });
    if (!wallet) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Wallet not found');
    }

    if (input.incomeSourceId) {
      const source = await tx.incomeSource.findFirst({
        where: { id: input.incomeSourceId, userId, isArchived: false },
      });
      if (!source) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Income source not found');
      }
    }

    const ledger = await resolveWritableLedgerForDate(tx, userId, timezone, occurredAt);

    const record = await tx.transaction.create({
      data: {
        userId,
        monthLedgerId: ledger.id,
        type: 'INCOME',
        amountPaisa: amount,
        walletId: wallet.id,
        incomeSourceId: input.incomeSourceId ?? null,
        description: input.description,
        createdVia: 'MANUAL',
        occurredAt,
      },
      include: txInclude,
    });

    const deltas = new Map<string, bigint>();
    addDelta(deltas, wallet.id, amount);
    await applyWalletDeltas(tx, deltas);
    await propagateGraceMonthDeltas(tx, userId, ledger, deltas);

    return record;
  });

  return toTransactionDto(created);
}

export async function createExpenseTransaction(
  userId: string,
  input: CreateExpenseInput
): Promise<TransactionDto> {
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  const amount = BigInt(input.amountPaisa);

  const created = await prisma.$transaction(async (tx) => {
    const timezone = await getUserTimezone(tx, userId);
    const [wallet, category] = await Promise.all([
      tx.wallet.findFirst({ where: { id: input.walletId, userId, isArchived: false } }),
      tx.category.findFirst({
        where: { id: input.categoryId, userId, type: 'EXPENSE', isArchived: false },
      }),
    ]);

    if (!wallet) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Wallet not found');
    }
    if (!category) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Category not found');
    }

    assertSufficientBalance(wallet.name, wallet.balancePaisa, amount);

    const ledger = await resolveWritableLedgerForDate(tx, userId, timezone, occurredAt);

    const record = await tx.transaction.create({
      data: {
        userId,
        monthLedgerId: ledger.id,
        type: 'EXPENSE',
        amountPaisa: amount,
        walletId: wallet.id,
        categoryId: category.id,
        description: input.description,
        createdVia: input.createdVia,
        occurredAt,
      },
      include: txInclude,
    });

    const deltas = new Map<string, bigint>();
    addDelta(deltas, wallet.id, -amount);
    await applyWalletDeltas(tx, deltas);
    await propagateGraceMonthDeltas(tx, userId, ledger, deltas);

    return record;
  });

  return toTransactionDto(created);
}

export async function createTransferTransaction(
  userId: string,
  input: CreateTransferInput
): Promise<{ transfer: TransactionDto; chargeExpense: TransactionDto | null }> {
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  const amount = BigInt(input.amountPaisa);

  const result = await prisma.$transaction(async (tx) => {
    const timezone = await getUserTimezone(tx, userId);
    const [fromWallet, toWallet] = await Promise.all([
      tx.wallet.findFirst({ where: { id: input.walletId, userId, isArchived: false } }),
      tx.wallet.findFirst({ where: { id: input.toWalletId, userId, isArchived: false } }),
    ]);

    if (!fromWallet || !toWallet) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Source or destination wallet not found');
    }

    const ledger = await resolveWritableLedgerForDate(tx, userId, timezone, occurredAt);

    let computedChargePaisa = 0;
    let chargeDescription = '';

    if (input.chargeProvider && input.chargeMode) {
      const [rule, normalBkashRule, priyoAgg, npsbCount] = await Promise.all([
        tx.chargeRule.findUnique({
          where: {
            userId_provider_mode: {
              userId,
              provider: input.chargeProvider,
              mode: input.chargeMode,
            },
          },
        }),
        tx.chargeRule.findUnique({
          where: {
            userId_provider_mode: {
              userId,
              provider: 'BKASH',
              mode: 'NORMAL_AGENT',
            },
          },
        }),
        tx.transaction.aggregate({
          where: {
            userId,
            monthLedgerId: ledger.id,
            type: 'TRANSFER',
            chargeProvider: 'BKASH',
            chargeMode: 'PRIYO_AGENT',
          },
          _sum: { amountPaisa: true },
        }),
        tx.transaction.count({
          where: {
            userId,
            monthLedgerId: ledger.id,
            type: 'TRANSFER',
            chargeProvider: 'BANK_ATM',
            chargeMode: 'OTHER_BANK_ATM',
          },
        }),
      ]);

      if (!rule) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Charge rule not found');
      }

      const calc = calculateCashoutCharge({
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
        usedMonthlyQuotaPaisa: Number(priyoAgg._sum.amountPaisa ?? 0n),
        usedMonthlyTier1Count: npsbCount,
        overrideChargePaisa: input.overrideChargePaisa ?? null,
      });

      computedChargePaisa = calc.chargePaisa;
      chargeDescription = calc.autoDescription;
    } else if (input.overrideChargePaisa && input.overrideChargePaisa > 0) {
      computedChargePaisa = input.overrideChargePaisa;
      chargeDescription = `Transfer charge (${fromWallet.name} to ${toWallet.name})`;
    }

    const totalRequired = amount + BigInt(computedChargePaisa);
    assertSufficientBalance(fromWallet.name, fromWallet.balancePaisa, totalRequired);

    const transferDescription =
      input.description && input.description.length > 0
        ? input.description
        : `${fromWallet.name} to ${toWallet.name}`;

    const transferRecord = await tx.transaction.create({
      data: {
        userId,
        monthLedgerId: ledger.id,
        type: 'TRANSFER',
        amountPaisa: amount,
        walletId: fromWallet.id,
        toWalletId: toWallet.id,
        description: transferDescription,
        chargeProvider: input.chargeProvider ?? null,
        chargeMode: input.chargeMode ?? null,
        createdVia: 'MANUAL',
        occurredAt,
      },
      include: txInclude,
    });

    const deltas = new Map<string, bigint>();
    addDelta(deltas, fromWallet.id, -amount);
    addDelta(deltas, toWallet.id, amount);

    let chargeRecord: TxWithRelations | null = null;

    if (computedChargePaisa > 0) {
      const chargeCategory = await tx.category.findFirst({
        where: { userId, isSystem: true, type: 'EXPENSE' },
      });
      if (!chargeCategory) {
        throw new AppError(500, ERROR_CODES.INTERNAL_ERROR, 'System charge category missing');
      }

      const chargeBigInt = BigInt(computedChargePaisa);
      chargeRecord = await tx.transaction.create({
        data: {
          userId,
          monthLedgerId: ledger.id,
          type: 'EXPENSE',
          amountPaisa: chargeBigInt,
          walletId: fromWallet.id,
          categoryId: chargeCategory.id,
          description: chargeDescription,
          linkedTransferId: transferRecord.id,
          createdVia: 'AUTO_CHARGE',
          occurredAt,
        },
        include: txInclude,
      });

      addDelta(deltas, fromWallet.id, -chargeBigInt);
    }

    await applyWalletDeltas(tx, deltas);
    await propagateGraceMonthDeltas(tx, userId, ledger, deltas);

    return { transferRecord, chargeRecord };
  });

  return {
    transfer: toTransactionDto(result.transferRecord),
    chargeExpense: result.chargeRecord ? toTransactionDto(result.chargeRecord) : null,
  };
}

export async function updateTransaction(
  userId: string,
  transactionId: string,
  input: UpdateTransactionInput
): Promise<TransactionDto> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findFirst({
      where: { id: transactionId, userId },
      include: { monthLedger: true },
    });

    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Transaction not found');
    }

    assertLedgerWritable(existing.monthLedger);

    const timezone = await getUserTimezone(tx, userId);
    const nextOccurredAt = input.occurredAt ? new Date(input.occurredAt) : existing.occurredAt;
    const nextLedger = input.occurredAt
      ? await resolveWritableLedgerForDate(tx, userId, timezone, nextOccurredAt)
      : existing.monthLedger;

    const nextWalletId = input.walletId ?? existing.walletId;
    if (input.walletId && input.walletId !== existing.walletId) {
      const ownedWallet = await tx.wallet.findFirst({
        where: { id: input.walletId, userId, isArchived: false },
      });
      if (!ownedWallet) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Wallet not found');
      }
    }

    if (input.categoryId) {
      const ownedCategory = await tx.category.findFirst({
        where: { id: input.categoryId, userId, isArchived: false },
      });
      if (!ownedCategory) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Category not found');
      }
    }

    if (input.incomeSourceId) {
      const ownedSource = await tx.incomeSource.findFirst({
        where: { id: input.incomeSourceId, userId, isArchived: false },
      });
      if (!ownedSource) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Income source not found');
      }
    }

    const oldAmount = existing.amountPaisa;
    const newAmount = input.amountPaisa !== undefined ? BigInt(input.amountPaisa) : oldAmount;

    const oldLedgerDeltas = new Map<string, bigint>();
    const newLedgerDeltas = new Map<string, bigint>();

    if (existing.type === 'INCOME') {
      addDelta(oldLedgerDeltas, existing.walletId, -oldAmount);
      addDelta(newLedgerDeltas, nextWalletId, newAmount);
    } else if (existing.type === 'EXPENSE') {
      addDelta(oldLedgerDeltas, existing.walletId, oldAmount);
      addDelta(newLedgerDeltas, nextWalletId, -newAmount);
    } else if (existing.type === 'TRANSFER' && existing.toWalletId) {
      addDelta(oldLedgerDeltas, existing.walletId, oldAmount);
      addDelta(oldLedgerDeltas, existing.toWalletId, -oldAmount);
      addDelta(newLedgerDeltas, nextWalletId, -newAmount);
      addDelta(newLedgerDeltas, existing.toWalletId, newAmount);
    }

    const totalWalletDeltas = new Map<string, bigint>();
    for (const [id, d] of oldLedgerDeltas.entries()) addDelta(totalWalletDeltas, id, d);
    for (const [id, d] of newLedgerDeltas.entries()) addDelta(totalWalletDeltas, id, d);

    for (const [walletId, delta] of totalWalletDeltas.entries()) {
      if (delta < 0n) {
        const w = await tx.wallet.findUnique({ where: { id: walletId } });
        if (w) {
          assertSufficientBalance(w.name, w.balancePaisa, -delta);
        }
      }
    }

    const record = await tx.transaction.update({
      where: { id: existing.id },
      data: {
        monthLedgerId: nextLedger.id,
        amountPaisa: newAmount,
        walletId: nextWalletId,
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.incomeSourceId !== undefined ? { incomeSourceId: input.incomeSourceId } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        occurredAt: nextOccurredAt,
      },
      include: txInclude,
    });

    await applyWalletDeltas(tx, totalWalletDeltas);

    if (existing.monthLedger.id === nextLedger.id) {
      await propagateGraceMonthDeltas(tx, userId, existing.monthLedger, totalWalletDeltas);
    } else {
      await propagateGraceMonthDeltas(tx, userId, existing.monthLedger, oldLedgerDeltas);
      await propagateGraceMonthDeltas(tx, userId, nextLedger, newLedgerDeltas);
    }

    return record;
  });

  return toTransactionDto(updated);
}

export async function deleteTransaction(
  userId: string,
  transactionId: string
): Promise<{ deletedId: string; deletedLinkedChargeId: string | null }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findFirst({
      where: { id: transactionId, userId },
      include: { monthLedger: true },
    });

    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Transaction not found');
    }

    assertLedgerWritable(existing.monthLedger);

    const deltas = new Map<string, bigint>();
    let deletedLinkedChargeId: string | null = null;

    if (existing.type === 'INCOME') {
      addDelta(deltas, existing.walletId, -existing.amountPaisa);
    } else if (existing.type === 'EXPENSE') {
      addDelta(deltas, existing.walletId, existing.amountPaisa);
    } else if (existing.type === 'TRANSFER' && existing.toWalletId) {
      addDelta(deltas, existing.walletId, existing.amountPaisa);
      addDelta(deltas, existing.toWalletId, -existing.amountPaisa);

      const linkedCharge = await tx.transaction.findUnique({
        where: { linkedTransferId: existing.id },
      });
      if (linkedCharge && linkedCharge.userId === userId) {
        addDelta(deltas, linkedCharge.walletId, linkedCharge.amountPaisa);
        await tx.transaction.delete({ where: { id: linkedCharge.id } });
        deletedLinkedChargeId = linkedCharge.id;
      }
    }

    await tx.transaction.delete({ where: { id: existing.id } });
    await applyWalletDeltas(tx, deltas);
    await propagateGraceMonthDeltas(tx, userId, existing.monthLedger, deltas);

    return { deletedId: existing.id, deletedLinkedChargeId };
  });
}

export async function listTransactions(
  userId: string,
  query: ListTransactionsQuery
): Promise<{ items: TransactionDto[]; nextCursor: string | null }> {
  let monthLedgerId: string | undefined;

  if (query.yearMonth) {
    const ledger = await prisma.monthLedger.findUnique({
      where: { userId_yearMonth: { userId, yearMonth: query.yearMonth } },
      select: { id: true },
    });
    if (!ledger) {
      return { items: [], nextCursor: null };
    }
    monthLedgerId = ledger.id;
  }

  const rows = await prisma.transaction.findMany({
    where: {
      userId,
      ...(monthLedgerId ? { monthLedgerId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.walletId
        ? { OR: [{ walletId: query.walletId }, { toWalletId: query.walletId }] }
        : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.search
        ? { description: { contains: query.search, mode: 'insensitive' } }
        : {}),
    },
    include: txInclude,
    orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > query.limit;
  const pageItems = hasMore ? rows.slice(0, query.limit) : rows;
  const nextCursor = hasMore ? pageItems[pageItems.length - 1]?.id ?? null : null;

  return {
    items: pageItems.map(toTransactionDto),
    nextCursor,
  };
}

export async function getRepeatSuggestions(userId: string): Promise<RepeatSuggestionDto[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const timezone = user?.timezone ?? 'Asia/Dhaka';
  const currentYm = getYearMonthInTimezone(new Date(), timezone);
  const previousYm = getPreviousYearMonth(currentYm);

  const ledgers = await prisma.monthLedger.findMany({
    where: { userId, yearMonth: { in: [currentYm, previousYm] } },
    select: { id: true },
  });

  if (ledgers.length === 0) {
    return [];
  }

  const recentExpenses = await prisma.transaction.findMany({
    where: {
      userId,
      type: 'EXPENSE',
      createdVia: { not: 'AUTO_CHARGE' },
      monthLedgerId: { in: ledgers.map((l) => l.id) },
      categoryId: { not: null },
    },
    include: {
      category: { select: { name: true, isArchived: true } },
      wallet: { select: { name: true, isArchived: true } },
    },
    orderBy: { occurredAt: 'desc' },
    take: 200,
  });

  const grouped = new Map<string, RepeatSuggestionDto>();

  for (const row of recentExpenses) {
    if (!row.categoryId || !row.category || row.category.isArchived || row.wallet.isArchived) {
      continue;
    }
    const key = `${row.description.trim().toLowerCase()}|${row.categoryId}|${Number(row.amountPaisa)}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.frequency += 1;
    } else {
      grouped.set(key, {
        description: row.description,
        amountPaisa: Number(row.amountPaisa),
        categoryId: row.categoryId,
        categoryName: row.category.name,
        walletId: row.walletId,
        walletName: row.wallet.name,
        frequency: 1,
      });
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 8);
}
