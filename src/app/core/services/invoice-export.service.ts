import { Injectable } from '@angular/core';
import { sanitizeWhatsAppPhone } from '../../shared/utils/indian-format';

const GOOGLE_REVIEW_URL =
  'https://www.google.com/maps/place/SATHYA+CYCLE+MART/@12.1337283,78.1706028,15z/data=!4m8!3m7!1s0x3bac1794a30dc281:0xc6fd48a9b3604399!8m2!3d12.1360097!4d78.1630712!9m1!1b1!16s%2Fg%2F11vx5w0xwr?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D';

@Injectable({ providedIn: 'root' })
export class InvoiceExportService {
  buildFileName(invoiceNo: string, customerName: string, ext: 'pdf' | 'png'): string {
    const safeInv = (invoiceNo || 'Invoice').replace(/[^a-zA-Z0-9_-]+/g, '-');
    const safeName = (customerName || 'Customer')
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return safeName ? `${safeInv}_${safeName}.${ext}` : `${safeInv}.${ext}`;
  }

  buildWhatsAppThankYouMessage(customerName: string, shopName: string): string {
    const name = (customerName || '').trim() || 'Customer';
    const shop = (shopName || '').trim() || 'SATHYA CYCLE MART';
    return [
      `Hi ${name}!`,
      `Thank you for buying your new bicycle from ${shop}. Your invoice is attached below.`,
      '',
      `If you had a great experience, we'd really appreciate a quick Google review:`,
      GOOGLE_REVIEW_URL,
      '',
      `Reach out anytime for servicing, fittings, or support—happy riding!`,
      '',
      `— Team ${shop}`,
    ].join('\n');
  }

  buildWhatsAppUrl(customerPhone: string, message?: string): string {
    const cleanPhone = sanitizeWhatsAppPhone(customerPhone);
    const base = cleanPhone ? `https://wa.me/${cleanPhone}` : `https://wa.me/`;
    if (!message) return base;
    return `${base}?text=${encodeURIComponent(message)}`;
  }

  buildWhatsAppDesktopUrl(customerPhone: string): string {
    const cleanPhone = sanitizeWhatsAppPhone(customerPhone);
    return cleanPhone ? `whatsapp://send?phone=${cleanPhone}` : `whatsapp://`;
  }

  async renderElementToCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
    const { default: html2canvas } = await import('html2canvas');
    // Clone off-screen at fixed A4-like pixel width so mobile zoom/scale doesn't distort output
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-10000px';
    host.style.top = '0';
    host.style.width = '794px'; // A4 width at 96 DPI
    host.style.background = '#ffffff';
    host.style.zIndex = '-1';

    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.transform = 'none';
    clone.style.width = '794px';
    clone.style.minHeight = '1123px';
    clone.style.margin = '0';
    clone.style.boxShadow = 'none';
    host.appendChild(clone);
    document.body.appendChild(host);

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const images = Array.from(clone.querySelectorAll('img'));
      await Promise.all(
        images.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              }),
        ),
      );
      return await html2canvas(clone, {
        scale: 2.2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: 794,
        windowWidth: 794,
      });
    } finally {
      document.body.removeChild(host);
    }
  }

  async generatePdfBlob(element: HTMLElement): Promise<Blob> {
    const [{ jsPDF }, canvas] = await Promise.all([
      import('jspdf'),
      this.renderElementToCanvas(element),
    ]);

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    if (imgHeight <= pageHeight) {
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight, undefined, 'FAST');
    } else {
      // Fit cleanly onto a single A4 page for tall invoices with many rows
      const ratio = pageHeight / imgHeight;
      const fittedWidth = imgWidth * ratio;
      const offsetX = (pageWidth - fittedWidth) / 2;
      pdf.addImage(imgData, 'PNG', offsetX, 0, fittedWidth, pageHeight, undefined, 'FAST');
    }

    return pdf.output('blob');
  }

  async downloadPdf(element: HTMLElement, fileName: string): Promise<Blob> {
    const blob = await this.generatePdfBlob(element);
    this.triggerDownload(blob, fileName);
    return blob;
  }

  async downloadPng(element: HTMLElement, fileName: string): Promise<Blob> {
    const canvas = await this.renderElementToCanvas(element);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Could not generate image blob.'));
      }, 'image/png');
    });
    this.triggerDownload(blob, fileName);
    return blob;
  }

  canShareFiles(): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return false;
    }
    if (typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const dummy = new File(['ok'], 'test.pdf', { type: 'application/pdf' });
      return navigator.canShare({ files: [dummy] });
    } catch {
      return false;
    }
  }

  // Must be called synchronously inside a user click handler with an already-generated File
  // so mobile/desktop browsers never reject navigator.share() with NotAllowedError.
  sharePreparedPdfFile(file: File, title: string, text?: string): Promise<void> {
    return navigator.share({
      title,
      ...(text ? { text } : {}),
      files: [file],
    });
  }

  async sharePdfWithSystemSheet(
    element: HTMLElement,
    fileName: string,
    title: string,
    text?: string,
  ): Promise<boolean> {
    if (!this.canShareFiles()) return false;
    const blob = await this.generatePdfBlob(element);
    const file = new File([blob], fileName, { type: 'application/pdf' });
    await this.sharePreparedPdfFile(file, title, text);
    return true;
  }

  openWhatsAppChat(customerPhone: string, message?: string): string {
    const url = this.buildWhatsAppUrl(customerPhone, message);
    window.open(url, '_blank', 'noopener,noreferrer');
    return url;
  }

  printCurrentInvoice(): void {
    window.print();
  }

  triggerDownload(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
