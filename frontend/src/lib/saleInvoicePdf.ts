import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatNumber } from './utils';
import {
  type CompanyContactInfo,
  INVOICE_COLORS,
  INVOICE_RGB,
  JV_LEAF_SVG,
  amountInWordsINR,
  downloadHtmlAsPdf,
  escapeHtml,
  formatInrSymbol,
  formatMethodEnglish,
  formatMethodTamil,
  formatStatusEnglish,
  formatStatusTamil,
  pdfCurrencyRs,
  round2,
} from './invoiceHelpers';

interface NormalizedSaleMuttaiRow {
  muttaiNo: number;
  gradeNo: number;
  grade: 'RAASI' | 'KURUSU' | 'GENERAL';
  grossW: number;
  clothW: number;
  netW: number;
  rate: number;
  amount: number;
}

function drawJvLeafLogo(doc: jsPDF, cx: number, cy: number, r: number): void {
  // Circular dark emerald seal with gold ring
  doc.setFillColor(...INVOICE_RGB.darkGreen);
  doc.setDrawColor(...INVOICE_RGB.gold);
  doc.setLineWidth(0.7);
  doc.circle(cx, cy, r, 'FD');

  // Stylized golden leaf silhouette inside emblem
  doc.setFillColor(...INVOICE_RGB.gold);
  doc.ellipse(cx + r * 0.08, cy - r * 0.04, r * 0.42, r * 0.24, 'F');

  // Leaf vein
  doc.setDrawColor(...INVOICE_RGB.deepGreen);
  doc.setLineWidth(0.45);
  doc.line(cx - r * 0.36, cy + r * 0.28, cx + r * 0.34, cy - r * 0.28);

  // Small cream accent sprout dot
  doc.setFillColor(...INVOICE_RGB.cream);
  doc.circle(cx - r * 0.26, cy - r * 0.22, r * 0.14, 'F');
}

function normalizeSaleMuttaiItems(invoice: any): {
  rows: NormalizedSaleMuttaiRow[];
  hasGrades: boolean;
  raasiRows: NormalizedSaleMuttaiRow[];
  kurusuRows: NormalizedSaleMuttaiRow[];
  totalGrossWeight: number;
  totalClothDeduction: number;
  totalNetWeight: number;
  muttaiCount: number;
  clothPerMuttai: number;
} {
  const rawItems: any[] = Array.isArray(invoice.muttaiItems) ? invoice.muttaiItems : [];
  const hasGrades = rawItems.some((m) => {
    const t = String(m.muttaiType || '').toUpperCase();
    return t === 'RAASI' || t === 'KURUSU';
  });

  const savedClothTotal = Number(invoice.totalClothDeduction) || 0;
  const savedClothPer = Number(invoice.clothWeightPerMuttai) || 0;

  let raasiSeq = 0;
  let kurusuSeq = 0;
  let genSeq = 0;

  const rows: NormalizedSaleMuttaiRow[] = rawItems.map((m: any) => {
    const rawType = String(m.muttaiType || '').toUpperCase();
    const grade: 'RAASI' | 'KURUSU' | 'GENERAL' =
      rawType === 'RAASI' ? 'RAASI' : rawType === 'KURUSU' ? 'KURUSU' : 'GENERAL';
    const gradeNo =
      grade === 'RAASI' ? ++raasiSeq : grade === 'KURUSU' ? ++kurusuSeq : ++genSeq;

    const netW = Number(m.netWeightKg) > 0 ? Number(m.netWeightKg) : Number(m.weightKg) || 0;
    const clothW =
      m.clothWeightKg !== undefined && m.clothWeightKg !== null
        ? Number(m.clothWeightKg)
        : savedClothPer;
    const grossW =
      Number(m.grossWeightKg) > 0 ? Number(m.grossWeightKg) : round2(netW + clothW);
    const rate = Number(m.ratePerKg ?? invoice.ratePerUnit) || 0;
    const amount =
      m.amount !== undefined && m.amount !== null && Number(m.amount) > 0
        ? Number(m.amount)
        : round2(netW * rate);

    return {
      muttaiNo: Number(m.muttaiNo) || gradeNo,
      gradeNo,
      grade,
      grossW: round2(grossW),
      clothW: round2(clothW),
      netW: round2(netW),
      rate: round2(rate),
      amount: round2(amount),
    };
  });

  const raasiRows = rows.filter((r) => r.grade === 'RAASI');
  const kurusuRows = rows.filter((r) => r.grade === 'KURUSU');

  const muttaiCount = Number(invoice.muttaiCount) || rows.length || 0;
  const totalClothDeduction = round2(
    savedClothTotal > 0 ? savedClothTotal : rows.reduce((s, r) => s + r.clothW, 0)
  );
  const totalNetWeight = round2(Number(invoice.quantitySold) || rows.reduce((s, r) => s + r.netW, 0));
  const totalGrossWeight = round2(
    Number(invoice.grossWeightKg) > 0
      ? Number(invoice.grossWeightKg)
      : totalNetWeight + totalClothDeduction
  );

  return {
    rows,
    hasGrades,
    raasiRows,
    kurusuRows,
    totalGrossWeight,
    totalClothDeduction,
    totalNetWeight,
    muttaiCount,
    clothPerMuttai: savedClothPer > 0 ? savedClothPer : muttaiCount > 0 ? round2(totalClothDeduction / muttaiCount) : 2,
  };
}

