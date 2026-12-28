import { describe, expect, it } from 'vitest';
import { buildXlsxWorkbook } from './xlsxBuilder.js';

describe('buildXlsxWorkbook', () => {
  it('generates a valid ZIP-backed OOXML workbook buffer', () => {
    const buffer = buildXlsxWorkbook(
      'Finlo 2026-12',
      ['Date', 'Description', 'Amount (BDT)'],
      [
        ['2026-12-28', 'Mess meal & groceries <Dhaka>', 450.5],
        ['2026-12-27', 'bKash cash-out charge', 13.95],
      ]
    );

    expect(buffer.length).toBeGreaterThan(200);
    // ZIP local file header magic bytes PK\x03\x04
    expect(buffer.readUInt32LE(0)).toBe(0x04034b50);
    // Contains required OOXML entries in central directory
    const ascii = buffer.toString('latin1');
    expect(ascii).toContain('[Content_Types].xml');
    expect(ascii).toContain('xl/workbook.xml');
    expect(ascii).toContain('xl/styles.xml');
    expect(ascii).toContain('xl/worksheets/sheet1.xml');
  });
});
