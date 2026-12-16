import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatNumber } from './utils';

export type PdfReportTab =
  | 'pnl'
  | 'batches'
  | 'purchases'
  | 'sales'
  | 'inventory'
  | 'processing'
  | 'salaries'
  | 'karuppatti';

interface KpiBox {
  label: string;
  value: string;
  hint: string;
  tone: 'forest' | 'emerald' | 'gold' | 'crimson';
}

const META: Record<
  PdfReportTab,
  { title: string; fileSlug: string; summary: string }
> = {
  pnl: {
    title: 'Profit & Loss Financial Statement',
    fileSlug: 'JV_Agro_Profit_And_Loss',
    summary:
      'Compares total sales income against raw leaf purchases, processing labour, worker salaries, karuppatti, and operating overheads.',
  },
  batches: {
    title: 'Shared Batch Traceability & P&L Report',
    fileSlug: 'JV_Agro_Batch_Traceability',
    summary:
      'Tracks each warehouse tobacco batch from farmer procurement, processing, and direct expenses through to sales revenue and margin.',
  },
  purchases: {
    title: 'Farmer Tobacco Purchases Report',
    fileSlug: 'JV_Agro_Purchases_Report',
    summary:
      'Details every tobacco leaf purchase entry from registered farmers, showing net weight procured, total bill, payments, and dues.',
  },
  sales: {
    title: 'Tobacco Sales & Receivables Report',
    fileSlug: 'JV_Agro_Sales_Report',
    summary:
      'Lists all wholesale sales invoices, muttai counts, total weight sold, cash collected, and pending customer receivables.',
  },
  inventory: {
    title: 'Warehouse Inventory Stock & Valuation',
    fileSlug: 'JV_Agro_Inventory_Valuation',
    summary:
      'Shows remaining tobacco stock across warehouse batches, current stage, cost rate per Kg, and estimated stock asset value.',
  },
  processing: {
    title: 'Tobacco Processing Stage Cost Report',
    fileSlug: 'JV_Agro_Processing_Report',
    summary:
      'Records batch processing stages, quantities handled, worker labour costs, and additional stage-level expenses.',
  },
  salaries: {
    title: 'Worker Salaries & Advance Recovery Report',
    fileSlug: 'JV_Agro_Worker_Salaries_Report',
    summary:
      'Summarizes weekly worker gross wages, advance deductions recovered, actual net salary disbursed, and carry-forward advances.',
  },
  karuppatti: {
    title: 'Karuppatti (Palm Jaggery) Procurement Report',
    fileSlug: 'JV_Agro_Karuppatti_Report',
    summary:
      'Lists karuppatti supplier purchases, muttai quantities ordered, total outlay, and supplier payment status.',
  },
};

function pdfCurrency(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return `${num < 0 ? '-' : ''}Rs. ${absFormatted}`;
}

function drawExecutiveHeader(
  doc: jsPDF,
  title: string,
  periodLabel: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Deep forest green header block
  doc.setFillColor(11, 43, 32); // #0B2B20
  doc.rect(0, 0, pageWidth, 34, 'F');

  // Rich emerald right diagonal accent band
  doc.setFillColor(23, 107, 69); // #176B45
  doc.rect(pageWidth - 78, 0, 78, 34, 'F');

  // Champagne gold divider line at bottom of header
  doc.setFillColor(197, 164, 109); // #C5A46D
  doc.rect(0, 34, pageWidth, 1.4, 'F');

  // Brand title & tagline
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('J&V AGRO INDUSTRIES', 14, 14);

  doc.setTextColor(232, 210, 166); // soft champagne gold
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('ROOTED IN TRADITION. BUILT ON TRUST.', 14, 20.5);

  doc.setTextColor(220, 232, 224);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(title.toUpperCase(), 14, 29);

  // Right metadata block
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('REPORTING PERIOD', pageWidth - 14, 12, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(periodLabel, pageWidth - 14, 18, { align: 'right' });

  doc.setTextColor(232, 210, 166);
  doc.setFontSize(7.5);
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-IN')} ${new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    pageWidth - 14,
    27,
    { align: 'right' }
  );

  return 41;
}

