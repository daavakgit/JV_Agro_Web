import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatNumber } from './utils';

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

function pdfCurrency(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return `${num < 0 ? '-' : ''}Rs. ${absFormatted}`;
}

function formatMethodLabel(method?: string): string {
  if (!method) return 'Cash';
  const up = method.toUpperCase();
  if (up === 'UPI') return 'UPI';
  if (up === 'BANK_TRANSFER' || up === 'BANK') return 'Bank Transfer';
  if (up === 'CHEQUE') return 'Cheque';
  return 'Cash';
}

function formatStatusLabel(status?: string): string {
  const up = (status || 'PENDING').toUpperCase();
  if (up === 'PAID') return 'Paid';
  if (up === 'PARTIAL') return 'Partially Paid';
  return 'Pending';
}

export function downloadSaleInvoicePdf(invoice: any): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // --- Executive Forest Green Header Block ---
  doc.setFillColor(11, 43, 32); // #0B2B20
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setFillColor(23, 107, 69); // #176B45
  doc.rect(pageWidth - 76, 0, 76, 34, 'F');

  doc.setFillColor(197, 164, 109); // #C5A46D
  doc.rect(0, 34, pageWidth, 1.5, 'F');

  // Brand Name & Tagline
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('J&V AGRO INDUSTRIES', margin, 14);

  doc.setTextColor(246, 230, 198); // #F6E6C6
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('ROOTED IN TRADITION. BUILT ON TRUST.', margin, 20.5);

  doc.setTextColor(224, 235, 228);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Wholesale Tobacco Sales & Muttai Invoice', margin, 27);

  // Invoice # & Date on Right Band
  doc.setTextColor(246, 230, 198);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('INVOICE #', pageWidth - margin, 12, { align: 'right' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(String(invoice.invoiceNumber || '-'), pageWidth - margin, 19, { align: 'right' });

  doc.setTextColor(232, 239, 233);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Date: ${formatDate(invoice.saleDate)}`, pageWidth - margin, 26.5, { align: 'right' });

  let y = 43;

  // --- Buyer Details & Sale Rate Card ---
  doc.setFillColor(247, 245, 238); // #F7F5EE
  doc.setDrawColor(223, 220, 208); // #DFDCD0
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, 24, 3, 3, 'FD');

  doc.setTextColor(106, 120, 112); // #6A7870
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('BUYER DETAILS', margin + 5, y + 6.5);

  doc.setTextColor(11, 43, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(String(invoice.customerName || '-'), margin + 5, y + 13.5);

  if (invoice.customerPhone) {
    doc.setTextColor(106, 120, 112);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(String(invoice.customerPhone), margin + 5, y + 19.5);
  }

  doc.setTextColor(106, 120, 112);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('SALE RATE & PAYMENT METHOD', pageWidth - margin - 5, y + 6.5, { align: 'right' });

  let rightLineY = y + 12.5;
  if (invoice.batchNumber && invoice.batchNumber !== '-') {
    doc.setTextColor(23, 107, 69);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`Batch: ${invoice.batchNumber}`, pageWidth - margin - 5, rightLineY, {
      align: 'right',
    });
    rightLineY += 5;
  }

  doc.setTextColor(11, 43, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `Rate Per KG: ${pdfCurrency(invoice.ratePerUnit)}/Kg`,
    pageWidth - margin - 5,
    rightLineY,
    { align: 'right' }
  );

  doc.setTextColor(106, 120, 112);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Payment: ${formatMethodLabel(invoice.paymentMethod)}`,
    pageWidth - margin - 5,
    rightLineY + 5,
    { align: 'right' }
  );

  y += 32;

  // --- Section Title: Muttai Weight Details ---
  doc.setTextColor(23, 107, 69);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('MUTTAI WEIGHT DETAILS', margin, y);
  y += 3.5;

  const muttaiItems: any[] = Array.isArray(invoice.muttaiItems) ? invoice.muttaiItems : [];
  const muttaiCount = Number(invoice.muttaiCount) || muttaiItems.length || 0;
  const totalClothDeduction = Number(invoice.totalClothDeduction) || 0;
  const clothPerMuttai = Number(invoice.clothWeightPerMuttai) || 0;
  const totalGrossWeight =
    Number(invoice.grossWeightKg) > 0
      ? Number(invoice.grossWeightKg)
      : round2(Number(invoice.quantitySold || 0) + totalClothDeduction);

  const tableBody =
    muttaiItems.length > 0
      ? muttaiItems.map((m: any) => {
          const netW = Number(m.netWeightKg) > 0 ? Number(m.netWeightKg) : Number(m.weightKg) || 0;
          const clothW = Number(m.clothWeightKg) || 0;
          const grossW =
            Number(m.grossWeightKg) > 0 ? Number(m.grossWeightKg) : round2(netW + clothW);
          return [
            `Muttai ${m.muttaiNo}`,
            `${formatNumber(grossW)} KG`,
            clothW > 0 ? `-${formatNumber(clothW)} KG` : '0 KG',
            `${formatNumber(netW)} KG`,
            pdfCurrency(m.ratePerKg ?? invoice.ratePerUnit),
            pdfCurrency(m.amount),
          ];
        })
      : [
          [
            `Processed Tobacco Leaf${
              invoice.batchNumber && invoice.batchNumber !== '-'
                ? ` (Batch ${invoice.batchNumber})`
                : ''
            }`,
            `${formatNumber(totalGrossWeight)} KG`,
            totalClothDeduction > 0 ? `-${formatNumber(totalClothDeduction)} KG` : '0 KG',
            `${formatNumber(invoice.quantitySold)} ${invoice.quantityUnit || 'KG'}`,
            pdfCurrency(invoice.ratePerUnit),
            pdfCurrency(invoice.totalSaleAmount),
          ],
        ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Muttai No.', 'Gross (KG)', 'Cloth (KG)', 'Net (KG)', 'Rate Per KG', 'Amount']],
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 3.5,
      textColor: [38, 52, 45],
      lineColor: [234, 236, 230],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [11, 43, 32], // #0B2B20
      textColor: [247, 245, 238], // #F7F5EE
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'right',
    },
    alternateRowStyles: {
      fillColor: [247, 245, 238],
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', textColor: [23, 107, 69] },
      1: { halign: 'right' },
      2: { halign: 'right', textColor: [180, 83, 9] },
      3: { halign: 'right', fontStyle: 'bold', textColor: [23, 107, 69] },
      4: { halign: 'right', textColor: [106, 120, 112] },
      5: { halign: 'right', fontStyle: 'bold', textColor: [11, 43, 32] },
    },
    didDrawCell: (data) => {
      if (data.section === 'head' && data.column.index === 0) {
        // Gold bottom hairline beneath header row
        doc.setDrawColor(197, 164, 109);
        doc.setLineWidth(0.7);
        doc.line(
          data.cell.x,
          data.cell.y + data.cell.height,
          pageWidth - margin,
          data.cell.y + data.cell.height
        );
      }
    },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // --- Summary Breakdown Box ---
  const summaryRows: Array<{
    label: string;
    value: string;
    bg?: [number, number, number];
    color?: [number, number, number];
    bold?: boolean;
    big?: boolean;
  }> = [
    {
      label: 'Total Muttai Count',
      value: `${muttaiCount} muttai`,
      bg: [247, 245, 238],
      bold: true,
    },
  ];

  if (totalClothDeduction > 0) {
    summaryRows.push({
      label: 'Total Gross Weight',
      value: `${formatNumber(totalGrossWeight)} KG`,
      bold: true,
    });
    summaryRows.push({
      label: `Total Cloth Deduction (${muttaiCount} x ${formatNumber(clothPerMuttai || 2)} KG)`,
      value: `-${formatNumber(totalClothDeduction)} KG`,
      color: [180, 83, 9],
      bold: true,
    });
  }

  summaryRows.push({
    label: totalClothDeduction > 0 ? 'Total Net Weight Sold' : 'Total Weight',
    value: `${formatNumber(invoice.quantitySold)} KG`,
    bold: true,
  });

  summaryRows.push({
    label: 'Total Sales Amount',
    value: pdfCurrency(invoice.totalSaleAmount),
    bg: [232, 239, 233], // #E8EFE9
    color: [11, 43, 32],
    bold: true,
    big: true,
  });

  summaryRows.push({
    label: `Amount Received (${formatMethodLabel(invoice.paymentMethod)})`,
    value: pdfCurrency(invoice.amountPaid),
    color: [23, 107, 69],
    bold: true,
  });

  const due = Number(invoice.balanceDue) || 0;
  summaryRows.push({
    label: 'Balance Receivable',
    value: pdfCurrency(due),
    color: due > 0 ? [185, 28, 28] : [23, 107, 69],
    bold: true,
  });

  const statusText = formatStatusLabel(invoice.paymentStatus);
  const statusUpper = (invoice.paymentStatus || 'PENDING').toUpperCase();
  summaryRows.push({
    label: 'Payment Status',
    value: statusText,
    color:
      statusUpper === 'PAID'
        ? [23, 107, 69]
        : statusUpper === 'PARTIAL'
        ? [180, 83, 9]
        : [185, 28, 28],
    bold: true,
  });

  const rowHeight = 8.5;
  const totalSummaryHeight = summaryRows.reduce(
    (sum, r) => sum + (r.big ? rowHeight + 2.5 : rowHeight),
    0
  );

  // Page break safety if invoice has many muttai rows
  if (y + totalSummaryHeight + 25 > pageHeight) {
    doc.addPage();
    y = 18;
  }

  doc.setDrawColor(223, 220, 208);
  doc.setLineWidth(0.35);
  const boxTopY = y;

  summaryRows.forEach((row, idx) => {
    const h = row.big ? rowHeight + 2.5 : rowHeight;
    if (row.bg) {
      doc.setFillColor(row.bg[0], row.bg[1], row.bg[2]);
      doc.rect(margin, y, contentWidth, h, 'F');
    } else {
      doc.setFillColor(255, 255, 255);
      doc.rect(margin, y, contentWidth, h, 'F');
    }

    if (idx > 0) {
      doc.setDrawColor(234, 236, 230);
      doc.setLineWidth(0.2);
      doc.line(margin, y, pageWidth - margin, y);
    }

    const textY = y + h / 2 + 1.1;
    doc.setFont('helvetica', row.big ? 'bold' : 'normal');
    doc.setFontSize(row.big ? 10.5 : 9.2);
    doc.setTextColor(
      row.color ? row.color[0] : 106,
      row.color ? row.color[1] : 120,
      row.color ? row.color[2] : 112
    );
    doc.text(row.label, margin + 5, textY);

    doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
    doc.setFontSize(row.big ? 11.5 : 9.5);
    doc.setTextColor(
      row.color ? row.color[0] : 11,
      row.color ? row.color[1] : 43,
      row.color ? row.color[2] : 32
    );
    doc.text(row.value, pageWidth - margin - 5, textY, { align: 'right' });

    y += h;
  });

  // Outer frame border around summary box
  doc.setDrawColor(223, 220, 208);
  doc.setLineWidth(0.35);
  doc.rect(margin, boxTopY, contentWidth, totalSummaryHeight, 'S');

  // --- Optional Notes ---
  if (invoice.notes) {
    y += 8;
    doc.setTextColor(11, 43, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Notes:', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(92, 107, 98);
    const wrapped = doc.splitTextToSize(String(invoice.notes), contentWidth - 14);
    doc.text(wrapped, margin + 12, y);
    y += wrapped.length * 4.5;
  }

  // --- Footer on every page ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(197, 164, 109);
    doc.setLineWidth(0.4);
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(122, 133, 125);
    doc.text('J&V Agro Industries ERP — Wholesale Tobacco Sales Invoice', margin, pageHeight - 9);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 9, {
      align: 'right',
    });
  }

  const safeInvNum = String(invoice.invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`JV_Agro_Invoice_${safeInvNum}.pdf`);
}

