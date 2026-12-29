import type { Wallet } from '@prisma/client';
import {
  ERROR_CODES,
  type CreateWalletInput,
  type OnboardingInitInput,
  type UpdateWalletInput,
  type WalletDto,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import {
  computeGraceEndsAt,
  getYearMonthInTimezone,
  snapshotWalletBalances,
} from '../months/month.helper.js';

function toWalletDto(wallet: Wallet): WalletDto {
  return {
    id: wallet.id,
    name: wallet.name,
    type: wallet.type,
    balancePaisa: Number(wallet.balancePaisa),
    sortOrder: wallet.sortOrder,
    isArchived: wallet.isArchived,
  };
}

export async function listWallets(
  userId: string,
  includeArchived = false
): Promise<WalletDto[]> {
  const wallets = await prisma.wallet.findMany({
    where: {
      userId,
      ...(includeArchived ? {} : { isArchived: false }),
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return wallets.map(toWalletDto);
}

export async function createWallet(
  userId: string,
  input: CreateWalletInput
): Promise<WalletDto> {
  const maxOrder = await prisma.wallet.aggregate({
    where: { userId },
    _max: { sortOrder: true },
  });

  const wallet = await prisma.wallet.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      balancePaisa: BigInt(input.initialBalancePaisa),
      sortOrder: (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });

  return toWalletDto(wallet);
}

export async function updateWallet(
  userId: string,
  walletId: string,
  input: UpdateWalletInput
): Promise<WalletDto> {
  const existing = await prisma.wallet.findFirst({
    where: { id: walletId, userId },
  });

  if (!existing) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Wallet not found');
  }

  const updated = await prisma.wallet.update({
    where: { id: existing.id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    },
  });

  return toWalletDto(updated);
}

export async function completeWalletOnboarding(
  userId: string,
  input: OnboardingInitInput
): Promise<{ wallets: WalletDto[]; timezone: string }> {
  const walletIds = input.wallets.map((w) => w.walletId);

  const wallets = await prisma.$transaction(async (tx) => {
    const owned = await tx.wallet.findMany({
      where: { userId, id: { in: walletIds } },
    });

    if (owned.length !== walletIds.length) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'One or more wallets were not found');
    }

    for (const entry of input.wallets) {
      await tx.wallet.update({
        where: { id: entry.walletId },
        data: { balancePaisa: BigInt(entry.balancePaisa), isArchived: false },
      });
    }

    await tx.wallet.updateMany({
      where: { userId, id: { notIn: walletIds } },
      data: { isArchived: true },
    });

    await tx.user.update({
      where: { id: userId },
      data: {
        timezone: input.timezone,
        hasCompletedOnboarding: true,
      },
    });

    const now = new Date();
    const currentYearMonth = getYearMonthInTimezone(now, input.timezone);
    const { totalPaisa, snapshots } = await snapshotWalletBalances(tx, userId);

    await tx.monthLedger.upsert({
      where: { userId_yearMonth: { userId, yearMonth: currentYearMonth } },
      create: {
        userId,
        yearMonth: currentYearMonth,
        timezone: input.timezone,
        status: 'OPEN',
        openingBalancePaisa: totalPaisa,
        openingWalletSnapshots: snapshots,
        graceEndsAt: computeGraceEndsAt(currentYearMonth, input.timezone),
      },
      update: {
        timezone: input.timezone,
        openingBalancePaisa: totalPaisa,
        openingWalletSnapshots: snapshots,
      },
    });

    return tx.wallet.findMany({
      where: { userId, isArchived: false },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  });

  return {
    wallets: wallets.map(toWalletDto),
    timezone: input.timezone,
  };
}
