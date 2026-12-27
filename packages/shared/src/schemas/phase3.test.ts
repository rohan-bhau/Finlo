import { describe, expect, it } from 'vitest';
import {
  computeSafeDailySpendPaisa,
  deleteAccountSchema,
  escapeCsvCell,
  updateProfileSchema,
  upsertBudgetSchema,
} from './phase3.js';

describe('phase 3 shared helpers and schemas', () => {
  it('computes safe daily spend accurately in integer paisa', () => {
    expect(computeSafeDailySpendPaisa(1_000_000, 10)).toBe(100_000); // 10,000 / 10 = 1,000 BDT/day
    expect(computeSafeDailySpendPaisa(0, 10)).toBe(0);
    expect(computeSafeDailySpendPaisa(-500, 5)).toBe(0);
    expect(computeSafeDailySpendPaisa(500_000, 0)).toBe(0);
  });

  it('escapes CSV cells containing commas, quotes, or newlines', () => {
    expect(escapeCsvCell('Rickshaw')).toBe('Rickshaw');
    expect(escapeCsvCell('Lunch, tea')).toBe('"Lunch, tea"');
    expect(escapeCsvCell('He said "ok"')).toBe('"He said ""ok"""');
    expect(escapeCsvCell(null)).toBe('');
  });

  it('validates IANA timezones and rejects unknown fields on updateProfileSchema', () => {
    expect(updateProfileSchema.safeParse({ timezone: 'Asia/Dhaka' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ timezone: 'Europe/London' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ timezone: 'Mars/Olympus' }).success).toBe(false);
    expect(
      updateProfileSchema.safeParse({ name: 'Rohan', role: 'admin' }).success
    ).toBe(false);
  });

  it('enforces DELETE literal on deleteAccountSchema and YYYY-MM on budgets', () => {
    expect(deleteAccountSchema.safeParse({ confirmationText: 'DELETE' }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirmationText: 'delete' }).success).toBe(false);

    expect(
      upsertBudgetSchema.safeParse({
        yearMonth: '2026-12',
        categoryId: null,
        limitPaisa: 1_500_000,
      }).success
    ).toBe(true);
    expect(
      upsertBudgetSchema.safeParse({
        yearMonth: '2026-12',
        categoryId: null,
        limitPaisa: 0,
      }).success
    ).toBe(false);
  });
});
