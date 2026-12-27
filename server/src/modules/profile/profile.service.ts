import { hashPassword, verifyPassword } from 'better-auth/crypto';
import {
  ERROR_CODES,
  escapeCsvCell,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type ExportQueryInput,
  type ProfileDto,
  type SessionInfoDto,
  type UpdateProfileInput,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';

export async function getUserProfile(userId: string): Promise<ProfileDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      accounts: {
        select: { providerId: true },
      },
    },
  });

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    timezone: user.timezone,
    providers: Array.from(new Set(user.accounts.map((a) => a.providerId))),
    createdAt: user.createdAt.toISOString(),
  };
}

export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<ProfileDto> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
    },
  });

  return getUserProfile(userId);
}

export async function changeUserPassword(
  userId: string,
  currentSessionId: string,
  input: ChangePasswordInput
): Promise<{ changed: true; revokedOtherSessions: number }> {
  const credential = await prisma.account.findFirst({
    where: { userId, providerId: 'credential' },
  });

  if (!credential?.password) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Password sign-in is not configured for this account'
    );
  }

  const isCurrentValid = await verifyPassword({
    hash: credential.password,
    password: input.currentPassword,
  });
  if (!isCurrentValid) {
    throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Current password is incorrect');
  }

  const newHash = await hashPassword(input.newPassword);

  const revoked = await prisma.$transaction(async (tx) => {
    await tx.account.update({
      where: { id: credential.id },
      data: { password: newHash },
    });

    const result = await tx.session.deleteMany({
      where: { userId, id: { not: currentSessionId } },
    });
    return result.count;
  });

  return { changed: true, revokedOtherSessions: revoked };
}

export async function listActiveSessions(
  userId: string,
  currentSessionId: string
): Promise<SessionInfoDto[]> {
  const sessions = await prisma.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });

  return sessions.map((s) => ({
    id: s.id,
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    isCurrent: s.id === currentSessionId,
  }));
}

export async function revokeSessionById(
  userId: string,
  sessionId: string
): Promise<{ revoked: true }> {
  const existing = await prisma.session.findFirst({
    where: { id: sessionId, userId },
  });
  if (!existing) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Session not found');
  }

  await prisma.session.delete({ where: { id: existing.id } });
  return { revoked: true };
}

export async function revokeOtherSessions(
  userId: string,
  currentSessionId: string
): Promise<{ revokedCount: number }> {
  const result = await prisma.session.deleteMany({
    where: { userId, id: { not: currentSessionId } },
  });
  return { revokedCount: result.count };
}

export async function deleteUserAccount(
  userId: string,
  input: DeleteAccountInput
): Promise<{ deleted: true }> {
  const credential = await prisma.account.findFirst({
    where: { userId, providerId: 'credential' },
  });

  if (credential?.password) {
    if (!input.password) {
      throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Password is required to delete account');
    }
    const ok = await verifyPassword({
      hash: credential.password,
      password: input.password,
    });
    if (!ok) {
      throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Incorrect password');
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.transaction.deleteMany({ where: { userId } });
    await tx.monthLedger.deleteMany({ where: { userId } });
    await tx.user.delete({ where: { id: userId } });
  });

  return { deleted: true };
}

export async function exportUserLedgerData(
  userId: string,
  query: ExportQueryInput
): Promise<{ filename: string; contentType: string; content: string }> {
  let monthLedgerId: string | undefined;
  if (query.yearMonth) {
    const ledger = await prisma.monthLedger.findUnique({
      where: { userId_yearMonth: { userId, yearMonth: query.yearMonth } },
      select: { id: true },
    });
    if (!ledger) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Month ledger not found');
    }
    monthLedgerId = ledger.id;
  }

  const rows = await prisma.transaction.findMany({
    where: {
      userId,
      ...(monthLedgerId ? { monthLedgerId } : {}),
    },
    include: {
      monthLedger: { select: { yearMonth: true } },
      wallet: { select: { name: true } },
      toWallet: { select: { name: true } },
      category: { select: { name: true } },
      incomeSource: { select: { name: true } },
    },
    orderBy: [{ occurredAt: 'desc' }],
    take: 5000,
  });

  const suffix = query.yearMonth ?? 'all';

  if (query.format === 'json') {
    const payload = rows.map((r) => ({
      date: r.occurredAt.toISOString(),
      month: r.monthLedger.yearMonth,
      type: r.type,
      amountBdt: Number(r.amountPaisa) / 100,
      wallet: r.wallet.name,
      toWallet: r.toWallet?.name ?? null,
      category: r.category?.name ?? null,
      source: r.incomeSource?.name ?? null,
      description: r.description,
      origin: r.createdVia,
    }));

    return {
      filename: `finlo-${suffix}.json`,
      contentType: 'application/json; charset=utf-8',
      content: JSON.stringify(payload, null, 2),
    };
  }

  const headers = [
    'Date (UTC)',
    'Month',
    'Type',
    'Amount (BDT)',
    'Wallet',
    'To Wallet',
    'Category',
    'Source',
    'Description',
    'Origin',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.occurredAt.toISOString(),
        r.monthLedger.yearMonth,
        r.type,
        (Number(r.amountPaisa) / 100).toFixed(2),
        r.wallet.name,
        r.toWallet?.name ?? '',
        r.category?.name ?? '',
        r.incomeSource?.name ?? '',
        r.description,
        r.createdVia,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return {
    filename: `finlo-${suffix}.csv`,
    contentType: 'text/csv; charset=utf-8',
    content: lines.join('\n'),
  };
}
