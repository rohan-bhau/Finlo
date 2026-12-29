import type { MonthLedger, Prisma } from '@prisma/client';
import { ERROR_CODES } from '@finlo/shared';
import { AppError } from '../../lib/errors.js';

export function getDatePartsInTimezone(
  date: Date,
  timezone: string
): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? date.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? date.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? date.getUTCDate());
  return { year, month, day };
}

export function getYearMonthInTimezone(date: Date, timezone: string): string {
  const { year, month } = getDatePartsInTimezone(date, timezone);
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getNextYearMonth(yearMonth: string): string {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (month === 12) {
    return `${year + 1}-01`;
  }
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function getPreviousYearMonth(yearMonth: string): string {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (month === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

function getTimezoneOffsetMs(utcDate: Date, timezone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(utcDate);
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second')
  );
  return asUtc - utcDate.getTime();
}

// Computes Day 4 00:00:00 of the following month in the ledger's frozen timezone
export function computeGraceEndsAt(yearMonth: string, timezone: string): Date {
  const nextYm = getNextYearMonth(yearMonth);
  const [yStr, mStr] = nextYm.split('-');
  const guessUtc = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, 4, 0, 0, 0));
  const offset = getTimezoneOffsetMs(guessUtc, timezone);
  return new Date(guessUtc.getTime() - offset);
}

export async function snapshotWalletBalances(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<{ totalPaisa: bigint; snapshots: Record<string, number> }> {
  const wallets = await tx.wallet.findMany({
    where: { userId },
    select: { id: true, balancePaisa: true },
  });

  let totalPaisa = 0n;
  const snapshots: Record<string, number> = {};
  for (const w of wallets) {
    totalPaisa += w.balancePaisa;
    snapshots[w.id] = Number(w.balancePaisa);
  }
  return { totalPaisa, snapshots };
}

export async function syncMonthStatuses(
  tx: Prisma.TransactionClient,
  userId: string,
  userTimezone: string,
  now: Date = new Date()
): Promise<MonthLedger> {
  const currentYearMonth = getYearMonthInTimezone(now, userTimezone);

  const openOrGraceLedgers = await tx.monthLedger.findMany({
    where: { userId, status: { in: ['OPEN', 'GRACE'] } },
    orderBy: { yearMonth: 'asc' },
  });

  const { totalPaisa, snapshots } = await snapshotWalletBalances(tx, userId);

  for (const ledger of openOrGraceLedgers) {
    if (ledger.yearMonth < currentYearMonth) {
      if (now >= ledger.graceEndsAt) {
        await tx.monthLedger.update({
          where: { id: ledger.id },
          data: {
            status: 'LOCKED',
            lockedAt: now,
            closingBalancePaisa: ledger.closingBalancePaisa ?? totalPaisa,
            closingWalletSnapshots:
              ledger.closingWalletSnapshots ?? snapshots,
          },
        });
      } else if (ledger.status === 'OPEN') {
        await tx.monthLedger.update({
          where: { id: ledger.id },
          data: {
            status: 'GRACE',
            closingBalancePaisa: totalPaisa,
            closingWalletSnapshots: snapshots,
          },
        });
      }
    }
  }

  const existingCurrent = await tx.monthLedger.findUnique({
    where: { userId_yearMonth: { userId, yearMonth: currentYearMonth } },
  });

  if (existingCurrent) {
    return existingCurrent;
  }

  return tx.monthLedger.upsert({
    where: { userId_yearMonth: { userId, yearMonth: currentYearMonth } },
    create: {
      userId,
      yearMonth: currentYearMonth,
      timezone: userTimezone,
      status: 'OPEN',
      openingBalancePaisa: totalPaisa,
      openingWalletSnapshots: snapshots,
      graceEndsAt: computeGraceEndsAt(currentYearMonth, userTimezone),
    },
    update: {},
  });
}

export async function resolveWritableLedgerForDate(
  tx: Prisma.TransactionClient,
  userId: string,
  userTimezone: string,
  occurredAt: Date,
  now: Date = new Date()
): Promise<MonthLedger> {
  const currentYearMonth = getYearMonthInTimezone(now, userTimezone);
  const targetYearMonth = getYearMonthInTimezone(occurredAt, userTimezone);

  // Fast-path: if writing to the current OPEN month, skip full status sync and wallet snapshot
  if (targetYearMonth === currentYearMonth) {
    const fastExisting = await tx.monthLedger.findUnique({
      where: { userId_yearMonth: { userId, yearMonth: targetYearMonth } },
    });
    if (fastExisting && fastExisting.status === 'OPEN') {
      return fastExisting;
    }
  }

  await syncMonthStatuses(tx, userId, userTimezone, now);

  const existing = await tx.monthLedger.findUnique({
    where: { userId_yearMonth: { userId, yearMonth: targetYearMonth } },
  });

  if (!existing) {
    if (targetYearMonth < currentYearMonth) {
      throw new AppError(
        403,
        ERROR_CODES.MONTH_LOCKED,
        'Cannot add entries to a past month that has no open grace ledger'
      );
    }
    const { totalPaisa, snapshots } = await snapshotWalletBalances(tx, userId);
    return tx.monthLedger.upsert({
      where: { userId_yearMonth: { userId, yearMonth: targetYearMonth } },
      create: {
        userId,
        yearMonth: targetYearMonth,
        timezone: userTimezone,
        status: 'OPEN',
        openingBalancePaisa: totalPaisa,
        openingWalletSnapshots: snapshots,
        graceEndsAt: computeGraceEndsAt(targetYearMonth, userTimezone),
      },
      update: {},
    });
  }

  assertLedgerWritable(existing, now);
  return existing;
}

export function assertLedgerWritable(ledger: MonthLedger, now: Date = new Date()): void {
  if (ledger.status === 'LOCKED' || (ledger.status === 'GRACE' && now >= ledger.graceEndsAt)) {
    throw new AppError(
      403,
      ERROR_CODES.MONTH_LOCKED,
      `${ledger.yearMonth} is permanently locked and cannot be modified`
    );
  }
}

// When a GRACE month is edited during Days 1-3, propagate the wallet balance delta to its closing snapshot and the next OPEN month's opening snapshot
export async function propagateGraceMonthDeltas(
  tx: Prisma.TransactionClient,
  userId: string,
  ledger: MonthLedger,
  walletDeltas: Map<string, bigint>
): Promise<void> {
  if (ledger.status !== 'GRACE' || walletDeltas.size === 0) {
    return;
  }

  let totalDelta = 0n;
  for (const delta of walletDeltas.values()) {
    totalDelta += delta;
  }

  const closingMap = {
    ...((ledger.closingWalletSnapshots as Record<string, number> | null) ?? {}),
  };
  for (const [walletId, delta] of walletDeltas.entries()) {
    closingMap[walletId] = (closingMap[walletId] ?? 0) + Number(delta);
  }

  await tx.monthLedger.update({
    where: { id: ledger.id },
    data: {
      closingBalancePaisa: (ledger.closingBalancePaisa ?? 0n) + totalDelta,
      closingWalletSnapshots: closingMap,
    },
  });

  const nextYearMonth = getNextYearMonth(ledger.yearMonth);
  const nextLedger = await tx.monthLedger.findUnique({
    where: { userId_yearMonth: { userId, yearMonth: nextYearMonth } },
  });

  if (nextLedger) {
    const openingMap = {
      ...((nextLedger.openingWalletSnapshots as Record<string, number> | null) ?? {}),
    };
    for (const [walletId, delta] of walletDeltas.entries()) {
      openingMap[walletId] = (openingMap[walletId] ?? 0) + Number(delta);
    }

    await tx.monthLedger.update({
      where: { id: nextLedger.id },
      data: {
        openingBalancePaisa: nextLedger.openingBalancePaisa + totalDelta,
        openingWalletSnapshots: openingMap,
      },
    });
  }
}
