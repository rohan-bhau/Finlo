import {
  ERROR_CODES,
  computeSafeDailySpendPaisa,
  type ActiveGraceBannerDto,
  type CategoryBreakdownItem,
  type DashboardSummaryDto,
  type MonthCardDto,
  type MonthDetailDto,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import { listTransactions } from '../transactions/transactions.service.js';
import { listWallets } from '../wallets/wallets.service.js';
import { getDatePartsInTimezone, syncMonthStatuses } from './month.helper.js';

function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

async function computeMonthTotalsAndBreakdown(
  userId: string,
  monthLedgerId: string
): Promise<{
  totalReceivedPaisa: number;
  totalSpentPaisa: number;
  breakdown: CategoryBreakdownItem[];
}> {
  const [incomeAgg, expenseAgg, byCategory] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId, monthLedgerId, type: 'INCOME' },
      _sum: { amountPaisa: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, monthLedgerId, type: 'EXPENSE' },
      _sum: { amountPaisa: true },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId, monthLedgerId, type: 'EXPENSE' },
      _sum: { amountPaisa: true },
      orderBy: { _sum: { amountPaisa: 'desc' } },
    }),
  ]);

  const totalReceivedPaisa = Number(incomeAgg._sum.amountPaisa ?? 0n);
  const totalSpentPaisa = Number(expenseAgg._sum.amountPaisa ?? 0n);

  const categoryIds = byCategory
    .map((row) => row.categoryId)
    .filter((id): id is string => id !== null);

  const categories =
    categoryIds.length > 0
      ? await prisma.category.findMany({
          where: { userId, id: { in: categoryIds } },
          select: { id: true, name: true },
        })
      : [];
  const nameMap = new Map(categories.map((c) => [c.id, c.name]));

  const breakdown: CategoryBreakdownItem[] = byCategory.map((row) => {
    const total = Number(row._sum.amountPaisa ?? 0n);
    const pct = totalSpentPaisa > 0 ? Math.round((total / totalSpentPaisa) * 100) : 0;
    return {
      categoryId: row.categoryId,
      categoryName: row.categoryId ? (nameMap.get(row.categoryId) ?? 'Other') : 'Uncategorized',
      totalPaisa: total,
      percentage: pct,
    };
  });

  return { totalReceivedPaisa, totalSpentPaisa, breakdown };
}

export async function getCurrentDashboard(userId: string): Promise<DashboardSummaryDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const timezone = user?.timezone ?? 'Asia/Dhaka';
  const now = new Date();

  const currentLedger = await prisma.$transaction((tx) =>
    syncMonthStatuses(tx, userId, timezone, now)
  );

  const [totals, wallets, recent, graceLedger] = await Promise.all([
    computeMonthTotalsAndBreakdown(userId, currentLedger.id),
    listWallets(userId, false),
    listTransactions(userId, { limit: 5 }),
    prisma.monthLedger.findFirst({
      where: { userId, status: 'GRACE' },
      orderBy: { yearMonth: 'desc' },
    }),
  ]);

  const totalAvailablePaisa = wallets.reduce((sum, w) => sum + w.balancePaisa, 0);
  const { year, month, day } = getDatePartsInTimezone(now, timezone);
  const remainingDaysInMonth = Math.max(1, getDaysInMonth(year, month) - day + 1);
  const safeDailySpendPaisa = computeSafeDailySpendPaisa(
    totalAvailablePaisa,
    remainingDaysInMonth
  );

  let activeGraceMonth: ActiveGraceBannerDto | null = null;
  if (graceLedger && graceLedger.graceEndsAt > now) {
    const hoursRemaining = Math.max(
      1,
      Math.ceil((graceLedger.graceEndsAt.getTime() - now.getTime()) / (60 * 60 * 1000))
    );
    activeGraceMonth = {
      yearMonth: graceLedger.yearMonth,
      graceEndsAt: graceLedger.graceEndsAt.toISOString(),
      hoursRemaining,
    };
  }

  return {
    yearMonth: currentLedger.yearMonth,
    timezone,
    openingBalancePaisa: Number(currentLedger.openingBalancePaisa),
    openingWalletSnapshots:
      (currentLedger.openingWalletSnapshots as Record<string, number> | null) ?? {},
    totalReceivedPaisa: totals.totalReceivedPaisa,
    totalSpentPaisa: totals.totalSpentPaisa,
    totalAvailablePaisa,
    safeDailySpendPaisa,
    remainingDaysInMonth,
    activeGraceMonth,
    wallets,
    recentTransactions: recent.items,
  };
}