function drawSummaryGuide(doc: jsPDF, text: string, y: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const boxWidth = pageWidth - 28;
  const wrapped = doc.splitTextToSize(text, boxWidth - 12);
  const boxHeight = Math.max(12, wrapped.length * 4.5 + 6);

  doc.setFillColor(247, 245, 238); // #F7F5EE warm ivory
  doc.setDrawColor(223, 220, 208);
  doc.roundedRect(14, y, boxWidth, boxHeight, 2, 2, 'FD');

  // Emerald accent bar on left
  doc.setFillColor(23, 107, 69);
  doc.rect(14, y, 2.2, boxHeight, 'F');

  doc.setTextColor(38, 52, 45);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(wrapped, 20, y + 6);

  return y + boxHeight + 6;
}

function drawKpiBoxes(doc: jsPDF, boxes: KpiBox[], y: number): number {
  if (!boxes.length) return y;
  const pageWidth = doc.internal.pageSize.getWidth();
  const gap = 4;
  const totalWidth = pageWidth - 28;
  const boxWidth = (totalWidth - gap * (boxes.length - 1)) / boxes.length;
  const boxHeight = 23;

  const palette: Record<
    KpiBox['tone'],
    { bg: [number, number, number]; border: [number, number, number]; label: [number, number, number]; val: [number, number, number]; hint: [number, number, number] }
  > = {
    forest: {
      bg: [11, 43, 32],
      border: [11, 43, 32],
      label: [212, 228, 219],
      val: [255, 255, 255],
      hint: [232, 210, 166],
    },
    emerald: {
      bg: [236, 247, 240],
      border: [167, 215, 186],
      label: [23, 107, 69],
      val: [11, 43, 32],
      hint: [74, 104, 88],
    },
    gold: {
      bg: [253, 248, 235],
      border: [224, 198, 146],
      label: [142, 108, 50],
      val: [11, 43, 32],
      hint: [107, 94, 68],
    },
    crimson: {
      bg: [254, 242, 242],
      border: [245, 194, 194],
      label: [185, 28, 28],
      val: [127, 29, 29],
      hint: [153, 62, 62],
    },
  };

  boxes.forEach((box, idx) => {
    const x = 14 + idx * (boxWidth + gap);
    const colors = palette[box.tone];
    doc.setFillColor(...colors.bg);
    doc.setDrawColor(...colors.border);
    doc.roundedRect(x, y, boxWidth, boxHeight, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...colors.label);
    doc.text(box.label.toUpperCase(), x + 3.5, y + 5.5, { maxWidth: boxWidth - 7 });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...colors.val);
    doc.text(box.value, x + 3.5, y + 13.5, { maxWidth: boxWidth - 7 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...colors.hint);
    doc.text(box.hint, x + 3.5, y + 19.5, { maxWidth: boxWidth - 7 });
  });

  return y + boxHeight + 7;
}

function addPageFooters(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(223, 220, 208);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(106, 120, 112);
    doc.text('J&V Agro Industries ERP • Confidential Business Statement', 14, pageHeight - 8);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }
}

