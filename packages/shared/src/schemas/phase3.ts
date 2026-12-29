import { z } from 'zod';
import { passwordSchema } from './auth.js';
import {
  nonNegativePaisaSchema,
  positivePaisaSchema,
  timezoneSchema,
  type TransactionDto,
  type WalletDto,
} from './ledger.js';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
    timezone: timezoneSchema.optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: passwordSchema,
  })
  .strict();

export const setPasswordSchema = z
  .object({
    newPassword: passwordSchema,
  })
  .strict();

export const deleteAccountSchema = z
  .object({
    confirmationText: z.literal('DELETE', {
      errorMap: () => ({ message: 'Type DELETE to confirm permanent account deletion' }),
    }),
    password: z.string().min(1).max(128).optional(),
  })
  .strict();

export const upsertBudgetSchema = z
  .object({
    yearMonth: z.string().regex(/^\d{4}-\d{2}$/, 'yearMonth must be YYYY-MM'),
    categoryId: z.string().min(1).nullable().default(null),
    limitPaisa: positivePaisaSchema,
  })
  .strict();

export const exportQuerySchema = z
  .object({
    yearMonth: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'yearMonth must be YYYY-MM')
      .optional(),
    format: z.enum(['csv', 'xlsx', 'json']).default('csv'),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
export type UpsertBudgetInput = z.infer<typeof upsertBudgetSchema>;
export type ExportQueryInput = z.infer<typeof exportQuerySchema>;

export interface CategoryBreakdownItem {
  categoryId: string | null;
  categoryName: string;
  totalPaisa: number;
  percentage: number;
}

export interface ActiveGraceBannerDto {
  yearMonth: string;
  graceEndsAt: string;
  hoursRemaining: number;
}

export interface DashboardSummaryDto {
  yearMonth: string;
  timezone: string;
  openingBalancePaisa: number;
  openingWalletSnapshots: Record<string, number>;
  totalReceivedPaisa: number;
  totalSpentPaisa: number;
  totalAvailablePaisa: number;
  safeDailySpendPaisa: number;
  remainingDaysInMonth: number;
  activeGraceMonth: ActiveGraceBannerDto | null;
  wallets: WalletDto[];
  recentTransactions: TransactionDto[];
}

export interface MonthCardDto {
  id: string;
  yearMonth: string;
  timezone: string;
  status: 'OPEN' | 'GRACE' | 'LOCKED';
  graceEndsAt: string;
  lockedAt: string | null;
  openingBalancePaisa: number;
  totalReceivedPaisa: number;
  totalSpentPaisa: number;
  closingBalancePaisa: number;
  topCategories: CategoryBreakdownItem[];
}

export interface MonthDetailDto {
  card: MonthCardDto;
  isWritable: boolean;
  openingWalletSnapshots: Record<string, number>;
  closingWalletSnapshots: Record<string, number>;
  categoryBreakdown: CategoryBreakdownItem[];
  walletNames: Record<string, string>;
}

export interface BudgetWithSpendDto {
  id: string;
  yearMonth: string;
  categoryId: string | null;
  categoryName: string | null;
  limitPaisa: number;
  spentPaisa: number;
  percentUsed: number;
}

export interface ProfileDto {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  timezone: string;
  providers: string[];
  hasPassword: boolean;
  createdAt: string;
}

export interface SessionInfoDto {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export function computeSafeDailySpendPaisa(
  availablePaisa: number,
  remainingDaysInMonth: number
): number {
  if (availablePaisa <= 0 || remainingDaysInMonth <= 0) {
    return 0;
  }
  return Math.floor(availablePaisa / remainingDaysInMonth);
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

// Keep nonNegativePaisaSchema referenced for shared validation parity
export const budgetSpendSchema = nonNegativePaisaSchema;