export async function listMonthCards(userId: string): Promise<MonthCardDto[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const timezone = user?.timezone ?? 'Asia/Dhaka';
  const now = new Date();

  await prisma.$transaction((tx) => syncMonthStatuses(tx, userId, timezone, now));

  const ledgers = await prisma.monthLedger.findMany({
    where: { userId },
    orderBy: { yearMonth: 'desc' },
    take: 36,
  });

  const wallets = await listWallets(userId, true);
  const currentTotalPaisa = wallets.reduce((sum, w) => sum + w.balancePaisa, 0);

  const cards = await Promise.all(
    ledgers.map(async (ledger): Promise<MonthCardDto> => {
      const { totalReceivedPaisa, totalSpentPaisa, breakdown } =
        await computeMonthTotalsAndBreakdown(userId, ledger.id);
      const closingBalancePaisa =
        ledger.status === 'OPEN'
          ? currentTotalPaisa
          : Number(
              ledger.closingBalancePaisa ??
                ledger.openingBalancePaisa +
                  BigInt(totalReceivedPaisa) -
                  BigInt(totalSpentPaisa)
            );

      return {
        id: ledger.id,
        yearMonth: ledger.yearMonth,
        timezone: ledger.timezone,
        status: ledger.status,
        graceEndsAt: ledger.graceEndsAt.toISOString(),
        lockedAt: ledger.lockedAt ? ledger.lockedAt.toISOString() : null,
        openingBalancePaisa: Number(ledger.openingBalancePaisa),
        totalReceivedPaisa,
        totalSpentPaisa,
        closingBalancePaisa,
        topCategories: breakdown.slice(0, 2),
      };
    })
  );

  return cards;
}

export async function getMonthDetail(
  userId: string,
  yearMonth: string
): Promise<MonthDetailDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const timezone = user?.timezone ?? 'Asia/Dhaka';
  const now = new Date();

  await prisma.$transaction((tx) => syncMonthStatuses(tx, userId, timezone, now));

  const ledger = await prisma.monthLedger.findUnique({
    where: { userId_yearMonth: { userId, yearMonth } },
  });

  if (!ledger) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Month ledger not found');
  }

  const [{ totalReceivedPaisa, totalSpentPaisa, breakdown }, wallets] = await Promise.all([
    computeMonthTotalsAndBreakdown(userId, ledger.id),
    listWallets(userId, true),
  ]);

  const walletNames: Record<string, string> = {};
  const liveSnapshots: Record<string, number> = {};
  let liveTotal = 0;
  for (const w of wallets) {
    walletNames[w.id] = w.name;
    liveSnapshots[w.id] = w.balancePaisa;
    liveTotal += w.balancePaisa;
  }

  const openingWalletSnapshots =
    (ledger.openingWalletSnapshots as Record<string, number> | null) ?? {};
  const closingWalletSnapshots =
    ledger.status === 'OPEN'
      ? liveSnapshots
      : ((ledger.closingWalletSnapshots as Record<string, number> | null) ??
        openingWalletSnapshots);

  const closingBalancePaisa =
    ledger.status === 'OPEN'
      ? liveTotal
      : Number(
          ledger.closingBalancePaisa ??
            ledger.openingBalancePaisa + BigInt(totalReceivedPaisa) - BigInt(totalSpentPaisa)
        );

  const isWritable =
    ledger.status === 'OPEN' || (ledger.status === 'GRACE' && now < ledger.graceEndsAt);

  return {
    card: {
      id: ledger.id,
      yearMonth: ledger.yearMonth,
      timezone: ledger.timezone,
      status: ledger.status,
      graceEndsAt: ledger.graceEndsAt.toISOString(),
      lockedAt: ledger.lockedAt ? ledger.lockedAt.toISOString() : null,
      openingBalancePaisa: Number(ledger.openingBalancePaisa),
      totalReceivedPaisa,
      totalSpentPaisa,
      closingBalancePaisa,
      topCategories: breakdown.slice(0, 2),
    },
    isWritable,
    openingWalletSnapshots,
    closingWalletSnapshots,
    categoryBreakdown: breakdown,
    walletNames,
  };
}