/**
 * Generates and downloads the redesigned J&V Agro Industries Commercial Muttai Sales Invoice PDF
 * strictly following the corporate cream + emerald teal-green + champagne gold reference template.
 */
export function downloadSaleInvoicePdf(
  invoice: any,
  company?: CompanyContactInfo | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const footerHeight = 20;

  const paintCreamBackground = () => {
    doc.setFillColor(...INVOICE_RGB.cream);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
  };

  paintCreamBackground();

  const companyName = company?.businessName?.trim() || 'J&V AGRO INDUSTRIES';
  const companyTagline = company?.tagline?.trim() || 'Agricultural Trading & Processing';
  const normalized = normalizeSaleMuttaiItems(invoice);
  const grandTotal = round2(Number(invoice.totalSaleAmount) || 0);
  const amountPaid = round2(Number(invoice.amountPaid) || 0);
  const balanceDue = Math.max(0, round2(Number(invoice.balanceDue) || grandTotal - amountPaid));
  const unit = String(invoice.quantityUnit || 'KG');

  // --- TOP HEADER (Cream Left + Prominent Gold Vertical Banner Right) ---
  const goldPanelW = 68;
  const goldPanelH = 44;
  doc.setFillColor(...INVOICE_RGB.gold);
  doc.rect(pageWidth - goldPanelW, 0, goldPanelW, goldPanelH, 'F');
  // Subtle champagne bottom edge on gold panel
  doc.setFillColor(...INVOICE_RGB.champagneGold);
  doc.rect(pageWidth - goldPanelW, goldPanelH, goldPanelW, 1.2, 'F');

  // Top-left J&V Logo + Company Branding
  drawJvLeafLogo(doc, margin + 6.5, 16, 6.5);

  doc.setTextColor(...INVOICE_RGB.darkGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(companyName.toUpperCase(), margin + 16, 15);

  doc.setTextColor(...INVOICE_RGB.secondaryText);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(companyTagline, margin + 16, 20.5);

  // Huge bold INVOICE heading
  doc.setTextColor(...INVOICE_RGB.darkGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(32);
  doc.text('INVOICE', margin, 37.5);

  // Invoice # & Date inside the Gold Banner Panel
  doc.setTextColor(...INVOICE_RGB.deepGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('INVOICE NO.', pageWidth - goldPanelW + 7, 12.5);

  doc.setFontSize(16.5);
  doc.text(String(invoice.invoiceNumber || '-'), pageWidth - goldPanelW + 7, 20.5);

  doc.setDrawColor(5, 46, 36);
  doc.setLineWidth(0.25);
  doc.line(pageWidth - goldPanelW + 7, 24.5, pageWidth - 10, 24.5);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('DATE:', pageWidth - goldPanelW + 7, 30.8);
  doc.setFont('helvetica', 'normal');
  doc.text(formatDate(invoice.saleDate), pageWidth - goldPanelW + 20, 30.8);

  if (invoice.batchNumber && invoice.batchNumber !== '-') {
    doc.setFont('helvetica', 'bold');
    doc.text('BATCH:', pageWidth - goldPanelW + 7, 37.5);
    doc.setFont('helvetica', 'normal');
    doc.text(String(invoice.batchNumber), pageWidth - goldPanelW + 22, 37.5);
  }

  let y = 50;

  // --- STRUCTURED 2-COLUMN BUYER & PAYMENT INFORMATION ---
  doc.setDrawColor(...INVOICE_RGB.champagneGold);
  doc.setLineWidth(0.4);
  doc.line(margin, y - 3, pageWidth - margin, y - 3);

  // Left Column: Buyer Details
  doc.setTextColor(...INVOICE_RGB.primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('TO / BUYER DETAILS', margin, y + 2.5);

  doc.setTextColor(...INVOICE_RGB.deepGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text(String(invoice.customerName || '-'), margin, y + 10.5);

  if (invoice.customerPhone) {
    doc.setTextColor(...INVOICE_RGB.secondaryText);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(`Phone: ${invoice.customerPhone}`, margin, y + 16.5);
  }

  // Right Column: Sale & Payment Info
  const col2X = margin + contentWidth * 0.54;
  doc.setTextColor(...INVOICE_RGB.primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('SALE & PAYMENT DETAILS', col2X, y + 2.5);

  doc.setTextColor(...INVOICE_RGB.primaryText);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Invoice No.: ${invoice.invoiceNumber || '-'}`, col2X, y + 9);
  doc.text(`Sale Date: ${formatDate(invoice.saleDate)}`, col2X, y + 14.5);
  doc.text(`Payment Method: ${formatMethodEnglish(invoice.paymentMethod)}`, col2X, y + 20);
  if (invoice.batchNumber && invoice.batchNumber !== '-') {
    doc.setTextColor(...INVOICE_RGB.primaryGreen);
    doc.setFont('helvetica', 'bold');
    doc.text(`Batch: ${invoice.batchNumber}`, col2X, y + 25.5);
  }

  y += invoice.batchNumber && invoice.batchNumber !== '-' ? 30.5 : 25;

  // --- DEDICATED WEIGHT SUMMARY STRIP ---
  const wGap = 3.5;
  const wBoxW = (contentWidth - wGap * 3) / 4;
  const wBoxH = 16;
  const weightCards = [
    {
      label: 'TOTAL MUTTAI',
      val: `${normalized.muttaiCount} muttai`,
      dark: false,
    },
    {
      label: 'GROSS WEIGHT',
      val: `${formatNumber(normalized.totalGrossWeight)} ${unit}`,
      dark: false,
    },
    {
      label: `CLOTH DED. (${formatNumber(normalized.clothPerMuttai)}/M)`,
      val: `-${formatNumber(normalized.totalClothDeduction)} ${unit}`,
      dark: false,
      amber: true,
    },
    {
      label: 'NET TOBACCO WEIGHT',
      val: `${formatNumber(normalized.totalNetWeight)} ${unit}`,
      dark: true,
    },
  ];

  weightCards.forEach((wc, idx) => {
    const bx = margin + idx * (wBoxW + wGap);
    if (wc.dark) {
      doc.setFillColor(...INVOICE_RGB.darkGreen);
      doc.setDrawColor(...INVOICE_RGB.darkGreen);
    } else {
      doc.setFillColor(...INVOICE_RGB.white);
      doc.setDrawColor(...INVOICE_RGB.champagneGold);
    }
    doc.setLineWidth(0.35);
    doc.roundedRect(bx, y, wBoxW, wBoxH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(
      ...(wc.dark ? INVOICE_RGB.gold : INVOICE_RGB.secondaryText)
    );
    doc.text(wc.label, bx + 3, y + 5.8, { maxWidth: wBoxW - 6 });

    doc.setFontSize(12.5);
    doc.setTextColor(
      ...(wc.dark
        ? INVOICE_RGB.white
        : wc.amber
        ? INVOICE_RGB.amber
        : INVOICE_RGB.deepGreen)
    );
    doc.text(wc.val, bx + 3, y + 13, { maxWidth: wBoxW - 6 });
  });

  y += wBoxH + 6;

  // --- FULL-WIDTH DARK TEAL-GREEN MUTTAI TABLE (Reference Template Style!) ---
  const tableBody: any[] = [];

  const pushGradeGroup = (label: string, items: NormalizedSaleMuttaiRow[]) => {
    if (items.length === 0) return;
    const grpGross = round2(items.reduce((s, r) => s + r.grossW, 0));
    const grpCloth = round2(items.reduce((s, r) => s + r.clothW, 0));
    const grpNet = round2(items.reduce((s, r) => s + r.netW, 0));
    const grpAmt = round2(items.reduce((s, r) => s + r.amount, 0));
    const distinctRates = Array.from(new Set(items.map((r) => r.rate)));
    const rateNote = distinctRates.length === 1 ? ` @ ${pdfCurrencyRs(distinctRates[0])}/Kg` : '';

    tableBody.push([
      {
        content: `${label} (${items.length} muttai${rateNote})`,
        colSpan: 6,
        styles: {
          fillColor: INVOICE_RGB.darkGreen,
          textColor: INVOICE_RGB.gold,
          fontStyle: 'bold',
          fontSize: 8.5,
          halign: 'left',
        },
      },
    ]);

    items.forEach((r) => {
      tableBody.push([
        `${label.startsWith('RAASI') ? 'Raasi' : 'Kurusu'} #${r.gradeNo}`,
        `${formatNumber(r.grossW)} ${unit}`,
        r.clothW > 0 ? `-${formatNumber(r.clothW)} ${unit}` : `0 ${unit}`,
        `${formatNumber(r.netW)} ${unit}`,
        pdfCurrencyRs(r.rate),
        pdfCurrencyRs(r.amount),
      ]);
    });

    tableBody.push([
      {
        content: `${label.startsWith('RAASI') ? 'Raasi' : 'Kurusu'} Subtotal`,
        styles: {
          fillColor: INVOICE_RGB.deepGreen,
          textColor: INVOICE_RGB.gold,
          fontStyle: 'bold',
          halign: 'left',
        },
      },
      {
        content: `${formatNumber(grpGross)} ${unit}`,
        styles: { fillColor: INVOICE_RGB.deepGreen, textColor: INVOICE_RGB.gold, fontStyle: 'bold' },
      },
      {
        content: `-${formatNumber(grpCloth)} ${unit}`,
        styles: { fillColor: INVOICE_RGB.deepGreen, textColor: INVOICE_RGB.gold, fontStyle: 'bold' },
      },
      {
        content: `${formatNumber(grpNet)} ${unit}`,
        styles: { fillColor: INVOICE_RGB.deepGreen, textColor: INVOICE_RGB.gold, fontStyle: 'bold' },
      },
      {
        content: distinctRates.length === 1 ? pdfCurrencyRs(distinctRates[0]) : '-',
        styles: { fillColor: INVOICE_RGB.deepGreen, textColor: INVOICE_RGB.gold, fontStyle: 'bold' },
      },
      {
        content: pdfCurrencyRs(grpAmt),
        styles: { fillColor: INVOICE_RGB.deepGreen, textColor: INVOICE_RGB.gold, fontStyle: 'bold' },
      },
    ]);
  };

  if (normalized.hasGrades) {
    pushGradeGroup('RAASI MUTTAI', normalized.raasiRows);
    pushGradeGroup('KURUSU MUTTAI', normalized.kurusuRows);
  } else if (normalized.rows.length > 0) {
    normalized.rows.forEach((r) => {
      tableBody.push([
        `Muttai #${r.muttaiNo}`,
        `${formatNumber(r.grossW)} ${unit}`,
        r.clothW > 0 ? `-${formatNumber(r.clothW)} ${unit}` : `0 ${unit}`,
        `${formatNumber(r.netW)} ${unit}`,
        pdfCurrencyRs(r.rate),
        pdfCurrencyRs(r.amount),
      ]);
    });
  } else {
    tableBody.push([
      `Processed Tobacco Leaf${invoice.batchNumber && invoice.batchNumber !== '-' ? ` (${invoice.batchNumber})` : ''}`,
      `${formatNumber(normalized.totalGrossWeight)} ${unit}`,
      normalized.totalClothDeduction > 0 ? `-${formatNumber(normalized.totalClothDeduction)} ${unit}` : `0 ${unit}`,
      `${formatNumber(normalized.totalNetWeight)} ${unit}`,
      pdfCurrencyRs(invoice.ratePerUnit),
      pdfCurrencyRs(grandTotal),
    ]);
  }

  // Full-bleed dark-teal backdrop strip behind table matching template
  const tableStartY = y;
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: 10, right: 10, bottom: footerHeight + 10 },
    head: [['MUTTAI NO.', 'GROSS (KG)', 'CLOTH (KG)', 'NET (KG)', 'RATE / KG', 'AMOUNT (RS.)']],
    body: tableBody,
    theme: 'plain',
    showHead: 'everyPage',
    willDrawPage: (data) => {
      if (data.pageNumber > 1) {
        paintCreamBackground();
      }
    },
    styles: {
      font: 'helvetica',
      fontSize: 10.5,
      cellPadding: { top: 4.2, right: 4.8, bottom: 4.2, left: 4.8 },
      textColor: INVOICE_RGB.white,
      fillColor: INVOICE_RGB.primaryGreen,
      lineColor: INVOICE_RGB.rowDivider,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: INVOICE_RGB.primaryGreen,
      textColor: INVOICE_RGB.white,
      fontStyle: 'bold',
      fontSize: 9.2,
      halign: 'right',
    },
    alternateRowStyles: {
      fillColor: [6, 86, 76],
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'right' },
      2: { halign: 'right', textColor: [253, 230, 138] },
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    didDrawCell: (data) => {
      if (data.section === 'head' && data.column.index === 0) {
        doc.setDrawColor(...INVOICE_RGB.gold);
        doc.setLineWidth(0.7);
        doc.line(
          data.cell.x,
          data.cell.y + data.cell.height,
          pageWidth - 10,
          data.cell.y + data.cell.height
        );
      }
    },
  });

  y = (doc as any).lastAutoTable.finalY + 9;

  // --- LOWER SECTION: Payment Summary (Left) + Champagne Gold Total Panel (Right) ---
  const raasiAmt = round2(normalized.raasiRows.reduce((s, r) => s + r.amount, 0));
  const kurusuAmt = round2(normalized.kurusuRows.reduce((s, r) => s + r.amount, 0));
  const raasiNet = round2(normalized.raasiRows.reduce((s, r) => s + r.netW, 0));
  const kurusuNet = round2(normalized.kurusuRows.reduce((s, r) => s + r.netW, 0));
  const raasiRates = Array.from(new Set(normalized.raasiRows.map((r) => r.rate)));
  const kurusuRates = Array.from(new Set(normalized.kurusuRows.map((r) => r.rate)));

  const goldSummaryLines: Array<{ label: string; value: string }> = [];
  if (normalized.hasGrades && normalized.raasiRows.length > 0) {
    goldSummaryLines.push({
      label: `Raasi (${formatNumber(raasiNet)} Kg${raasiRates.length === 1 ? ` @ ${pdfCurrencyRs(raasiRates[0])}` : ''})`,
      value: pdfCurrencyRs(raasiAmt),
    });
  }
  if (normalized.hasGrades && normalized.kurusuRows.length > 0) {
    goldSummaryLines.push({
      label: `Kurusu (${formatNumber(kurusuNet)} Kg${kurusuRates.length === 1 ? ` @ ${pdfCurrencyRs(kurusuRates[0])}` : ''})`,
      value: pdfCurrencyRs(kurusuAmt),
    });
  }
  goldSummaryLines.push({
    label: 'Subtotal',
    value: pdfCurrencyRs(grandTotal),
  });

  const goldBoxW = 86;
  const goldBoxX = pageWidth - margin - goldBoxW;
  const wordsText = amountInWordsINR(grandTotal);
  const wordsLines = doc.splitTextToSize(wordsText, goldBoxW - 10);
  const goldBoxH = goldSummaryLines.length * 7 + 19 + wordsLines.length * 4;

  // Check if lower section + thank you + footer fits on current page
  if (y + Math.max(goldBoxH, 42) + 32 > pageHeight - footerHeight) {
    doc.addPage();
    paintCreamBackground();
    y = 20;
  }

  // Left Payment Tracking Card
  const leftW = contentWidth - goldBoxW - 8;
  doc.setFillColor(...INVOICE_RGB.white);
  doc.setDrawColor(...INVOICE_RGB.champagneGold);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, leftW, 34, 2, 2, 'FD');

  doc.setTextColor(...INVOICE_RGB.primaryGreen);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.text('PAYMENT STATUS SUMMARY', margin + 5, y + 7);

  doc.setFontSize(10.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...INVOICE_RGB.secondaryText);
  doc.text(`Amount Received (${formatMethodEnglish(invoice.paymentMethod)})`, margin + 5, y + 14.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...INVOICE_RGB.primaryGreen);
  doc.text(pdfCurrencyRs(amountPaid), margin + leftW - 5, y + 14.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...INVOICE_RGB.secondaryText);
  doc.text('Balance Receivable', margin + 5, y + 22);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...(balanceDue > 0 ? INVOICE_RGB.danger : INVOICE_RGB.primaryGreen));
  doc.text(pdfCurrencyRs(balanceDue), margin + leftW - 5, y + 22, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...INVOICE_RGB.secondaryText);
  doc.text('Status', margin + 5, y + 29.5);
  doc.setFont('helvetica', 'bold');
  const stUp = String(invoice.paymentStatus || 'PENDING').toUpperCase();
  doc.setTextColor(
    ...(stUp === 'PAID'
      ? INVOICE_RGB.primaryGreen
      : stUp === 'PARTIAL'
      ? INVOICE_RGB.amber
      : INVOICE_RGB.danger)
  );
  doc.text(formatStatusEnglish(invoice.paymentStatus), margin + leftW - 5, y + 29.5, {
    align: 'right',
  });

  // Right Champagne Gold Summary Panel (matching reference!)
  doc.setFillColor(...INVOICE_RGB.gold);
  doc.setDrawColor(...INVOICE_RGB.champagneGold);
  doc.setLineWidth(0.5);
  doc.rect(goldBoxX, y, goldBoxW, goldBoxH, 'FD');

  let gy = y + 7;
  goldSummaryLines.forEach((line) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.6);
    doc.setTextColor(...INVOICE_RGB.deepGreen);
    doc.text(line.label, goldBoxX + 5, gy);
    doc.setFont('helvetica', 'bold');
    doc.text(line.value, goldBoxX + goldBoxW - 5, gy, { align: 'right' });
    gy += 7.5;
  });

  // Bold divider + Grand Total
  doc.setDrawColor(...INVOICE_RGB.deepGreen);
  doc.setLineWidth(0.6);
  doc.line(goldBoxX + 5, gy - 2, goldBoxX + goldBoxW - 5, gy - 2);
  gy += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...INVOICE_RGB.deepGreen);
  doc.text('GRAND TOTAL', goldBoxX + 5, gy);

  doc.setFontSize(17);
  doc.setTextColor(...INVOICE_RGB.darkGreen);
  doc.text(pdfCurrencyRs(grandTotal), goldBoxX + goldBoxW - 5, gy, { align: 'right' });
  gy += 5.5;

  // Amount in words
  doc.setDrawColor(5, 46, 36);
  doc.setLineWidth(0.2);
  doc.line(goldBoxX + 5, gy, goldBoxX + goldBoxW - 5, gy);
  gy += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...INVOICE_RGB.deepGreen);
  doc.text(wordsLines, goldBoxX + 5, gy);

  y += Math.max(goldBoxH, 34) + 12;

  // Notes (if present)
  if (invoice.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...INVOICE_RGB.darkGreen);
    doc.text('Notes:', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...INVOICE_RGB.secondaryText);
    const wrappedNotes = doc.splitTextToSize(String(invoice.notes), contentWidth - 16);
    doc.text(wrappedNotes, margin + 13, y);
    y += wrappedNotes.length * 4 + 6;
  }

  // --- THANK YOU & AUTHORIZED SIGNATURE ---
  const sigY = Math.max(y + 4, pageHeight - footerHeight - 20);
  if (sigY > pageHeight - footerHeight - 10) {
    doc.addPage();
    paintCreamBackground();
  }
  const drawSigY = Math.min(sigY, pageHeight - footerHeight - 14);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...INVOICE_RGB.darkGreen);
  doc.text('THANK YOU', margin, drawSigY + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...INVOICE_RGB.secondaryText);
  doc.text('Thank you for your business with J&V Agro Industries.', margin, drawSigY + 7);

  // Authorized Signature line
  const sigLineStart = pageWidth - margin - 56;
  doc.setDrawColor(...INVOICE_RGB.primaryGreen);
  doc.setLineWidth(0.45);
  doc.line(sigLineStart, drawSigY + 2, pageWidth - margin, drawSigY + 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...INVOICE_RGB.deepGreen);
  doc.text('Authorized Signature', sigLineStart + 28, drawSigY + 6.5, { align: 'center' });

  // --- PREMIUM DARK-GREEN FOOTER ON EVERY PAGE ---
  const contactLines = [company?.address, company?.contactNumber, company?.email]
    .map((v) => (v ? String(v).trim() : ''))
    .filter(Boolean);

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const fy = pageHeight - footerHeight;

    doc.setFillColor(...INVOICE_RGB.primaryGreen);
    doc.rect(0, fy, pageWidth, footerHeight, 'F');
    doc.setFillColor(...INVOICE_RGB.gold);
    doc.rect(0, fy, pageWidth, 1.3, 'F');

    drawJvLeafLogo(doc, margin + 5, fy + 10.5, 4.8);

    doc.setTextColor(...INVOICE_RGB.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(companyName.toUpperCase(), margin + 12.5, fy + 9.5);

    doc.setTextColor(...INVOICE_RGB.gold);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text(companyTagline, margin + 12.5, fy + 14);

    // Optional real company contact info (never invented)
    if (contactLines.length > 0) {
      doc.setTextColor(226, 241, 236);
      doc.setFontSize(7.2);
      const contactLine = contactLines.slice(0, 2).join('  |  ');
      doc.text(contactLine, pageWidth / 2 + 12, fy + 9.5, { align: 'center', maxWidth: 80 });
    }

    doc.setTextColor(...INVOICE_RGB.gold);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, fy + 14, { align: 'right' });
  }

  const safeInvNum = String(invoice.invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`JV_Agro_Invoice_${safeInvNum}.pdf`);
}

