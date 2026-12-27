import { describe, expect, it } from 'vitest';
import {
  calculateCashoutCharge,
  formatBdtFromPaisa,
  getDefaultRule,
  parseBdtToPaisa,
} from './calculator.js';

describe('BD cash-out charge calculator', () => {
  it('calculates exact bKash Priyo Agent charge within 50k monthly quota', () => {
    const rule = getDefaultRule('BKASH', 'PRIYO_AGENT')!;
    const result = calculateCashoutCharge({
      amountPaisa: 500_000, // 5,000 BDT
      rule,
      usedMonthlyQuotaPaisa: 0,
    });

    expect(result.chargePaisa).toBe(6975); // 69.75 BDT
    expect(result.totalDeductedPaisa).toBe(506_975);
    expect(result.isQuotaExceeded).toBe(false);
    expect(result.remainingQuotaAfterPaisa).toBe(4_500_000);
    expect(result.autoDescription).toContain('bKash Priyo Agent cash-out charge');
  });

  it('splits charge accurately when bKash Priyo crosses the 50,000 BDT monthly quota', () => {
    const rule = getDefaultRule('BKASH', 'PRIYO_AGENT')!;
    const result = calculateCashoutCharge({
      amountPaisa: 1_000_000, // 10,000 BDT
      rule,
      usedMonthlyQuotaPaisa: 4_500_000, // 45,000 BDT already used
    });

    // 5,000 BDT at 1.395% = 69.75 BDT (6975) + 5,000 BDT at 1.85% = 92.50 BDT (9250)
    expect(result.priyoPortionPaisa).toBe(500_000);
    expect(result.normalPortionPaisa).toBe(500_000);
    expect(result.chargePaisa).toBe(16225);
    expect(result.isSplitQuota).toBe(true);
    expect(result.isQuotaExceeded).toBe(true);
    expect(result.remainingQuotaAfterPaisa).toBe(0);
  });

  it('calculates bKash Normal Agent, Partner ATM, Nagad App, and Rocket DBBL ATM accurately', () => {
    expect(
      calculateCashoutCharge({
        amountPaisa: 1_000_000,
        rule: getDefaultRule('BKASH', 'NORMAL_AGENT')!,
      }).chargePaisa
    ).toBe(18500);

    expect(
      calculateCashoutCharge({
        amountPaisa: 1_000_000,
        rule: getDefaultRule('BKASH', 'PARTNER_ATM')!,
      }).chargePaisa
    ).toBe(14900);

    expect(
      calculateCashoutCharge({
        amountPaisa: 1_000_000,
        rule: getDefaultRule('NAGAD', 'APP')!,
      }).chargePaisa
    ).toBe(12990);

    expect(
      calculateCashoutCharge({
        amountPaisa: 1_000_000,
        rule: getDefaultRule('ROCKET', 'DBBL_ATM')!,
      }).chargePaisa
    ).toBe(9000);
  });

  it('applies NPSB other-bank ATM tier 1 (15 BDT) for first 5 and tier 2 (30 BDT) after', () => {
    const rule = getDefaultRule('BANK_ATM', 'OTHER_BANK_ATM')!;

    const fifth = calculateCashoutCharge({
      amountPaisa: 500_000,
      rule,
      usedMonthlyTier1Count: 4,
    });
    expect(fifth.chargePaisa).toBe(1500);

    const sixth = calculateCashoutCharge({
      amountPaisa: 500_000,
      rule,
      usedMonthlyTier1Count: 5,
    });
    expect(sixth.chargePaisa).toBe(3000);
    expect(sixth.warningMessage).toBeTruthy();
  });

  it('honors manual charge override and BDT parsing/formatting', () => {
    const rule = getDefaultRule('BKASH', 'NORMAL_AGENT')!;
    const overridden = calculateCashoutCharge({
      amountPaisa: 200_000,
      rule,
      overrideChargePaisa: 3500,
    });
    expect(overridden.chargePaisa).toBe(3500);
    expect(parseBdtToPaisa('1,250.50')).toBe(125050);
    expect(parseBdtToPaisa('-50')).toBeNull();
    expect(formatBdtFromPaisa(6975)).toBe('69.75 BDT');
  });
});