export function downloadReportPdf(
  tab: PdfReportTab,
  data: any,
  periodLabel: string
) {
  if (!data) return;
  const meta = META[tab];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  let y = drawExecutiveHeader(doc, meta.title, periodLabel);
  y = drawSummaryGuide(doc, meta.summary, y);

  const tableBaseStyles = {
    font: 'helvetica' as const,
    fontSize: 8.3,
    cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
    textColor: [38, 52, 45] as [number, number, number],
    lineColor: [228, 231, 223] as [number, number, number],
    lineWidth: 0.2,
  };
  const headStyles = {
    fillColor: [11, 43, 32] as [number, number, number],
    textColor: [255, 255, 255] as [number, number, number],
    fontStyle: 'bold' as const,
    fontSize: 8,
  };
  const alternateRowStyles = {
    fillColor: [249, 248, 243] as [number, number, number],
  };

  if (tab === 'pnl') {
    const netProfit = Number(data.netProfit || 0);
    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Total Sales Income',
          value: pdfCurrency(data.totalRevenue),
          hint: 'Billed customer sales',
          tone: 'forest',
        },
        {
          label: 'Total Business Costs',
          value: pdfCurrency(data.totalExpenses),
          hint: 'Purchases + labour + expenses',
          tone: 'gold',
        },
        {
          label: netProfit >= 0 ? 'Net Profit Earned' : 'Net Loss',
          value: pdfCurrency(netProfit),
          hint: netProfit >= 0 ? 'Positive business surplus' : 'Costs exceeded revenue',
          tone: netProfit >= 0 ? 'emerald' : 'crimson',
        },
        {
          label: 'Net Cash Position',
          value: pdfCurrency(data.netCashFlow),
          hint: `In: ${pdfCurrency(data.cashInflow)}`,
          tone: Number(data.netCashFlow || 0) >= 0 ? 'emerald' : 'crimson',
        },
      ],
      y
    );

    autoTable(doc, {
      startY: y,
      head: [['Line Item / Business Category', 'What It Covers', 'Amount']],
      body: [
        ['A. Operating Sales Revenue', 'Total wholesale tobacco sales billed to buyers', pdfCurrency(data.totalRevenue)],
        ['   • Cash Received from Buyers', 'Payments already collected in cash/UPI/bank', pdfCurrency(data.breakdown?.totalCashReceived)],
        ['   • Pending Buyer Receivables', 'Balance yet to be collected from buyers', pdfCurrency(data.breakdown?.salesReceivables)],
        ['B. Total Procurement & Operating Costs', 'Combined cost across purchases, processing, salaries & overheads', pdfCurrency(data.totalExpenses)],
        ['   • Tobacco Leaf Purchases', 'Farmer leaf bills plus truck rent, loading & other buying costs', pdfCurrency(data.breakdown?.rawPurchaseCost)],
        ['   • Processing Stage Labour', 'Stage-wise tobacco leaf processing labour & stage expenses', pdfCurrency(data.breakdown?.totalProcessingCost)],
        ['   • Karuppatti Purchases', 'Palm jaggery procurement billed by suppliers', pdfCurrency(data.breakdown?.totalKaruppattiCost)],
        ['   • Worker Weekly Salaries Paid', 'Net weekly wages disbursed to piece-rate & daily-wage workers', pdfCurrency(data.breakdown?.totalWorkerSalaries)],
        ['   • Direct Operating Overheads', 'Warehouse rent, utilities, packaging & general expenses', pdfCurrency(data.breakdown?.totalDirectExpenses)],
        [
          { content: 'NET REALIZED PROFIT / (LOSS)', styles: { fontStyle: 'bold', fillColor: [232, 239, 233], textColor: [11, 43, 32] } },
          { content: 'Total Sales Income minus Total Business Costs', styles: { fillColor: [232, 239, 233], textColor: [58, 76, 67] } },
          { content: pdfCurrency(netProfit), styles: { fontStyle: 'bold', fillColor: [232, 239, 233], textColor: netProfit >= 0 ? [23, 107, 69] : [185, 28, 28], halign: 'right' } },
        ],
      ],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: { 0: { cellWidth: 64 }, 1: { cellWidth: 78 }, 2: { halign: 'right', cellWidth: 40 } },
    });
  } else if (tab === 'batches') {
    const totalCost =
      Number(data.totalPurchaseCost || 0) +
      Number(data.totalProcessingCost || 0) +
      Number(data.totalDirectExpenses || 0);
    const estProfit = Number(data.totalEstimatedProfit || 0);
    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Total Shared Batches',
          value: String(data.totalBatches || 0),
          hint: `${data.openBatches || 0} Open • ${data.completedBatches || 0} Completed`,
          tone: 'forest',
        },
        {
          label: 'Batch Total Cost',
          value: pdfCurrency(totalCost),
          hint: 'Purchases + processing + direct exp.',
          tone: 'gold',
        },
        {
          label: 'Batch Sales Revenue',
          value: pdfCurrency(data.totalSalesRevenue),
          hint: 'Sold value across batches',
          tone: 'emerald',
        },
        {
          label: 'Batch Net Margin',
          value: pdfCurrency(estProfit),
          hint: estProfit >= 0 ? 'Profitable margin' : 'Cost exceeds current sales',
          tone: estProfit >= 0 ? 'emerald' : 'crimson',
        },
      ],
      y
    );

    const rows = (data.batches || []).map((b: any) => [
      b.batchNumber,
      `${b.farmerName}\n(${b.purchaseCount || 0} purchase, ${b.salesCount || 0} sale)`,
      `${formatNumber(b.currentQuantity)} / ${formatNumber(b.totalPurchasedQty || b.currentQuantity)} ${b.quantityUnit || 'Kg'}`,
      pdfCurrency(b.totalBatchCost),
      pdfCurrency(b.totalSalesRevenue),
      pdfCurrency(b.estimatedProfit),
      b.isCompleted ? 'Completed' : 'Open',
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Batch #', 'Farmers & Activity', 'Stock Left / Bought', 'Total Cost', 'Sales Income', 'Net Margin', 'Status']],
      body: rows.length ? rows : [['-', 'No batch records available', '-', '-', '-', '-', '-']],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'center' },
      },
    });
  } else if (tab === 'purchases') {
    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Purchase Bills',
          value: String(data.totalPurchases || 0),
          hint: 'Total recorded bills',
          tone: 'forest',
        },
        {
          label: 'Net Tobacco Procured',
          value: `${formatNumber(data.totalQuantity)} Kg`,
          hint: 'After cloth tare deduction',
          tone: 'emerald',
        },
        {
          label: 'Total Purchase Outlay',
          value: pdfCurrency(data.totalCost),
          hint: `Paid: ${pdfCurrency(data.totalPaid)}`,
          tone: 'gold',
        },
        {
          label: 'Pending Farmer Dues',
          value: pdfCurrency(data.totalPending),
          hint: 'Remaining payable to farmers',
          tone: Number(data.totalPending || 0) > 0 ? 'crimson' : 'emerald',
        },
      ],
      y
    );

    const rows = (data.purchases || []).map((p: any) => {
      const total = Number(p.totalPurchaseCost || p.purchaseAmount || 0);
      const paid = Number(p.amountPaid || 0);
      const balance = Math.max(0, Number(p.purchaseAmount || total) - paid);
      return [
        p.purchaseNumber,
        formatDate(p.purchaseDate),
        p.farmerName,
        `${formatNumber(p.tobaccoQuantity)} ${p.quantityUnit || 'Kg'}`,
        pdfCurrency(total),
        pdfCurrency(paid),
        pdfCurrency(balance),
        p.paymentStatus,
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [['Ref #', 'Date', 'Farmer', 'Net Qty', 'Total Cost', 'Paid', 'Farmer Balance', 'Status']],
      body: rows.length ? rows : [['-', '-', 'No purchases found for this period', '-', '-', '-', '-', '-']],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'center' },
      },
    });
  } else if (tab === 'sales') {
    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Sales Invoices',
          value: String(data.totalSalesCount || 0),
          hint: 'Confirmed buyer orders',
          tone: 'forest',
        },
        {
          label: 'Total Weight Sold',
          value: `${formatNumber(data.totalQuantity)} Kg`,
          hint: 'Total dispatched leaf',
          tone: 'gold',
        },
        {
          label: 'Total Sales Revenue',
          value: pdfCurrency(data.totalRevenue),
          hint: `Collected: ${pdfCurrency(data.totalReceived)}`,
          tone: 'emerald',
        },
        {
          label: 'Pending Receivables',
          value: pdfCurrency(data.totalBalanceDue),
          hint: 'Balance due from buyers',
          tone: Number(data.totalBalanceDue || 0) > 0 ? 'crimson' : 'emerald',
        },
      ],
      y
    );

    const rows = (data.sales || []).map((s: any) => [
      s.invoiceNumber,
      formatDate(s.saleDate),
      s.customerName,
      s.batchNumber || '-',
      `${formatNumber(s.quantitySold)} ${s.quantityUnit || 'Kg'}`,
      pdfCurrency(s.totalSaleAmount),
      pdfCurrency(s.amountPaid),
      s.paymentStatus,
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Invoice #', 'Date', 'Buyer / Customer', 'Batch', 'Qty Sold', 'Invoice Total', 'Received', 'Status']],
      body: rows.length ? rows : [['-', '-', 'No sales recorded for this period', '-', '-', '-', '-', '-']],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: {
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'center' },
      },
    });
  } else if (tab === 'inventory') {
    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Warehouse Batches',
          value: String(data.totalBatches || 0),
          hint: 'Active tracked stock lots',
          tone: 'forest',
        },
        {
          label: 'Available Tobacco Stock',
          value: `${formatNumber(data.totalStockQuantity)} Kg`,
          hint: 'Ready for processing / sale',
          tone: 'gold',
        },
        {
          label: 'Estimated Stock Value',
          value: pdfCurrency(data.totalValuation),
          hint: 'Valued at procurement rate',
          tone: 'emerald',
        },
      ],
      y
    );

    const rows = (data.batches || []).map((b: any) => [
      b.batchNumber,
      b.farmerName,
      b.processingStatus,
      `${formatNumber(b.currentQuantity)} ${b.quantityUnit || 'Kg'}`,
      pdfCurrency(b.estimatedRate),
      pdfCurrency(b.estimatedValue),
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Batch #', 'Source Farmer(s)', 'Current Stage', 'Available Qty', 'Rate / Kg', 'Estimated Asset Value']],
      body: rows.length ? rows : [['-', 'No stock batches available', '-', '-', '-', '-']],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
    });
  } else if (tab === 'processing') {
    const records = data.records || [];
    const totalLabour = records.reduce((s: number, r: any) => s + Number(r.totalLabourCost || 0), 0);
    const totalOther = records.reduce((s: number, r: any) => s + Number(r.otherExpenses || 0), 0);
    const totalQty = records.reduce((s: number, r: any) => s + Number(r.quantity || 0), 0);

    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Processing Logs',
          value: String(records.length),
          hint: 'Stage entries recorded',
          tone: 'forest',
        },
        {
          label: 'Quantity Processed',
          value: `${formatNumber(totalQty)} Kg`,
          hint: 'Across all stages',
          tone: 'gold',
        },
        {
          label: 'Total Labour Cost',
          value: pdfCurrency(totalLabour),
          hint: `Other expenses: ${pdfCurrency(totalOther)}`,
          tone: 'emerald',
        },
      ],
      y
    );

    const rows = records.map((r: any) => [
      formatDate(r.processingDate),
      r.batchNumber || '-',
      r.processingStage,
      `${formatNumber(r.quantity)} Kg`,
      pdfCurrency(r.totalLabourCost),
      pdfCurrency(r.otherExpenses),
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Date', 'Batch #', 'Processing Stage', 'Qty Processed', 'Labour Cost', 'Other Cost']],
      body: rows.length ? rows : [['-', '-', 'No processing logs recorded for this period', '-', '-', '-']],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
    });
  } else if (tab === 'salaries') {
    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Gross Wages Earned',
          value: pdfCurrency(data.totalGross),
          hint: 'Before advance recovery',
          tone: 'forest',
        },
        {
          label: 'Advance Recovered',
          value: pdfCurrency(data.totalDeductions),
          hint: `New advances: ${pdfCurrency(data.totalNewAdvancesGiven)}`,
          tone: 'gold',
        },
        {
          label: 'Net Salary Paid',
          value: pdfCurrency(data.totalPaid),
          hint: 'Cash / UPI / Bank disbursed',
          tone: 'emerald',
        },
        {
          label: 'Open Worker Advances',
          value: pdfCurrency(data.currentOutstandingAdvanceAllWorkers),
          hint: 'Total balance across workers',
          tone: Number(data.currentOutstandingAdvanceAllWorkers || 0) > 0 ? 'crimson' : 'emerald',
        },
      ],
      y
    );

    const rows = (data.salaries || []).map((s: any) => [
      s.salaryNumber,
      s.workerName,
      pdfCurrency(s.grossSalary),
      `-${pdfCurrency(s.advanceDeduction)}`,
      pdfCurrency(s.amountPaid),
      pdfCurrency(s.outstandingAdvance),
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Slip #', 'Worker Name', 'Gross Wage', 'Adv. Deducted', 'Net Paid', 'Remaining Adv.']],
      body: rows.length ? rows : [['-', 'No salary statements in this period', '-', '-', '-', '-']],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
    });
  } else if (tab === 'karuppatti') {
    y = drawKpiBoxes(
      doc,
      [
        {
          label: 'Karuppatti Orders',
          value: String(data.recordsCount || 0),
          hint: 'Supplier purchase bills',
          tone: 'forest',
        },
        {
          label: 'Total Muttai Ordered',
          value: formatNumber(data.totalMuttai),
          hint: 'Palm jaggery bundles',
          tone: 'gold',
        },
        {
          label: 'Total Expenditure',
          value: pdfCurrency(data.totalAmount),
          hint: 'Total billed amount',
          tone: 'emerald',
        },
      ],
      y
    );

    const rows = (data.records || []).map((k: any) => [
      k.purchaseNumber,
      formatDate(k.purchaseDate),
      k.supplierName,
      formatNumber(k.numberOfMuttai),
      pdfCurrency(k.totalAmount),
      k.paymentStatus,
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Ref #', 'Date', 'Supplier Name', 'Muttai Count', 'Total Amount', 'Status']],
      body: rows.length ? rows : [['-', '-', 'No karuppatti records in this period', '-', '-', '-']],
      styles: tableBaseStyles,
      headStyles,
      alternateRowStyles,
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'center' },
      },
    });
  }

  addPageFooters(doc);
  const dateTag = new Date().toISOString().split('T')[0];
  doc.save(`${meta.fileSlug}_${dateTag}.pdf`);
}