/**
 * Direct one-click bilingual English + Tamil Unicode A4 Sales Invoice PDF download
 * (zero print dialog, zero popup tabs, crisp HarfBuzz Tamil shaping via html2canvas + jsPDF).
 */
export async function downloadBilingualSaleInvoicePdf(
  invoice: any,
  company?: CompanyContactInfo | null
): Promise<void> {
  const normalized = normalizeSaleMuttaiItems(invoice);
  const companyName = company?.businessName?.trim() || 'J&V AGRO INDUSTRIES';
  const companyTagline = company?.tagline?.trim() || 'Agricultural Trading & Processing';
  const unit = String(invoice.quantityUnit || 'KG');
  const grandTotal = round2(Number(invoice.totalSaleAmount) || 0);
  const amountPaid = round2(Number(invoice.amountPaid) || 0);
  const balanceDue = Math.max(0, round2(Number(invoice.balanceDue) || grandTotal - amountPaid));
  const contactLines = [company?.address, company?.contactNumber, company?.email]
    .map((v) => (v ? String(v).trim() : ''))
    .filter(Boolean);

  const renderRows = () => {
    const rowHtml = (r: NormalizedSaleMuttaiRow, prefix: string) => `
      <tr>
        <td><strong>${prefix} #${r.gradeNo}</strong></td>
        <td class="s-num">${formatNumber(r.grossW)} ${escapeHtml(unit)}</td>
        <td class="s-num s-cloth">−${formatNumber(r.clothW)} ${escapeHtml(unit)}</td>
        <td class="s-num"><strong>${formatNumber(r.netW)} ${escapeHtml(unit)}</strong></td>
        <td class="s-num">${formatInrSymbol(r.rate)}</td>
        <td class="s-num"><strong>${formatInrSymbol(r.amount)}</strong></td>
      </tr>`;
    if (normalized.hasGrades) {
      let out = '';
      if (normalized.raasiRows.length > 0) {
        out += `<tr class="s-grp"><td colspan="6"><strong>RAASI MUTTAI / ராசி மூட்டைகள் (${normalized.raasiRows.length})</strong></td></tr>`;
        out += normalized.raasiRows.map((r) => rowHtml(r, 'Raasi')).join('');
      }
      if (normalized.kurusuRows.length > 0) {
        out += `<tr class="s-grp"><td colspan="6"><strong>KURUSU MUTTAI / குருசு மூட்டைகள் (${normalized.kurusuRows.length})</strong></td></tr>`;
        out += normalized.kurusuRows.map((r) => rowHtml(r, 'Kurusu')).join('');
      }
      return out;
    }
    return normalized.rows.map((r) => rowHtml(r, 'Muttai')).join('');
  };

  const scopedCss = `
    .pdf-page, .pdf-page * { box-sizing: border-box; margin: 0; padding: 0; }
    .pdf-page { width: 794px; min-height: 1122px; background: ${INVOICE_COLORS.cream}; color: ${INVOICE_COLORS.primaryText}; font-family: 'Inter', 'Noto Sans Tamil', sans-serif; display: flex; flex-direction: column; line-height: 1.4; }
    .s-hdr { display: flex; justify-content: space-between; align-items: stretch; padding-left: 36px; gap: 18px; }
    .s-hdr-l { padding: 28px 0 18px 0; flex: 1; }
    .s-gold-box { width: 268px; background: ${INVOICE_COLORS.gold}; padding: 30px 26px 22px 24px; color: ${INVOICE_COLORS.deepGreen}; display: flex; flex-direction: column; justify-content: center; flex-shrink: 0; border-bottom-left-radius: 6px; }
    .s-info { margin: 4px 36px 18px 36px; padding: 16px 0; display: grid; grid-template-columns: 1fr 1.15fr; gap: 20px; border-top: 2px solid ${INVOICE_COLORS.champagneGold}; border-bottom: 2px solid ${INVOICE_COLORS.champagneGold}; }
    .s-tbl-wrap { background: ${INVOICE_COLORS.primaryGreen}; padding: 6px 26px 10px 26px; }
    table.s-tbl { width: 100%; border-collapse: collapse; color: #fff; font-size: 13.5px; }
    table.s-tbl th { padding: 12px 8px; border-bottom: 2px solid ${INVOICE_COLORS.gold}; text-align: left; font-size: 11px; text-transform: uppercase; font-weight: 800; }
    table.s-tbl td { padding: 10px 8px; border-bottom: 1px solid rgba(255,255,255,0.14); font-size: 13.5px; }
    .s-num { text-align: right !important; }
    .s-cloth { color: #fde68a !important; font-weight: 700; }
    tr.s-grp td { background: ${INVOICE_COLORS.darkGreen}; color: ${INVOICE_COLORS.gold}; font-size: 13px; padding: 10px 8px; }
    .s-lower { padding: 22px 36px 16px 36px; display: grid; grid-template-columns: 1fr 315px; gap: 20px; flex: 1; align-items: start; }
    .s-pay { background: #fff; border: 1.5px solid ${INVOICE_COLORS.champagneGold}; border-radius: 10px; padding: 14px 16px; font-size: 13.5px; }
    .s-pay-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #f0e8d2; gap: 10px; }
    .s-pay-row:last-child { border-bottom: 0; }
    .s-gold-sum { background: ${INVOICE_COLORS.gold}; border: 2px solid ${INVOICE_COLORS.champagneGold}; border-radius: 6px; padding: 16px 18px; color: ${INVOICE_COLORS.deepGreen}; }
    .s-thanks { padding: 8px 36px 20px 36px; display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; }
    .s-footer { margin-top: auto; background: ${INVOICE_COLORS.primaryGreen}; border-top: 4px solid ${INVOICE_COLORS.gold}; color: #fff; padding: 16px 36px; display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; }
  `;

  const bodyHtml = `
    <div class="pdf-page">
      <div class="s-hdr">
        <div class="s-hdr-l">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
            ${JV_LEAF_SVG}
            <div>
              <div style="font-size:18px;font-weight:800;color:${INVOICE_COLORS.darkGreen};">${escapeHtml(companyName)}</div>
              <div style="font-size:12px;color:${INVOICE_COLORS.secondaryText};font-weight:600;">${escapeHtml(companyTagline)}</div>
            </div>
          </div>
          <div style="font-size:34px;font-weight:800;color:${INVOICE_COLORS.darkGreen};line-height:1.05;">INVOICE</div>
          <div style="font-size:16px;font-weight:700;color:${INVOICE_COLORS.primaryGreen};margin-top:4px;">விற்பனை விலைப்பட்டியல்</div>
        </div>
        <div class="s-gold-box">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;">INVOICE NO. / ரசீது எண்</div>
          <div style="font-size:22px;font-weight:800;margin-top:4px;">${escapeHtml(invoice.invoiceNumber || '-')}</div>
          <div style="font-size:13.5px;margin-top:12px;padding-top:10px;border-top:1.5px solid rgba(5,46,36,0.24);">
            <div>Date / தேதி: <strong>${escapeHtml(formatDate(invoice.saleDate))}</strong></div>
            ${invoice.batchNumber && invoice.batchNumber !== '-' ? `<div>Batch: <strong>${escapeHtml(invoice.batchNumber)}</strong></div>` : ''}
          </div>
        </div>
      </div>
      <div class="s-info">
        <div>
          <div style="font-size:11.5px;font-weight:800;color:${INVOICE_COLORS.primaryGreen};margin-bottom:5px;">BUYER / வாங்குபவர்</div>
          <div style="font-size:22px;font-weight:800;color:${INVOICE_COLORS.deepGreen};">${escapeHtml(invoice.customerName || '-')}</div>
          ${invoice.customerPhone ? `<div style="font-size:14px;color:${INVOICE_COLORS.secondaryText};margin-top:3px;">${escapeHtml(invoice.customerPhone)}</div>` : ''}
        </div>
        <div>
          <div style="font-size:11.5px;font-weight:800;color:${INVOICE_COLORS.primaryGreen};margin-bottom:5px;">WEIGHT SUMMARY / எடை சுருக்கம்</div>
          <div style="font-size:14px;margin-top:3px;">Gross / மொத்தம்: <strong>${formatNumber(normalized.totalGrossWeight)} ${escapeHtml(unit)}</strong> (${normalized.muttaiCount} muttai)</div>
          <div style="font-size:14px;margin-top:3px;">Cloth / துணி கழிவு: <strong style="color:#92400e;">−${formatNumber(normalized.totalClothDeduction)} ${escapeHtml(unit)}</strong></div>
          <div style="font-size:15px;margin-top:3px;color:${INVOICE_COLORS.darkGreen};">Net / நிகர எடை: <strong>${formatNumber(normalized.totalNetWeight)} ${escapeHtml(unit)}</strong></div>
        </div>
      </div>
      <div class="s-tbl-wrap">
        <table class="s-tbl">
          <thead>
            <tr>
              <th>Muttai No.<br/><span style="font-size:10.5px;text-transform:none;font-weight:600;">மூட்டை எண்</span></th>
              <th class="s-num">Gross Wt<br/><span style="font-size:10.5px;text-transform:none;font-weight:600;">மொத்தம்</span></th>
              <th class="s-num">Cloth Ded.<br/><span style="font-size:10.5px;text-transform:none;font-weight:600;">கழிவு</span></th>
              <th class="s-num">Net Wt<br/><span style="font-size:10.5px;text-transform:none;font-weight:600;">நிகரம்</span></th>
              <th class="s-num">Rate<br/><span style="font-size:10.5px;text-transform:none;font-weight:600;">விலை</span></th>
              <th class="s-num">Amount<br/><span style="font-size:10.5px;text-transform:none;font-weight:600;">தொகை</span></th>
            </tr>
          </thead>
          <tbody>${renderRows()}</tbody>
        </table>
      </div>
      <div class="s-lower">
        <div class="s-pay">
          <div class="s-pay-row">
            <span><strong>Paid / செலுத்தியது</strong><br/><span style="font-size:12px;color:${INVOICE_COLORS.secondaryText};">${escapeHtml(formatMethodEnglish(invoice.paymentMethod))} / ${escapeHtml(formatMethodTamil(invoice.paymentMethod))}</span></span>
            <strong style="color:${INVOICE_COLORS.primaryGreen};font-size:16px;">${formatInrSymbol(amountPaid)}</strong>
          </div>
          <div class="s-pay-row">
            <span><strong>Balance / மீதித் தொகை</strong></span>
            <strong style="color:#b91c1c;font-size:16px;">${formatInrSymbol(balanceDue)}</strong>
          </div>
          <div class="s-pay-row">
            <span><strong>Status / நிலை</strong></span>
            <strong style="font-size:13px;">${escapeHtml(formatStatusEnglish(invoice.paymentStatus))} / ${escapeHtml(formatStatusTamil(invoice.paymentStatus))}</strong>
          </div>
        </div>
        <div class="s-gold-sum">
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px;border-bottom:2.5px solid ${INVOICE_COLORS.deepGreen};padding-bottom:10px;">
            <div>
              <div style="font-size:14px;font-weight:800;">GRAND TOTAL</div>
              <div style="font-size:12px;font-weight:700;">மொத்த தொகை</div>
            </div>
            <div style="font-size:26px;font-weight:800;white-space:nowrap;">${formatInrSymbol(grandTotal)}</div>
          </div>
          <div style="font-size:11.5px;margin-top:10px;font-weight:700;line-height:1.45;">${escapeHtml(amountInWordsINR(grandTotal))}</div>
        </div>
      </div>
      <div class="s-thanks">
        <div>
          <div style="font-size:24px;font-weight:800;color:${INVOICE_COLORS.darkGreen};">THANK YOU</div>
          <div style="font-size:14px;font-weight:700;color:${INVOICE_COLORS.primaryGreen};margin-top:3px;">தங்கள் வணிகத்திற்கு மிக்க நன்றி!</div>
        </div>
        <div style="min-width:220px;border-top:1.5px solid ${INVOICE_COLORS.primaryGreen};padding-top:7px;text-align:center;font-size:12.5px;font-weight:700;color:${INVOICE_COLORS.deepGreen};">
          Authorized Signature
          <div style="font-size:11.5px;color:${INVOICE_COLORS.secondaryText};font-weight:600;margin-top:2px;">அங்கீகரிக்கப்பட்ட கையொப்பம்</div>
        </div>
      </div>
      <div class="s-footer">
        <div style="display:flex;align-items:center;gap:12px;">
          ${JV_LEAF_SVG}
          <div>
            <div style="font-size:15px;font-weight:800;">${escapeHtml(companyName)}</div>
            <div style="color:${INVOICE_COLORS.gold};font-size:11.5px;font-weight:600;">${escapeHtml(companyTagline)}</div>
          </div>
        </div>
        <div style="text-align:right;line-height:1.5;">
          ${contactLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}
        </div>
      </div>
    </div>
  `;

  const safeInvNum = String(invoice.invoiceNumber || 'sale').replace(/[^a-zA-Z0-9_-]/g, '_');
  await downloadHtmlAsPdf(bodyHtml, scopedCss, `JV_Agro_Invoice_${safeInvNum}_TA_EN.pdf`);
}
