import { describe, expect, it } from 'vitest';
import { aiChatRequestSchema, aiStructuredModelOutputSchema } from './ai.js';

describe('AI Coach guardrail schemas', () => {
  it('rejects cross-user userId injection inside LLM proposedActions', () => {
    const injected = aiStructuredModelOutputSchema.safeParse({
      reply: 'Done',
      proposedActions: [
        {
          actionType: 'CREATE_EXPENSE',
          userId: 'other-user-id',
          amountPaisa: 5000,
          walletId: 'w-1',
          categoryId: 'c-1',
          description: 'Rickshaw',
        },
      ],
    });
    expect(injected.success).toBe(false);
  });

  it('rejects negative amounts and unknown action types from model output', () => {
    const negative = aiStructuredModelOutputSchema.safeParse({
      reply: 'Adding expense',
      proposedActions: [
        {
          actionType: 'CREATE_EXPENSE',
          amountPaisa: -1000,
          walletId: 'w-1',
          categoryId: 'c-1',
          description: 'Invalid',
        },
      ],
    });
    expect(negative.success).toBe(false);

    const unknownAction = aiStructuredModelOutputSchema.safeParse({
      reply: 'Dropping data',
      proposedActions: [{ actionType: 'DELETE_ALL_USERS' }],
    });
    expect(unknownAction.success).toBe(false);
  });

  it('accepts valid structured expense and transfer proposals', () => {
    const valid = aiStructuredModelOutputSchema.safeParse({
      reply: '3000 taka bKash Priyo cash-out draft ready korsi, confirm koro.',
      proposedActions: [
        {
          actionType: 'CREATE_TRANSFER',
          amountPaisa: 300_000,
          walletId: 'bkash-1',
          toWalletId: 'cash-1',
          chargeProvider: 'BKASH',
          chargeMode: 'PRIYO_AGENT',
        },
      ],
    });
    expect(valid.success).toBe(true);
  });

  it('caps chat message length and rejects unknown fields', () => {
    expect(aiChatRequestSchema.safeParse({ message: 'Summary dao' }).success).toBe(true);
    expect(
      aiChatRequestSchema.safeParse({ message: 'Summary dao', userId: 'spoofed' }).success
    ).toBe(false);
  });
});
