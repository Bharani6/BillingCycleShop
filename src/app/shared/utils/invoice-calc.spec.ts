import { describe, expect, it } from 'vitest';
import { createSampleInvoice } from '../../core/data/billing-defaults';
import { calculateDiscountFromNetPayable, calculateInvoiceTotals } from './invoice-calc';
import {
  formatDisplayDate,
  formatINR,
  numberToIndianWords,
  sanitizeWhatsAppPhone,
} from './indian-format';

describe('Sathya Cycle Mart invoice calculations', () => {
  it('matches the shared sample invoice (SCM/2025-26/1042) to the exact paisa', () => {
    const sample = createSampleInvoice();
    const { lines, totals } = calculateInvoiceTotals(sample.items);

    expect(lines.length).toBe(4);
    expect(lines[0].grossAmount).toBe(14500);
    expect(lines[0].taxableValue).toBe(13050);
    expect(lines[0].cgstAmount).toBe(783);
    expect(lines[0].sgstAmount).toBe(783);
    expect(lines[0].totalAmount).toBe(14616);

    expect(lines[1].taxableValue).toBe(3990);
    expect(lines[1].cgstAmount).toBe(239.4);
    expect(lines[1].totalAmount).toBe(4468.8);

    expect(lines[2].taxableValue).toBe(1200);
    expect(lines[2].totalAmount).toBe(1344);

    expect(lines[3].taxableValue).toBe(450);
    expect(lines[3].totalAmount).toBe(504);

    expect(totals.itemCount).toBe(4);
    expect(totals.totalQty).toBe(4);
    expect(totals.totalTaxableValue).toBe(18690);
    expect(totals.totalCgst).toBe(1121.4);
    expect(totals.totalSgst).toBe(1121.4);
    expect(totals.exactGrandTotal).toBe(20932.8);
    expect(totals.roundOff).toBe(0.2);
    expect(totals.netPayableAmount).toBe(20933);
    expect(totals.amountInWords).toBe('Rupees Twenty Thousand Nine Hundred Thirty-Three Only');

    expect(totals.hsnBreakup).toEqual([
      {
        hsnCode: '87120010',
        taxableValue: 17040,
        cgstRate: 6,
        cgstAmount: 1022.4,
        sgstRate: 6,
        sgstAmount: 1022.4,
        totalTax: 2044.8,
      },
      {
        hsnCode: '87149990',
        taxableValue: 1200,
        cgstRate: 6,
        cgstAmount: 72,
        sgstRate: 6,
        sgstAmount: 72,
        totalTax: 144,
      },
      {
        hsnCode: '87149290',
        taxableValue: 450,
        cgstRate: 6,
        cgstAmount: 27,
        sgstRate: 6,
        sgstAmount: 27,
        totalTax: 54,
      },
    ]);
  });

  it('formats Indian currency, words, dates, and WhatsApp phone numbers correctly', () => {
    expect(formatINR(14500)).toBe('14,500.00');
    expect(formatINR(125000)).toBe('1,25,000.00');
    expect(numberToIndianWords(125450)).toBe(
      'Rupees One Lakh Twenty-Five Thousand Four Hundred Fifty Only',
    );
    expect(formatDisplayDate('2025-12-31')).toBe('31-12-2025');
    expect(sanitizeWhatsAppPhone('98765 43210')).toBe('919876543210');
    expect(sanitizeWhatsAppPhone('+91 99948 37179')).toBe('919994837179');
    expect(sanitizeWhatsAppPhone('09876543210')).toBe('919876543210');
  });

  it('auto-calculates discount accurately from MRP and Net Payable amount', () => {
    // Sample item 1: MRP 14,500, 12% GST, Net Payable 14,616 -> Discount 1,450
    expect(calculateDiscountFromNetPayable(14500, 14616, 6, 6)).toBe(1450);

    // Agreed Net Payable 13,000 on MRP 14,500 with 6% CGST + 6% SGST
    const discount = calculateDiscountFromNetPayable(14500, 13000, 6, 6);
    expect(discount).toBe(2892.86);

    const { lines, totals } = calculateInvoiceTotals([
      {
        id: 'auto-1',
        description: 'MTB Bicycle',
        hsnCode: '87120010',
        qty: 1,
        unit: 'Pcs',
        rate: 14500,
        discount: 0,
        targetNetAmount: 13000,
        cgstRate: 6,
        sgstRate: 6,
      },
    ]);

    expect(lines[0].discount).toBe(2892.86);
    expect(lines[0].taxableValue).toBe(11607.14);
    expect(lines[0].cgstAmount).toBe(696.43);
    expect(lines[0].sgstAmount).toBe(696.43);
    expect(lines[0].totalAmount).toBe(13000);
    expect(totals.netPayableAmount).toBe(13000);

    // Clamps discount to 0 when Net Payable exceeds MRP + GST
    expect(calculateDiscountFromNetPayable(1000, 1500, 6, 6)).toBe(0);
  });
});
