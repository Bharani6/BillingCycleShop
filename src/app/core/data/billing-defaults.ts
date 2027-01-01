import { Invoice, InvoiceItem, ShopSettings } from '../models/billing.model';
import { getTodayIso } from '../../shared/utils/indian-format';

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  shopName: 'SATHYA CYCLE MART',
  address: 'No.1-D.D.D.C Building, Pennagaram Road, Near Indian Bank, Dharmapuri - 636701, Tamil Nadu',
  phones: '+91-9442852720, +91-9498034960',
  ownerWhatsApp: '+91 94980 34960',
  email: 'sathyacyclemart@gmail.com',
  taglineBar:
    'Walker | Tri-Cycle | Lady Bird | Battery Bikes | Battery Cars | Scooter | Gear Fat Bike | Kids Bicycle | Spare Parts',
  invoiceTitle: 'TAX INVOICE / CASH MEMORANDUM',
  placeOfSupply: 'Tamil Nadu (33)',
  gstin: '33AAAFS2814M1Z8',
  stateCode: '33',
  bankName: 'Indian Bank, Pennagaram Road, Dharmapuri',
  bankAccountNo: '61048431700',
  bankIfsc: 'IDIB000D012',
  upiId: 'sathyacyclemart@okaxis',
  defaultPaymentNote: 'Paid via UPI',
  defaultPaymentMode: 'Cash/UPI',
  defaultVehicleRef: 'Personal',
  defaultSellerName: '',
  defaultHsn: '87120010',
  defaultUnit: 'Pcs',
  defaultCgstRate: 6,
  defaultSgstRate: 6,
  invoicePrefix: 'SCM',
  nextInvoiceSeq: 1043,
  terms: [
    'Goods once sold cannot be returned or exchanged unless found to have a genuine manufacturing defect.',
    'Warranty on the frame and components is strictly as per the manufacturer’s  policy and excludes normal wear-and-tear parts (tyres, tubes, brake pads, and cables). The original bill is mandatory for claims.',
    'Please inspect the bicycle and accessories at the time of delivery. No claims for scratches or transit damage will be entertained after leaving the store.',
  ],
  certificationText: 'Certified that particulars given above are true and correct.',
  footerLine: 'Thank You For Riding With Us! | "It\'s Time To Ride..."',
  minDisplayRows: 7,
};

export function createBlankItem(settings: ShopSettings): InvoiceItem {
  return {
    id: generateId('item'),
    description: '',
    hsnCode: settings.defaultHsn,
    qty: 1,
    unit: settings.defaultUnit,
    rate: 0,
    discount: 0,
    cgstRate: settings.defaultCgstRate,
    sgstRate: settings.defaultSgstRate,
  };
}

export function createSampleInvoice(): Invoice {
  const now = new Date().toISOString();
  return {
    id: 'sample-scm-1042',
    invoiceNo: 'SCM/2025-26/1042',
    date: '2025-12-31',
    customerName: 'Rajesh Kumar',
    customerMobile: '+91 98765 43210',
    customerAddress: '14, Gandhi Nagar, Dharmapuri - 636701',
    customerDetailsExtra: '',
    vehicleRef: 'Personal',
    paymentMode: 'Cash/UPI',
    paymentNote: 'Paid via UPI (Txn: 432109876542)',
    items: [
      {
        id: 'sample-item-1',
        description: 'Hercules Top Gear 26T 21-Speed MTB Bicycle\n(Matte Black/Red)',
        hsnCode: '87120010',
        qty: 1,
        unit: 'Pcs',
        rate: 14500,
        discount: 1450,
        cgstRate: 6,
        sgstRate: 6,
      },
      {
        id: 'sample-item-2',
        description: "Kid's Bicycle 14T\n(Hero Cycles - Blue with Training Wheels)",
        hsnCode: '87120010',
        qty: 1,
        unit: 'Pcs',
        rate: 4200,
        discount: 210,
        cgstRate: 6,
        sgstRate: 6,
      },
      {
        id: 'sample-item-3',
        description: 'Bicycle Accessories Combo\n(Helmet, Lock, Bell & Bottle Cage)',
        hsnCode: '87149990',
        qty: 1,
        unit: 'Set',
        rate: 1200,
        discount: 0,
        cgstRate: 6,
        sgstRate: 6,
      },
      {
        id: 'sample-item-4',
        description: 'Spare Tube 26x1.95 & Pedal Set\n(Service/Fitment Free)',
        hsnCode: '87149290',
        qty: 1,
        unit: 'Pcs',
        rate: 500,
        discount: 50,
        cgstRate: 6,
        sgstRate: 6,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function createNewInvoiceDraft(settings: ShopSettings, invoiceNo: string): Invoice {
  const now = new Date().toISOString();
  return {
    id: generateId('inv'),
    invoiceNo,
    date: getTodayIso(),
    customerName: '',
    customerMobile: '',
    customerAddress: '',
    customerDetailsExtra: '',
    sellerName: settings.defaultSellerName,
    vehicleRef: settings.defaultVehicleRef,
    paymentMode: settings.defaultPaymentMode,
    paymentNote: settings.defaultPaymentNote,
    items: [createBlankItem(settings)],
    createdAt: now,
    updatedAt: now,
  };
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
