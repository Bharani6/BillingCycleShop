export type PaymentModeOption = 'Cash/UPI' | 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';

export interface ShopSettings {
  shopName: string;
  address: string;
  phones: string;
  ownerWhatsApp: string;
  email: string;
  taglineBar: string;
  invoiceTitle: string;
  placeOfSupply: string;
  gstin: string;
  stateCode: string;
  bankName: string;
  bankAccountNo: string;
  bankIfsc: string;
  upiId: string;
  defaultPaymentNote: string;
  defaultPaymentMode: PaymentModeOption;
  defaultVehicleRef: string;
  defaultSellerName: string;
  defaultHsn: string;
  defaultUnit: string;
  defaultCgstRate: number;
  defaultSgstRate: number;
  invoicePrefix: string;
  nextInvoiceSeq: number;
  terms: string[];
  certificationText: string;
  footerLine: string;
  minDisplayRows: number;
}

export interface InvoiceItem {
  id: string;
  description: string;
  hsnCode: string;
  qty: number;
  unit: string;
  rate: number;
  discount: number;
  /** When set, discount is auto-calculated so (Gross - Discount) + GST = targetNetAmount. */
  targetNetAmount?: number;
  cgstRate: number;
  sgstRate: number;
}

export interface CalculatedLineItem extends InvoiceItem {
  grossAmount: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
}

export interface HsnBreakupRow {
  hsnCode: string;
  taxableValue: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  totalTax: number;
}

export interface InvoiceTotals {
  itemCount: number;
  totalQty: number;
  totalGross: number;
  totalDiscount: number;
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  exactGrandTotal: number;
  roundOff: number;
  netPayableAmount: number;
  amountInWords: string;
  cgstLabelRate: string;
  sgstLabelRate: string;
  hsnBreakup: HsnBreakupRow[];
  totalTax: number;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  date: string; // YYYY-MM-DD
  customerName: string;
  customerMobile: string;
  customerAddress: string;
  customerDetailsExtra?: string;
  sellerName?: string;
  vehicleRef: string;
  paymentMode: PaymentModeOption;
  paymentNote: string;
  items: InvoiceItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ComputedInvoice {
  invoice: Invoice;
  lines: CalculatedLineItem[];
  totals: InvoiceTotals;
}
