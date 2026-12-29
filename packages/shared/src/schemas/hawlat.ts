import { z } from 'zod';
import { positivePaisaSchema } from './ledger.js';

export const HAWLAT_DIRECTIONS = ['BORROWED', 'LENT'] as const;
export type HawlatDirection = (typeof HAWLAT_DIRECTIONS)[number];

export const HAWLAT_STATUSES = ['OPEN', 'PARTIAL', 'SETTLED'] as const;
export type HawlatStatus = (typeof HAWLAT_STATUSES)[number];

export const createHawlatSchema = z
  .object({
    direction: z.enum(HAWLAT_DIRECTIONS),
    personName: z.string().trim().min(1, 'Person name is required').max(80),
    amountPaisa: positivePaisaSchema,
    walletId: z.string().min(1, 'Wallet is required'),
    note: z.string().trim().max(160).default(''),
    dueDate: z.string().datetime({ offset: true }).nullable().optional(),
    occurredAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict();

export const settleHawlatSchema = z
  .object({
    amountPaisa: positivePaisaSchema,
    walletId: z.string().min(1, 'Wallet is required'),
  })
  .strict();

export type CreateHawlatInput = z.infer<typeof createHawlatSchema>;
export type SettleHawlatInput = z.infer<typeof settleHawlatSchema>;

export interface HawlatDto {
  id: string;
  direction: HawlatDirection;
  personName: string;
  amountPaisa: number;
  settledPaisa: number;
  remainingPaisa: number;
  walletId: string;
  walletName: string;
  walletType: string;
  note: string;
  status: HawlatStatus;
  dueDate: string | null;
  occurredAt: string;
  settledAt: string | null;
}

export interface HawlatSummaryDto {
  totalOwedByMePaisa: number;
  totalOwedToMePaisa: number;
  openCount: number;
  items: HawlatDto[];
}
