import {
  CalculatedLineItem,
  HsnBreakupRow,
  InvoiceItem,
  InvoiceTotals,
} from '../../core/models/billing.model';
import { numberToIndianWords, round2 } from './indian-format';

export function calculateDiscountFromNetPayable(
  grossAmount: number,
  netPayable: number,
  cgstRate: number,
  sgstRate: number,
): number {
  const safeGross = Math.max(0, Number(grossAmount) || 0);
  const safeNet = Math.max(0, Number(netPayable) || 0);
  const totalGstRate = Math.max(0, Number(cgstRate) || 0) + Math.max(0, Number(sgstRate) || 0);
  const multiplier = 1 + totalGstRate / 100;
  const requiredTaxable = safeNet / multiplier;
  return round2(Math.max(0, safeGross - requiredTaxable));
}

export function calculateInvoiceTotals(items: InvoiceItem[]): {
  lines: CalculatedLineItem[];
  totals: InvoiceTotals;
} {
  const lines: CalculatedLineItem[] = items.map((item) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    const cgstRate = Math.max(0, Number(item.cgstRate) || 0);
    const sgstRate = Math.max(0, Number(item.sgstRate) || 0);

    const grossAmount = round2(qty * rate);
    const hasTargetNet =
      item.targetNetAmount !== undefined &&
      item.targetNetAmount !== null &&
      Number.isFinite(Number(item.targetNetAmount));
    const discount = hasTargetNet
      ? calculateDiscountFromNetPayable(grossAmount, Number(item.targetNetAmount), cgstRate, sgstRate)
      : Math.max(0, Number(item.discount) || 0);
    const taxableValue = round2(Math.max(0, grossAmount - discount));
    const cgstAmount = round2((taxableValue * cgstRate) / 100);
    const sgstAmount = round2((taxableValue * sgstRate) / 100);
    const totalAmount = round2(taxableValue + cgstAmount + sgstAmount);

    return {
      ...item,
      qty,
      rate,
      discount,
      cgstRate,
      sgstRate,
      grossAmount,
      taxableValue,
      cgstAmount,
      sgstAmount,
      totalAmount,
    };
  });

  const activeLines = lines.filter(
    (l) => l.description.trim().length > 0 || l.grossAmount > 0 || l.totalAmount > 0,
  );

  const totalQty = round2(activeLines.reduce((sum, l) => sum + l.qty, 0));
  const totalGross = round2(activeLines.reduce((sum, l) => sum + l.grossAmount, 0));
  const totalDiscount = round2(activeLines.reduce((sum, l) => sum + l.discount, 0));
  const totalTaxableValue = round2(activeLines.reduce((sum, l) => sum + l.taxableValue, 0));
  const totalCgst = round2(activeLines.reduce((sum, l) => sum + l.cgstAmount, 0));
  const totalSgst = round2(activeLines.reduce((sum, l) => sum + l.sgstAmount, 0));
  const exactGrandTotal = round2(totalTaxableValue + totalCgst + totalSgst);
  const netPayableAmount = Math.round(exactGrandTotal);
  const roundOff = round2(netPayableAmount - exactGrandTotal);

  const cgstRates = Array.from(new Set(activeLines.map((l) => l.cgstRate)));
  const sgstRates = Array.from(new Set(activeLines.map((l) => l.sgstRate)));
  const cgstLabelRate = cgstRates.length === 1 ? `${cgstRates[0]}%` : 'Mixed';
  const sgstLabelRate = sgstRates.length === 1 ? `${sgstRates[0]}%` : 'Mixed';

  const breakupMap = new Map<string, HsnBreakupRow>();
  for (const line of activeLines) {
    const hsn = (line.hsnCode || '').trim() || '—';
    const key = `${hsn}|${line.cgstRate}|${line.sgstRate}`;
    const existing = breakupMap.get(key);
    if (existing) {
      existing.taxableValue = round2(existing.taxableValue + line.taxableValue);
      existing.cgstAmount = round2(existing.cgstAmount + line.cgstAmount);
      existing.sgstAmount = round2(existing.sgstAmount + line.sgstAmount);
      existing.totalTax = round2(existing.cgstAmount + existing.sgstAmount);
    } else {
      breakupMap.set(key, {
        hsnCode: hsn,
        taxableValue: line.taxableValue,
        cgstRate: line.cgstRate,
        cgstAmount: line.cgstAmount,
        sgstRate: line.sgstRate,
        sgstAmount: line.sgstAmount,
        totalTax: round2(line.cgstAmount + line.sgstAmount),
      });
    }
  }

  const hsnBreakup = Array.from(breakupMap.values());
  const totalTax = round2(totalCgst + totalSgst);

  const totals: InvoiceTotals = {
    itemCount: activeLines.length,
    totalQty,
    totalGross,
    totalDiscount,
    totalTaxableValue,
    totalCgst,
    totalSgst,
    exactGrandTotal,
    roundOff,
    netPayableAmount,
    amountInWords: numberToIndianWords(netPayableAmount),
    cgstLabelRate,
    sgstLabelRate,
    hsnBreakup,
    totalTax,
  };

  return { lines, totals };
}
