import type { Prisma } from '@prisma/client';
import {
  ERROR_CODES,
  formatBdtFromPaisa,
  type CreateHawlatInput,
  type HawlatDto,
  type HawlatSummaryDto,
  type SettleHawlatInput,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';

const hawlatInclude = {
  wallet: { select: { name: true, type: true } },
} satisfies Prisma.HawlatInclude;

type HawlatWithWallet = Prisma.HawlatGetPayload<{ include: typeof hawlatInclude }>;

function toHawlatDto(item: HawlatWithWallet): HawlatDto {
  const amountPaisa = Number(item.amountPaisa);
  const settledPaisa = Number(item.settledPaisa);
  return {
    id: item.id,
    direction: item.direction,
    personName: item.personName,
    amountPaisa,
    settledPaisa,
    remainingPaisa: Math.max(0, amountPaisa - settledPaisa),
    walletId: item.walletId,
    walletName: item.wallet.name,
    walletType: item.wallet.type,
    note: item.note,
    status: item.status,
    dueDate: item.dueDate ? item.dueDate.toISOString() : null,
    occurredAt: item.occurredAt.toISOString(),
    settledAt: item.settledAt ? item.settledAt.toISOString() : null,
  };
}

export async function listHawlats(userId: string): Promise<HawlatSummaryDto> {
  const rows = await prisma.hawlat.findMany({
    where: { userId },
    include: hawlatInclude,
    orderBy: [{ status: 'asc' }, { occurredAt: 'desc' }],
    take: 200,
  });

  const items = rows.map(toHawlatDto);
  let totalOwedByMePaisa = 0;
  let totalOwedToMePaisa = 0;
  let openCount = 0;

  for (const item of items) {
    if (item.status !== 'SETTLED' && item.remainingPaisa > 0) {
      openCount += 1;
      if (item.direction === 'BORROWED') {
        totalOwedByMePaisa += item.remainingPaisa;
      } else {
        totalOwedToMePaisa += item.remainingPaisa;
      }
    }
  }

  return {
    totalOwedByMePaisa,
    totalOwedToMePaisa,
    openCount,
    items,
  };
}

export async function createHawlat(
  userId: string,
  input: CreateHawlatInput
): Promise<HawlatDto> {
  const amount = BigInt(input.amountPaisa);
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  const dueDate = input.dueDate ? new Date(input.dueDate) : null;

  const created = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findFirst({
      where: { id: input.walletId, userId, isArchived: false },
    });
    if (!wallet) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Wallet not found');
    }

    if (input.direction === 'LENT' && wallet.balancePaisa < amount) {
      throw new AppError(
        400,
        ERROR_CODES.INSUFFICIENT_BALANCE,
        `Insufficient balance in ${wallet.name}. Available: ${formatBdtFromPaisa(Number(wallet.balancePaisa))}, needed: ${formatBdtFromPaisa(input.amountPaisa)}.`
      );
    }

    const record = await tx.hawlat.create({
      data: {
        userId,
        direction: input.direction,
        personName: input.personName,
        amountPaisa: amount,
        walletId: wallet.id,
        note: input.note,
        dueDate,
        occurredAt,
      },
      include: hawlatInclude,
    });

    const delta = input.direction === 'BORROWED' ? amount : -amount;
    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balancePaisa: { increment: delta } },
    });

    return record;
  });

  return toHawlatDto(created);
}

export async function settleHawlat(
  userId: string,
  hawlatId: string,
  input: SettleHawlatInput
): Promise<HawlatDto> {
  const payAmount = BigInt(input.amountPaisa);

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.hawlat.findFirst({
      where: { id: hawlatId, userId },
    });
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Hawlat record not found');
    }
    if (existing.status === 'SETTLED') {
      throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'This hawlat is already settled');
    }

    const remaining = existing.amountPaisa - existing.settledPaisa;
    if (payAmount > remaining) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        `Amount exceeds remaining balance (${formatBdtFromPaisa(Number(remaining))}).`
      );
    }

    const wallet = await tx.wallet.findFirst({
      where: { id: input.walletId, userId, isArchived: false },
    });
    if (!wallet) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Wallet not found');
    }

    if (existing.direction === 'BORROWED' && wallet.balancePaisa < payAmount) {
      throw new AppError(
        400,
        ERROR_CODES.INSUFFICIENT_BALANCE,
        `Insufficient balance in ${wallet.name}. Available: ${formatBdtFromPaisa(Number(wallet.balancePaisa))}, needed: ${formatBdtFromPaisa(input.amountPaisa)}.`
      );
    }

    const nextSettled = existing.settledPaisa + payAmount;
    const isFullySettled = nextSettled >= existing.amountPaisa;

    const record = await tx.hawlat.update({
      where: { id: existing.id },
      data: {
        settledPaisa: nextSettled,
        status: isFullySettled ? 'SETTLED' : 'PARTIAL',
        settledAt: isFullySettled ? new Date() : null,
      },
      include: hawlatInclude,
    });

    // Repaying a BORROWED hawlat deducts from wallet; receiving back a LENT hawlat adds to wallet
    const delta = existing.direction === 'BORROWED' ? -payAmount : payAmount;
    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balancePaisa: { increment: delta } },
    });

    return record;
  });

  return toHawlatDto(updated);
}

export async function deleteHawlat(
  userId: string,
  hawlatId: string
): Promise<{ deletedId: string }> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.hawlat.findFirst({
      where: { id: hawlatId, userId },
    });
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Hawlat record not found');
    }

    if (existing.status === 'PARTIAL') {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Settle the remaining amount before deleting a partially paid hawlat.'
      );
    }

    if (existing.status === 'OPEN') {
      const wallet = await tx.wallet.findUnique({ where: { id: existing.walletId } });
      if (wallet) {
        if (existing.direction === 'BORROWED' && wallet.balancePaisa < existing.amountPaisa) {
          throw new AppError(
            400,
            ERROR_CODES.INSUFFICIENT_BALANCE,
            `Cannot undo borrowed hawlat because ${wallet.name} has less than ${formatBdtFromPaisa(Number(existing.amountPaisa))}.`
          );
        }
        const reverseDelta =
          existing.direction === 'BORROWED' ? -existing.amountPaisa : existing.amountPaisa;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balancePaisa: { increment: reverseDelta } },
        });
      }
    }

    await tx.hawlat.delete({ where: { id: existing.id } });
  });

  return { deletedId: hawlatId };
}
