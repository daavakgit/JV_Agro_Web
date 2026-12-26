export const INVOICE_COLORS = {
  primaryGreen: '#075E54',
  darkGreen: '#064E3B',
  deepGreen: '#052E24',
  gold: '#E5BD48',
  champagneGold: '#D6B36A',
  cream: '#FFF9E8',
  white: '#FFFFFF',
  primaryText: '#17372D',
  secondaryText: '#78877F',
} as const;

export const INVOICE_RGB = {
  primaryGreen: [7, 94, 84] as [number, number, number],
  darkGreen: [6, 78, 59] as [number, number, number],
  deepGreen: [5, 46, 36] as [number, number, number],
  gold: [229, 189, 72] as [number, number, number],
  champagneGold: [214, 179, 106] as [number, number, number],
  cream: [255, 249, 232] as [number, number, number],
  creamSoft: [248, 241, 220] as [number, number, number],
  goldSoft: [250, 236, 188] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  primaryText: [23, 55, 45] as [number, number, number],
  secondaryText: [120, 135, 127] as [number, number, number],
  rowDivider: [14, 118, 106] as [number, number, number],
  danger: [185, 28, 28] as [number, number, number],
  amber: [146, 64, 14] as [number, number, number],
};

export interface CompanyContactInfo {
  businessName?: string | null;
  tagline?: string | null;
  address?: string | null;
  contactNumber?: string | null;
  email?: string | null;
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function pdfCurrencyRs(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return `${num < 0 ? '-' : ''}Rs. ${absFormatted}`;
}

export function formatInrSymbol(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return `${num < 0 ? '-' : ''}₹${absFormatted}`;
}

export function formatMethodEnglish(method?: string): string {
  if (!method) return 'Cash';
  const up = method.toUpperCase();
  if (up === 'UPI') return 'UPI';
  if (up === 'BANK_TRANSFER' || up === 'BANK') return 'Bank Transfer';
  if (up === 'CHEQUE') return 'Cheque';
  return 'Cash';
}

export function formatMethodTamil(method?: string): string {
  if (!method) return 'ரொக்கம்';
  const up = method.toUpperCase();
  if (up === 'UPI') return 'யு.பி.ஐ';
  if (up === 'BANK_TRANSFER' || up === 'BANK') return 'வங்கி பரிமாற்றம்';
  if (up === 'CHEQUE') return 'காசோலை';
  return 'ரொக்கம்';
}

export function formatStatusEnglish(status?: string): string {
  const up = (status || 'PENDING').toUpperCase();
  if (up === 'PAID') return 'Paid';
  if (up === 'PARTIAL') return 'Partially Paid';
  return 'Pending';
}

export function formatStatusTamil(status?: string): string {
  const up = (status || 'PENDING').toUpperCase();
  if (up === 'PAID') return 'செலுத்தப்பட்டது';
  if (up === 'PARTIAL') return 'பகுதி செலுத்தப்பட்டது';
  return 'நிலுவையில்';
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ` ${ONES[o]}` : ''}`;
}

function threeDigitsToWords(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h === 0) return twoDigitsToWords(rest);
  return `${ONES[h]} Hundred${rest ? ` ${twoDigitsToWords(rest)}` : ''}`;
}

/**
 * Converts a numeric INR value into Indian-system English words (Crores, Lakhs, Thousands, Rupees & Paise).
 */
export function amountInWordsINR(amount: number | string | undefined | null): string {
  const num = round2(Math.abs(Number(amount) || 0));
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  if (rupees === 0 && paise === 0) {
    return 'Rupees Zero Only';
  }

  const parts: string[] = [];
  let rem = rupees;

  const crores = Math.floor(rem / 10000000);
  if (crores > 0) {
    parts.push(`${crores >= 100 ? threeDigitsToWords(crores) : twoDigitsToWords(crores)} Crore`);
    rem %= 10000000;
  }

  const lakhs = Math.floor(rem / 100000);
  if (lakhs > 0) {
    parts.push(`${twoDigitsToWords(lakhs)} Lakh`);
    rem %= 100000;
  }

  const thousands = Math.floor(rem / 1000);
  if (thousands > 0) {
    parts.push(`${twoDigitsToWords(thousands)} Thousand`);
    rem %= 1000;
  }

  if (rem > 0) {
    parts.push(threeDigitsToWords(rem));
  }

  const prefix = Number(amount || 0) < 0 ? 'Minus ' : '';
  const rupeesPart = parts.length > 0 ? `${parts.join(' ')}` : 'Zero';
  const paisePart = paise > 0 ? ` and ${twoDigitsToWords(paise)} Paise` : '';

  return `${prefix}Rupees ${rupeesPart}${paisePart} Only`;
}

/**
 * Ensures Noto Sans Tamil + Inter fonts are registered in document.head before capturing PDF.
 */
async function ensureInvoiceFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined') return;
  const fontLinkId = 'jv-invoice-google-fonts';
  if (!document.getElementById(fontLinkId)) {
    const link = document.createElement('link');
    link.id = fontLinkId;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Tamil:wght@400;500;600;700;800&display=swap';
    document.head.appendChild(link);
    await new Promise<void>((resolve) => {
      link.addEventListener('load', () => resolve(), { once: true });
      link.addEventListener('error', () => resolve(), { once: true });
      setTimeout(resolve, 2500);
    });
  }
  if ((document as any).fonts?.ready) {
    try {
      await Promise.race([
        (document as any).fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // proceed with already loaded system/app fonts
    }
  }
}

/**
 * Directly generates and downloads an A4 portrait PDF file from styled HTML
 * using html2canvas + jsPDF — zero print dialog, zero popups, and 100% genuine
 * browser HarfBuzz shaping for Tamil Unicode text.
 */
export async function downloadHtmlAsPdf(
  bodyHtml: string,
  scopedCss: string,
  filename: string
): Promise<void> {
  await ensureInvoiceFontsLoaded();

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const wrapper = document.createElement('div');
  wrapper.setAttribute('data-jv-pdf-render', 'true');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-10000px';
  wrapper.style.top = '0';
  wrapper.style.width = '794px'; // exact A4 width at 96dpi
  wrapper.style.background = INVOICE_COLORS.cream;
  wrapper.style.zIndex = '-1';
  wrapper.style.pointerEvents = 'none';
  wrapper.innerHTML = `<style>${scopedCss}</style>${bodyHtml}`;

  document.body.appendChild(wrapper);

  try {
    // Allow browser layout & font paint to settle
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 120)))
    );

    const target = (wrapper.querySelector('.pdf-page') as HTMLElement) || wrapper;
    const canvas = await html2canvas(target, {
      scale: 2.2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: INVOICE_COLORS.cream,
      logging: false,
      windowWidth: 794,
    });

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidthMm = doc.internal.pageSize.getWidth(); // 210
    const pageHeightMm = doc.internal.pageSize.getHeight(); // 297

    const imgWidthMm = pageWidthMm;
    const imgHeightMm = (canvas.height * imgWidthMm) / canvas.width;

    const imgData = canvas.toDataURL('image/jpeg', 0.96);

    if (imgHeightMm <= pageHeightMm + 1.5) {
      // Single page — fit cleanly filling exact A4 portrait cream sheet
      doc.setFillColor(...INVOICE_RGB.cream);
      doc.rect(0, 0, pageWidthMm, pageHeightMm, 'F');
      doc.addImage(imgData, 'JPEG', 0, 0, imgWidthMm, Math.min(imgHeightMm, pageHeightMm), undefined, 'FAST');
    } else {
      // Multi-page vertical slicing preserving crisp quality
      const pxPerMm = canvas.width / pageWidthMm;
      const pageSliceHeightPx = Math.floor(pageHeightMm * pxPerMm);
      let renderedPx = 0;
      let pageIdx = 0;

      while (renderedPx < canvas.height) {
        if (pageIdx > 0) doc.addPage();
        doc.setFillColor(...INVOICE_RGB.cream);
        doc.rect(0, 0, pageWidthMm, pageHeightMm, 'F');

        const sliceH = Math.min(pageSliceHeightPx, canvas.height - renderedPx);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceH;
        const pCtx = pageCanvas.getContext('2d');
        if (pCtx) {
          pCtx.fillStyle = INVOICE_COLORS.cream;
          pCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          pCtx.drawImage(canvas, 0, renderedPx, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
          const sliceImg = pageCanvas.toDataURL('image/jpeg', 0.96);
          const sliceHeightMm = sliceH / pxPerMm;
          doc.addImage(sliceImg, 'JPEG', 0, 0, pageWidthMm, sliceHeightMm, undefined, 'FAST');
        }
        renderedPx += sliceH;
        pageIdx += 1;
      }
    }

    const safeFile = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
    doc.save(safeFile);
  } finally {
    if (wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }
}

/**
 * Opens a dedicated A4 portrait print-to-PDF preview window with proper
 * Noto Sans Tamil + Inter HarfBuzz shaping so Tamil Unicode renders accurately
 * with 100% selectable text across desktop and mobile browsers.
 */
export function openHtmlInvoicePrintWindow(html: string, title: string): void {
  const win = window.open('', '_blank', 'width=960,height=1050');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.document.title = title;
    win.focus();
    return;
  }

  // Fallback if popup blocker prevents window.open: print via hidden iframe
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const idoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!idoc) {
    document.body.removeChild(iframe);
    throw new Error('Could not open invoice PDF view. Please allow pop-ups and try again.');
  }
  idoc.open();
  idoc.write(html);
  idoc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  };

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };

  if ((idoc as any).fonts?.ready) {
    (idoc as any).fonts.ready.then(() => setTimeout(triggerPrint, 250)).catch(() => setTimeout(triggerPrint, 600));
  } else {
    setTimeout(triggerPrint, 700);
  }
}

export const JV_LEAF_SVG = `
<svg viewBox="0 0 40 40" width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="20" cy="20" r="19" fill="#064E3B" stroke="#E5BD48" stroke-width="1.6"/>
  <path d="M29 10C21.5 11.2 14.4 16.5 11.3 25.2C10.5 27.6 10.6 29.8 10.6 29.8C10.6 29.8 18.2 27.4 23.4 21.8C27.8 17 29 10 29 10Z" fill="#E5BD48"/>
  <path d="M27.6 11.6C21.6 17.2 16.8 23.2 11.4 29.2" stroke="#052E24" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M12.5 13C15.8 13.8 18.2 15.8 19.6 18.6C16.2 18.4 13.6 16.4 12.5 13Z" fill="#FFF9E8" fill-opacity="0.88"/>
</svg>
`;

