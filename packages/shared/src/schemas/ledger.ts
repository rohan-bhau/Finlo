import { z } from 'zod';
import { CHARGE_MODES, CHARGE_PROVIDERS, WALLET_TYPES } from '../constants/defaults.js';

export const MAX_AMOUNT_PAISA = 1_000_000_000_000;

export const positivePaisaSchema = z
  .number()
  .int('Amount must be a whole paisa integer')
  .min(1, 'Amount must be greater than 0')
  .max(MAX_AMOUNT_PAISA, 'Amount exceeds maximum allowed limit');

export const nonNegativePaisaSchema = z
  .number()
  .int()
  .min(0, 'Amount cannot be negative')
  .max(MAX_AMOUNT_PAISA);

export const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine((tz) => {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, 'Invalid IANA timezone');

export const createWalletSchema = z
  .object({
    name: z.string().trim().min(1, 'Wallet name is required').max(40),
    type: z.enum(WALLET_TYPES),
    initialBalancePaisa: nonNegativePaisaSchema.default(0),
  })
  .strict();

export const updateWalletSchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    sortOrder: z.number().int().min(0).max(100).optional(),
    isArchived: z.boolean().optional(),
  })
  .strict();

export const onboardingInitSchema = z
  .object({
    timezone: timezoneSchema,
    wallets: z
      .array(
        z
          .object({
            walletId: z.string().min(1),
            balancePaisa: nonNegativePaisaSchema,
          })
          .strict()
      )
      .min(1),
  })
  .strict();

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(1, 'Category name is required').max(40),
    icon: z.string().trim().min(1).max(32),
    presetDescriptions: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    icon: z.string().trim().min(1).max(32).optional(),
    presetDescriptions: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
    isArchived: z.boolean().optional(),
  })
  .strict();

export const createIncomeSourceSchema = z
  .object({
    name: z.string().trim().min(1, 'Source name is required').max(40),
  })
  .strict();

export const updateChargeRuleSchema = z
  .object({
    ratePpm: z.number().int().min(0).max(100_000).nullable().optional(),
    flatPaisa: nonNegativePaisaSchema.nullable().optional(),
    tier2FlatPaisa: nonNegativePaisaSchema.nullable().optional(),
    monthlyQuotaPaisa: nonNegativePaisaSchema.nullable().optional(),
    monthlyTier1Count: z.number().int().min(0).max(100).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const chargePreviewSchema = z
  .object({
    amountPaisa: positivePaisaSchema,
    provider: z.enum(CHARGE_PROVIDERS),
    mode: z.enum(CHARGE_MODES),
    overrideChargePaisa: nonNegativePaisaSchema.nullable().optional(),
  })
  .strict();

export const createIncomeSchema = z
  .object({
    amountPaisa: positivePaisaSchema,
    walletId: z.string().min(1),
    incomeSourceId: z.string().min(1).nullable().optional(),
    description: z.string().trim().min(1, 'Short note is required').max(160),
    occurredAt: z.string().datetime().optional(),
  })
  .strict();

export const createExpenseSchema = z
  .object({
    amountPaisa: positivePaisaSchema,
    walletId: z.string().min(1),
    categoryId: z.string().min(1),
    description: z.string().trim().min(1, 'Description is required').max(160),
    occurredAt: z.string().datetime().optional(),
    createdVia: z.enum(['MANUAL', 'QUICK_SUGGESTION']).default('MANUAL'),
  })
  .strict();

export const createTransferSchema = z
  .object({
    amountPaisa: positivePaisaSchema,
    walletId: z.string().min(1),
    toWalletId: z.string().min(1),
    description: z.string().trim().max(160).optional(),
    chargeProvider: z.enum(CHARGE_PROVIDERS).nullable().optional(),
    chargeMode: z.enum(CHARGE_MODES).nullable().optional(),
    overrideChargePaisa: nonNegativePaisaSchema.nullable().optional(),
    occurredAt: z.string().datetime().optional(),
  })
  .strict()
  .refine((data) => data.walletId !== data.toWalletId, {
    message: 'Source and destination wallets must be different',
    path: ['toWalletId'],
  });

export const updateTransactionSchema = z
  .object({
    amountPaisa: positivePaisaSchema.optional(),
    walletId: z.string().min(1).optional(),
    categoryId: z.string().min(1).nullable().optional(),
    incomeSourceId: z.string().min(1).nullable().optional(),
    description: z.string().trim().min(1).max(160).optional(),
    occurredAt: z.string().datetime().optional(),
  })
  .strict();

export const listTransactionsQuerySchema = z
  .object({
    yearMonth: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'yearMonth must be YYYY-MM')
      .optional(),
    type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']).optional(),
    walletId: z.string().min(1).optional(),
    categoryId: z.string().min(1).optional(),
    search: z.string().trim().max(80).optional(),
    cursor: z.string().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type CreateWalletInput = z.infer<typeof createWalletSchema>;
export type UpdateWalletInput = z.infer<typeof updateWalletSchema>;
export type OnboardingInitInput = z.infer<typeof onboardingInitSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateIncomeSourceInput = z.infer<typeof createIncomeSourceSchema>;
export type UpdateChargeRuleInput = z.infer<typeof updateChargeRuleSchema>;
export type ChargePreviewInput = z.infer<typeof chargePreviewSchema>;
export type CreateIncomeInput = z.infer<typeof createIncomeSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export interface WalletDto {
  id: string;
  name: string;
  type: (typeof WALLET_TYPES)[number];
  balancePaisa: number;
  sortOrder: number;
  isArchived: boolean;
}

export interface CategoryDto {
  id: string;
  name: string;
  icon: string;
  presetDescriptions: string[];
  isSystem: boolean;
  isArchived: boolean;
}

export interface IncomeSourceDto {
  id: string;
  name: string;
  isArchived: boolean;
}

export interface ChargeRuleDto {
  id: string;
  provider: (typeof CHARGE_PROVIDERS)[number];
  mode: (typeof CHARGE_MODES)[number];
  label: string;
  ratePpm: number | null;
  flatPaisa: number | null;
  tier2FlatPaisa: number | null;
  monthlyQuotaPaisa: number | null;
  monthlyTier1Count: number | null;
  isActive: boolean;
}

export interface MonthlyChargeUsageDto {
  yearMonth: string;
  bkashPriyoUsedPaisa: number;
  bkashPriyoQuotaPaisa: number;
  npsbOtherAtmUsedCount: number;
  npsbOtherAtmTier1Limit: number;
}

export interface TransactionDto {
  id: string;
  monthLedgerId: string;
  yearMonth: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  amountPaisa: number;
  walletId: string;
  walletName: string;
  toWalletId: string | null;
  toWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  incomeSourceId: string | null;
  incomeSourceName: string | null;
  description: string;
  linkedTransferId: string | null;
  chargeProvider: (typeof CHARGE_PROVIDERS)[number] | null;
  chargeMode: (typeof CHARGE_MODES)[number] | null;
  createdVia: 'MANUAL' | 'QUICK_SUGGESTION' | 'AI_CONFIRMED' | 'AUTO_CHARGE';
  occurredAt: string;
}

export interface RepeatSuggestionDto {
  description: string;
  amountPaisa: number;
  categoryId: string;
  categoryName: string;
  walletId: string;
  walletName: string;
  frequency: number;
}
