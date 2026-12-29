import { randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import {
  ERROR_CODES,
  escapeCsvCell,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type ExportQueryInput,
  type ProfileDto,
  type SessionInfoDto,
  type SetPasswordInput,
  type UpdateProfileInput,
} from '@finlo/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import { buildXlsxWorkbook } from '../../lib/xlsxBuilder.js';
import {
  invalidateSessionCacheById,
  invalidateSessionCacheByUser,
} from '../../middleware/auth.js';

interface ExportTicketRecord {
  userId: string;
  query: ExportQueryInput;
  expiresAt: number;
}

const exportTicketStore = new Map<string, ExportTicketRecord>();
const EXPORT_TICKET_TTL_MS = 90 * 1000;

function pruneExpiredTickets(): void {
  const now = Date.now();
  for (const [token, record] of exportTicketStore.entries()) {
    if (record.expiresAt <= now) {
      exportTicketStore.delete(token);
    }
  }
}

export async function getUserProfile(userId: string): Promise<ProfileDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      accounts: {
        select: { providerId: true, password: true },
      },
    },
  });

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
  }

  const hasPassword = user.accounts.some(
    (a) => a.providerId === 'credential' && Boolean(a.password)
  );

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    timezone: user.timezone,
    providers: Array.from(new Set(user.accounts.map((a) => a.providerId))),
    hasPassword,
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

  invalidateSessionCacheByUser(userId);
  return { changed: true, revokedOtherSessions: revoked };
}

export async function setUserPassword(
  userId: string,
  input: SetPasswordInput
): Promise<{ set: true }> {
  const existing = await prisma.account.findFirst({
    where: { userId, providerId: 'credential' },
  });

  if (existing?.password) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Password is already set. Use change password instead.'
    );
  }

  const newHash = await hashPassword(input.newPassword);

  if (existing) {
    await prisma.account.update({
      where: { id: existing.id },
      data: { password: newHash },
    });
  } else {
    await prisma.account.create({
      data: {
        userId,
        accountId: userId,
        providerId: 'credential',
        password: newHash,
      },
    });
  }

  return { set: true };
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
  invalidateSessionCacheById(existing.id);
  return { revoked: true };
}

export async function revokeOtherSessions(
  userId: string,
  currentSessionId: string
): Promise<{ revokedCount: number }> {
  const result = await prisma.session.deleteMany({
    where: { userId, id: { not: currentSessionId } },
  });
  invalidateSessionCacheByUser(userId);
  return { revokedCount: result.count };
}

export async function deleteUserAccount(
  userId: string,
  input: DeleteAccountInput
): Promise<{ deleted: true }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });
  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
  }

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
    await tx.hawlat.deleteMany({ where: { userId } });
    await tx.monthLedger.deleteMany({ where: { userId } });
    await tx.verification.deleteMany({ where: { identifier: user.email } });
    await tx.user.delete({ where: { id: userId } });
  });

  invalidateSessionCacheByUser(userId);
  return { deleted: true };
}

async function loadExportTransactions(userId: string, query: ExportQueryInput) {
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

  return prisma.transaction.findMany({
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
}

export async function exportUserLedgerFile(
  userId: string,
  query: ExportQueryInput
): Promise<{ filename: string; contentType: string; buffer: Buffer }> {
  const rows = await loadExportTransactions(userId, query);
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
      buffer: Buffer.from(JSON.stringify(payload, null, 2), 'utf8'),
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

  if (query.format === 'xlsx') {
    const sheetRows = rows.map((r) => [
      r.occurredAt.toISOString().replace('T', ' ').slice(0, 19),
      r.monthLedger.yearMonth,
      r.type,
      Number((Number(r.amountPaisa) / 100).toFixed(2)),
      r.wallet.name,
      r.toWallet?.name ?? '',
      r.category?.name ?? '',
      r.incomeSource?.name ?? '',
      r.description,
      r.createdVia,
    ]);

    return {
      filename: `finlo-${suffix}.xlsx`,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: buildXlsxWorkbook(`Finlo ${suffix}`, headers, sheetRows),
    };
  }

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

  // UTF-8 BOM ensures Excel opens CSV files with clean character encoding
  return {
    filename: `finlo-${suffix}.csv`,
    contentType: 'text/csv; charset=utf-8',
    buffer: Buffer.from(`\uFEFF${lines.join('\r\n')}`, 'utf8'),
  };
}

export async function exportUserLedgerData(
  userId: string,
  query: ExportQueryInput
): Promise<{ filename: string; contentType: string; content: string }> {
  const file = await exportUserLedgerFile(userId, query);
  return {
    filename: file.filename,
    contentType: file.contentType,
    content: query.format === 'xlsx' ? file.buffer.toString('base64') : file.buffer.toString('utf8'),
  };
}

export async function createExportDownloadTicket(
  userId: string,
  query: ExportQueryInput
): Promise<{ ticket: string; filename: string; downloadPath: string }> {
  pruneExpiredTickets();

  if (query.yearMonth) {
    const ledger = await prisma.monthLedger.findUnique({
      where: { userId_yearMonth: { userId, yearMonth: query.yearMonth } },
      select: { id: true },
    });
    if (!ledger) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Month ledger not found');
    }
  }

  const ticket = randomBytes(32).toString('hex');
  const suffix = query.yearMonth ?? 'all';
  const filename = `finlo-${suffix}.${query.format}`;

  exportTicketStore.set(ticket, {
    userId,
    query,
    expiresAt: Date.now() + EXPORT_TICKET_TTL_MS,
  });

  return {
    ticket,
    filename,
    downloadPath: `/api/profile/export-download/${ticket}`,
  };
}

export async function consumeExportDownloadTicket(
  ticket: string
): Promise<{ filename: string; contentType: string; buffer: Buffer }> {
  pruneExpiredTickets();
  const record = exportTicketStore.get(ticket);
  if (!record || record.expiresAt <= Date.now()) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Download link expired or invalid');
  }
  exportTicketStore.delete(ticket);
  return exportUserLedgerFile(record.userId, record.query);
}
