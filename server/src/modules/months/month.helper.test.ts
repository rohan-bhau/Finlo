import { describe, expect, it } from 'vitest';
import type { MonthLedger } from '@prisma/client';
import {
  assertLedgerWritable,
  computeGraceEndsAt,
  getYearMonthInTimezone,
} from './month.helper.js';

describe('month timezone and grace lock helpers', () => {
  it('resolves calendar month accurately across Dhaka (UTC+6) and London (UTC)', () => {
    // 2026-12-31 20:00 UTC is 2027-01-01 02:00 in Asia/Dhaka, still 2026-12-31 in Europe/London
    const boundaryUtc = new Date('2026-12-31T20:00:00.000Z');
    expect(getYearMonthInTimezone(boundaryUtc, 'Asia/Dhaka')).toBe('2027-01');
    expect(getYearMonthInTimezone(boundaryUtc, 'Europe/London')).toBe('2026-12');
  });

  it('computes Day 4 00:00 Asia/Dhaka grace lock timestamp accurately', () => {
    const graceEnds = computeGraceEndsAt('2026-12', 'Asia/Dhaka');
    // 2027-01-04 00:00:00 +06:00 === 2027-01-03 18:00:00 UTC
    expect(graceEnds.toISOString()).toBe('2027-01-03T18:00:00.000Z');
  });

  it('allows writes during OPEN and active GRACE, and rejects LOCKED or expired GRACE', () => {
    const graceEndsAt = new Date('2027-01-03T18:00:00.000Z');
    const baseLedger: MonthLedger = {
      id: 'ledger-1',
      userId: 'user-1',
      yearMonth: '2026-12',
      timezone: 'Asia/Dhaka',
      status: 'GRACE',
      openingBalancePaisa: 0n,
      openingWalletSnapshots: {},
      closingBalancePaisa: 0n,
      closingWalletSnapshots: {},
      graceEndsAt,
      lockedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(() =>
      assertLedgerWritable(baseLedger, new Date('2027-01-03T17:59:59.000Z'))
    ).not.toThrow();

    expect(() =>
      assertLedgerWritable(baseLedger, new Date('2027-01-03T18:00:00.000Z'))
    ).toThrow('permanently locked');

    expect(() =>
      assertLedgerWritable({ ...baseLedger, status: 'LOCKED' }, new Date('2027-01-01T00:00:00.000Z'))
    ).toThrow('permanently locked');
  });
});
