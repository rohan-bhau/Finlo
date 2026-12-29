import { z } from 'zod';
import { CHARGE_MODES, CHARGE_PROVIDERS } from '../constants/defaults.js';
import { nonNegativePaisaSchema, positivePaisaSchema } from './ledger.js';

export const aiChatMessageSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(1200),
  })
  .strict();

export const aiChatRequestSchema = z
  .object({
    message: z.string().trim().min(1, 'Message cannot be empty').max(800),
    history: z.array(aiChatMessageSchema).max(6).default([]),
  })
  .strict();

export const aiTranscribeRequestSchema = z
  .object({
    audioBase64: z.string().min(10).max(7_000_000, 'Audio clip is too large (max 5MB)'),
    mimeType: z.enum(['audio/m4a', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/webm']),
  })
  .strict();

export const aiProposedActionSchema = z.discriminatedUnion('actionType', [
  z
    .object({
      actionType: z.literal('CREATE_EXPENSE'),
      amountPaisa: positivePaisaSchema,
      walletId: z.string().min(1),
      categoryId: z.string().min(1),
      description: z.string().trim().min(1).max(160),
    })
    .strict(),
  z
    .object({
      actionType: z.literal('CREATE_INCOME'),
      amountPaisa: positivePaisaSchema,
      walletId: z.string().min(1),
      incomeSourceId: z.string().min(1).nullable().optional(),
      description: z.string().trim().min(1).max(160),
    })
    .strict(),
  z
    .object({
      actionType: z.literal('CREATE_TRANSFER'),
      amountPaisa: positivePaisaSchema,
      walletId: z.string().min(1),
      toWalletId: z.string().min(1),
      description: z.string().trim().max(160).optional(),
      chargeProvider: z.enum(CHARGE_PROVIDERS).nullable().optional(),
      chargeMode: z.enum(CHARGE_MODES).nullable().optional(),
      overrideChargePaisa: nonNegativePaisaSchema.nullable().optional(),
    })
    .strict(),
  z
    .object({
      actionType: z.literal('EDIT_TX'),
      targetTransactionId: z.string().min(1),
      amountPaisa: positivePaisaSchema.optional(),
      description: z.string().trim().min(1).max(160).optional(),
    })
    .strict(),
  z
    .object({
      actionType: z.literal('DELETE_TX'),
      targetTransactionId: z.string().min(1),
    })
    .strict(),
  z
    .object({
      actionType: z.literal('CREATE_HAWLAT'),
      direction: z.enum(['BORROWED', 'LENT']),
      personName: z.string().trim().min(1).max(80),
      amountPaisa: positivePaisaSchema,
      walletId: z.string().min(1),
      note: z.string().trim().max(160).optional(),
    })
    .strict(),
  z
    .object({
      actionType: z.literal('SETTLE_HAWLAT'),
      hawlatId: z.string().min(1),
      amountPaisa: positivePaisaSchema,
      walletId: z.string().min(1),
    })
    .strict(),
]);

export const aiStructuredModelOutputSchema = z
  .object({
    reply: z.string().trim().min(1).max(2000),
    proposedActions: z.array(aiProposedActionSchema).max(8).default([]),
  })
  .strict();

export type AiChatRequest = z.infer<typeof aiChatRequestSchema>;
export type AiTranscribeRequest = z.infer<typeof aiTranscribeRequestSchema>;
export type AiProposedAction = z.infer<typeof aiProposedActionSchema>;
export type AiStructuredModelOutput = z.infer<typeof aiStructuredModelOutputSchema>;

export interface AiDiffRow {
  field: string;
  before: string;
  after: string;
}

export interface AiActionDraftDto {
  id: string;
  actionType:
    | 'CREATE_EXPENSE'
    | 'CREATE_INCOME'
    | 'CREATE_TRANSFER'
    | 'EDIT_TX'
    | 'DELETE_TX'
    | 'CREATE_HAWLAT'
    | 'SETTLE_HAWLAT';
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
  expiresAt: string;
  title: string;
  summaryLines: string[];
  diffRows: AiDiffRow[];
  warningMessage: string | null;
}

export interface AiChatResponseDto {
  reply: string;
  providerUsed: string;
  drafts: AiActionDraftDto[];
}

export interface AiInsightDto {
  yearMonth: string;
  totalSpentPaisa: number;
  previousMonthSpentPaisa: number;
  cashoutFeesPaisa: number;
  avoidableBkashFeePaisa: number;
  tips: string[];
}
