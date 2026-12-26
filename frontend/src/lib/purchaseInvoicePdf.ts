import { formatDate, formatNumber } from './utils';
import {
  type CompanyContactInfo,
  INVOICE_COLORS,
  JV_LEAF_SVG,
  amountInWordsINR,
  downloadHtmlAsPdf,
  escapeHtml,
  formatInrSymbol,
  formatMethodEnglish,
  formatMethodTamil,
  formatStatusEnglish,
  formatStatusTamil,
  round2,
} from './invoiceHelpers';

export type PurchaseInvoiceAudience = 'farmer' | 'admin';

interface PurchaseMuttaiRow {
  gradeNo: number;
  grade: 'RAASI' | 'KURUSU';
  gross: number;
  cloth: number;
  net: number;
}

/**
 * Directly generates & downloads a high-resolution, larger-text bilingual (English + Tamil Unicode)
 * A4 Purchase Invoice PDF — zero print dialog, zero popup tabs, and crisp HarfBuzz Tamil shaping.
 *  - Farmer Copy strictly omits Truck Rent, Labour Cost, Other Expenses & Overall Total Cost.
 *  - Admin Copy includes full Separate Procurement Overheads & Overall Total Cost.
 */
export async function downloadPurchaseInvoicePdf(
  purchase: any,
  audience: PurchaseInvoiceAudience,
  company?: CompanyContactInfo | null
): Promise<void> {
  if (!purchase) return;

  const isAdminCopy = audience === 'admin';
  const unit = String(purchase.quantityUnit || 'Kg');
  const rawItems: any[] = Array.isArray(purchase.muttaiItems) ? purchase.muttaiItems : [];

  const defaultCloth =
    purchase.clothWeightPerMuttai !== undefined && purchase.clothWeightPerMuttai !== null
      ? Number(purchase.clothWeightPerMuttai)
      : rawItems.length > 0
      ? 2
      : 0;

  let raasiSeq = 0;
  let kurusuSeq = 0;
  const rows: PurchaseMuttaiRow[] = rawItems.map((m) => {
    const isKurusu = String(m.muttaiType || '').toUpperCase() === 'KURUSU';
    const grade: 'RAASI' | 'KURUSU' = isKurusu ? 'KURUSU' : 'RAASI';
    const gradeNo = isKurusu ? ++kurusuSeq : ++raasiSeq;
    const net = Number(m.netWeightKg) > 0 ? Number(m.netWeightKg) : Number(m.weightKg) || 0;
    const cloth =
      m.clothWeightKg !== undefined && m.clothWeightKg !== null
        ? Number(m.clothWeightKg)
        : defaultCloth;
    const gross = Number(m.grossWeightKg) > 0 ? Number(m.grossWeightKg) : round2(net + cloth);
    return { gradeNo, grade, gross: round2(gross), cloth: round2(cloth), net: round2(net) };
  });

  const raasiRows = rows.filter((r) => r.grade === 'RAASI');
  const kurusuRows = rows.filter((r) => r.grade === 'KURUSU');

  const raasiCount = Number(purchase.raasiMuttaiCount ?? raasiRows.length) || 0;
  const kurusuCount = Number(purchase.kurusuMuttaiCount ?? kurusuRows.length) || 0;
  const totalMuttaiCount =
    Number(purchase.muttaiCount) || rows.length || raasiCount + kurusuCount;

  const raasiNetWeight = round2(
    purchase.raasiNetWeightKg !== undefined && purchase.raasiNetWeightKg !== null
      ? Number(purchase.raasiNetWeightKg)
      : raasiRows.reduce((s, r) => s + r.net, 0)
  );
  const kurusuNetWeight = round2(
    purchase.kurusuNetWeightKg !== undefined && purchase.kurusuNetWeightKg !== null
      ? Number(purchase.kurusuNetWeightKg)
      : kurusuRows.reduce((s, r) => s + r.net, 0)
  );

  const netTobaccoWeight = round2(
    Number(purchase.tobaccoQuantity) || raasiNetWeight + kurusuNetWeight
  );
  const totalClothDeduction = round2(
    Number(purchase.totalClothDeduction) || rows.reduce((s, r) => s + r.cloth, 0)
  );
  const grossScaleWeight = round2(
    Number(purchase.grossWeight) > 0
      ? Number(purchase.grossWeight)
      : netTobaccoWeight + totalClothDeduction
  );

  const fallbackRate = Number(purchase.ratePerUnit) || 0;
  const raasiRate =
    Number(purchase.raasiRatePerUnit) > 0 ? Number(purchase.raasiRatePerUnit) : fallbackRate;
  const kurusuRate =
    Number(purchase.kurusuRatePerUnit) > 0 ? Number(purchase.kurusuRatePerUnit) : fallbackRate;

  const raasiAmount = round2(raasiNetWeight * raasiRate);
  const kurusuAmount = round2(kurusuNetWeight * kurusuRate);
  const farmerLeafCost = round2(Number(purchase.purchaseAmount) || raasiAmount + kurusuAmount);

  const truckRent = round2(Number(purchase.truckRent) || 0);
  const labourCost = round2(Number(purchase.labourCost ?? purchase.transportCost) || 0);
  const otherExpenses = round2(Number(purchase.otherExpenses) || 0);
  const totalOverheads = round2(truckRent + labourCost + otherExpenses);
  const overallTotalCost = round2(
    Number(purchase.totalPurchaseCost) || farmerLeafCost + totalOverheads
  );

  const paidToFarmer = round2(Number(purchase.amountPaid) || 0);
  const farmerBalanceDue = Math.max(0, round2(farmerLeafCost - paidToFarmer));

  const statusEn = formatStatusEnglish(purchase.paymentStatus);
  const statusTa = formatStatusTamil(purchase.paymentStatus);
  const statusClass =
    (purchase.paymentStatus || '').toUpperCase() === 'PAID'
      ? 'jv-status-paid'
      : (purchase.paymentStatus || '').toUpperCase() === 'PARTIAL'
      ? 'jv-status-partial'
      : 'jv-status-pending';

  const companyName = company?.businessName?.trim() || 'J&V AGRO INDUSTRIES';
  const companyTagline = company?.tagline?.trim() || 'Agricultural Trading & Processing';
  const contactLines = [company?.address, company?.contactNumber, company?.email]
    .map((v) => (v ? String(v).trim() : ''))
    .filter(Boolean);

  const batchNo =
    purchase.batchNumber || purchase.batch?.batchNumber || purchase.batches?.[0]?.batchNumber || '';

  const rateTextParts: string[] = [];
  if (raasiCount > 0 || raasiNetWeight > 0) {
    rateTextParts.push(`Raasi / ராசி: ${formatInrSymbol(raasiRate)}/${unit}`);
  }
  if (kurusuCount > 0 || kurusuNetWeight > 0) {
    rateTextParts.push(`Kurusu / குருசு: ${formatInrSymbol(kurusuRate)}/${unit}`);
  }
  if (rateTextParts.length === 0) {
    rateTextParts.push(`${formatInrSymbol(fallbackRate)}/${unit}`);
  }

  const renderGradeSectionRows = (
    grade: 'RAASI' | 'KURUSU',
    items: PurchaseMuttaiRow[],
    rate: number
  ): string => {
    if (items.length === 0) return '';
    const isRaasi = grade === 'RAASI';
    const gradeHeader = isRaasi
      ? 'RAASI MUTTAI / ராசி மூட்டைகள்'
      : 'KURUSU MUTTAI / குருசு மூட்டைகள்';
    const gradeTag = isRaasi ? 'Raasi / ராசி' : 'Kurusu / குருசு';
    const groupNet = round2(items.reduce((s, r) => s + r.net, 0));
    const groupGross = round2(items.reduce((s, r) => s + r.gross, 0));
    const groupCloth = round2(items.reduce((s, r) => s + r.cloth, 0));

    const headerRow = `
      <tr class="jv-group-row">
        <td colspan="6">
          <span class="jv-dot ${isRaasi ? 'jv-dot-raasi' : 'jv-dot-kurusu'}"></span>
          <strong>${gradeHeader}</strong>
          <span class="jv-group-meta">(${items.length} muttai • ${formatNumber(groupNet)} ${escapeHtml(unit)} net • ${formatInrSymbol(rate)}/${escapeHtml(unit)})</span>
        </td>
      </tr>
    `;

    const dataRows = items
      .map(
        (r) => `
      <tr class="jv-data-row">
        <td><strong>${isRaasi ? 'Raasi' : 'Kurusu'} #${r.gradeNo}</strong></td>
        <td>${gradeTag}</td>
        <td class="jv-num">${formatNumber(r.gross)} ${escapeHtml(unit)}</td>
        <td class="jv-num jv-cloth">${r.cloth > 0 ? `−${formatNumber(r.cloth)} ${escapeHtml(unit)}` : `0 ${escapeHtml(unit)}`}</td>
        <td class="jv-num"><strong>${formatNumber(r.net)} ${escapeHtml(unit)}</strong></td>
        <td class="jv-num">${formatInrSymbol(rate)}</td>
      </tr>
    `
      )
      .join('');

    const subtotalRow = `
      <tr class="jv-sub-row">
        <td colspan="2">${isRaasi ? 'Raasi Subtotal / ராசி கூட்டுத்தொகை' : 'Kurusu Subtotal / குருசு கூட்டுத்தொகை'}</td>
        <td class="jv-num">${formatNumber(groupGross)} ${escapeHtml(unit)}</td>
        <td class="jv-num">−${formatNumber(groupCloth)} ${escapeHtml(unit)}</td>
        <td class="jv-num"><strong>${formatNumber(groupNet)} ${escapeHtml(unit)}</strong></td>
        <td class="jv-num"><strong>${formatInrSymbol(round2(groupNet * rate))}</strong></td>
      </tr>
    `;

    return headerRow + dataRows + subtotalRow;
  };

  const fallbackTableRows =
    rows.length === 0
      ? `
      <tr class="jv-data-row">
        <td><strong>Leaf Lot</strong></td>
        <td>Tobacco / புகையிலை</td>
        <td class="jv-num">${formatNumber(grossScaleWeight)} ${escapeHtml(unit)}</td>
        <td class="jv-num jv-cloth">${totalClothDeduction > 0 ? `−${formatNumber(totalClothDeduction)} ${escapeHtml(unit)}` : `0 ${escapeHtml(unit)}`}</td>
        <td class="jv-num"><strong>${formatNumber(netTobaccoWeight)} ${escapeHtml(unit)}</strong></td>
        <td class="jv-num">${formatInrSymbol(fallbackRate)}</td>
      </tr>`
      : '';

  const amountForWords = isAdminCopy ? overallTotalCost : farmerLeafCost;
  const copyBadgeEn = isAdminCopy ? 'ADMIN COPY' : 'FARMER COPY';
  const copyBadgeTa = isAdminCopy ? 'நிர்வாக நகல்' : 'விவசாயி நகல்';

  const overheadsHtml = isAdminCopy
    ? `
    <div class="jv-ov-box">
      <div class="jv-sec-title">
        <span>Separate Procurement Overheads</span>
        <span class="jv-ta">தனி கொள்முதல் செலவுகள்</span>
      </div>
      <div class="jv-ov-grid">
        <div class="jv-ov-item">
          <div class="jv-ov-label">Truck Rent<span class="jv-ta">லாரி வாடகை</span></div>
          <div class="jv-ov-val">${formatInrSymbol(truckRent)}</div>
        </div>
        <div class="jv-ov-item">
          <div class="jv-ov-label">Labour Cost<span class="jv-ta">கூலி செலவு</span></div>
          <div class="jv-ov-val">${formatInrSymbol(labourCost)}</div>
        </div>
        <div class="jv-ov-item">
          <div class="jv-ov-label">Other Expenses<span class="jv-ta">இதர செலவுகள்</span></div>
          <div class="jv-ov-val">${formatInrSymbol(otherExpenses)}</div>
        </div>
      </div>
    </div>`
    : '';

  const summaryGoldRowsHtml = `
    ${
      raasiCount > 0 || raasiNetWeight > 0
        ? `<div class="jv-g-row">
            <span>Raasi / ராசி (${raasiCount} × ${formatNumber(raasiNetWeight)} ${escapeHtml(unit)})</span>
            <strong>${formatInrSymbol(raasiAmount)}</strong>
          </div>`
        : ''
    }
    ${
      kurusuCount > 0 || kurusuNetWeight > 0
        ? `<div class="jv-g-row">
            <span>Kurusu / குருசு (${kurusuCount} × ${formatNumber(kurusuNetWeight)} ${escapeHtml(unit)})</span>
            <strong>${formatInrSymbol(kurusuAmount)}</strong>
          </div>`
        : ''
    }
    <div class="jv-g-row jv-g-div">
      <span>Leaf Cost / இலை செலவு</span>
      <strong>${formatInrSymbol(farmerLeafCost)}</strong>
    </div>
    ${
      isAdminCopy
        ? `<div class="jv-g-row">
            <span>Overheads / கூடுதல் செலவு</span>
            <strong>${formatInrSymbol(totalOverheads)}</strong>
          </div>
          <div class="jv-g-row jv-grand">
            <div>
              <div class="jv-grand-lbl">OVERALL TOTAL</div>
              <div class="jv-grand-ta jv-ta">மொத்த செலவு</div>
            </div>
            <div class="jv-grand-amt">${formatInrSymbol(overallTotalCost)}</div>
          </div>`
        : `<div class="jv-g-row jv-grand">
            <div>
              <div class="jv-grand-lbl">TOTAL PAYABLE</div>
              <div class="jv-grand-ta jv-ta">மொத்த இலைத் தொகை</div>
            </div>
            <div class="jv-grand-amt">${formatInrSymbol(farmerLeafCost)}</div>
          </div>`
    }
  `;

  // Exact A4 width = 794px, height >= 1122px at 96dpi. All text sizes significantly enlarged for clear readability.
  const scopedCss = `
    .pdf-page, .pdf-page * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    .pdf-page {
      width: 794px;
      min-height: 1122px;
      background: ${INVOICE_COLORS.cream};
      color: ${INVOICE_COLORS.primaryText};
      font-family: 'Inter', 'Noto Sans Tamil', sans-serif;
      display: flex;
      flex-direction: column;
      line-height: 1.4;
    }
    .jv-ta {
      font-family: 'Noto Sans Tamil', 'Inter', sans-serif;
    }
    .jv-hdr {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      padding-left: 36px;
      gap: 18px;
    }
    .jv-hdr-left {
      padding: 28px 0 18px 0;
      flex: 1;
      min-width: 0;
    }
    .jv-brand-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
    }
    .jv-brand-name {
      font-size: 18px;
      font-weight: 800;
      color: ${INVOICE_COLORS.darkGreen};
      letter-spacing: 0.03em;
    }
    .jv-brand-sub {
      font-size: 12px;
      color: ${INVOICE_COLORS.secondaryText};
      font-weight: 600;
      margin-top: 2px;
    }
    .jv-inv-title {
      font-size: 32px;
      line-height: 1.08;
      font-weight: 800;
      color: ${INVOICE_COLORS.darkGreen};
      letter-spacing: 0.015em;
    }
    .jv-inv-title-ta {
      font-size: 16px;
      font-weight: 700;
      color: ${INVOICE_COLORS.primaryGreen};
      margin-top: 4px;
    }
    .jv-copy-pill {
      display: inline-block;
      margin-top: 10px;
      padding: 5px 14px;
      border-radius: 99px;
      background: ${INVOICE_COLORS.darkGreen};
      color: ${INVOICE_COLORS.gold};
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    .jv-gold-banner {
      width: 268px;
      background: ${INVOICE_COLORS.gold};
      padding: 30px 26px 22px 24px;
      border-bottom-left-radius: 6px;
      color: ${INVOICE_COLORS.deepGreen};
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .jv-gb-lbl {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-weight: 700;
    }
    .jv-gb-val {
      font-size: 22px;
      font-weight: 800;
      margin-top: 4px;
    }
    .jv-gb-meta {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1.5px solid rgba(5,46,36,0.24);
      font-size: 13.5px;
      font-weight: 600;
      line-height: 1.55;
    }
    .jv-info {
      margin: 4px 36px 18px 36px;
      padding: 16px 0;
      display: grid;
      grid-template-columns: 1fr 1.15fr;
      gap: 20px;
      border-top: 2px solid ${INVOICE_COLORS.champagneGold};
      border-bottom: 2px solid ${INVOICE_COLORS.champagneGold};
    }
    .jv-info-title {
      font-size: 11.5px;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: ${INVOICE_COLORS.primaryGreen};
      margin-bottom: 5px;
    }
    .jv-info-name {
      font-size: 22px;
      font-weight: 800;
      color: ${INVOICE_COLORS.deepGreen};
      line-height: 1.25;
    }
    .jv-info-line {
      font-size: 14px;
      color: ${INVOICE_COLORS.primaryText};
      margin-top: 4px;
      line-height: 1.45;
    }
    .jv-muted {
      color: ${INVOICE_COLORS.secondaryText};
      font-weight: 600;
    }
    .jv-wstrip {
      margin: 0 36px 18px 36px;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .jv-wcard {
      background: ${INVOICE_COLORS.white};
      border: 1.5px solid ${INVOICE_COLORS.champagneGold};
      border-radius: 10px;
      padding: 12px 12px;
    }
    .jv-wcard.jv-dark {
      background: ${INVOICE_COLORS.darkGreen};
      border-color: ${INVOICE_COLORS.darkGreen};
      color: #fff;
    }
    .jv-wlbl {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: ${INVOICE_COLORS.secondaryText};
    }
    .jv-dark .jv-wlbl { color: ${INVOICE_COLORS.gold}; }
    .jv-wlbl .jv-ta {
      display: block;
      font-size: 11px;
      text-transform: none;
      letter-spacing: 0;
      margin-top: 2px;
      font-weight: 600;
    }
    .jv-wval {
      font-size: 20px;
      font-weight: 800;
      margin-top: 6px;
      color: ${INVOICE_COLORS.deepGreen};
    }
    .jv-dark .jv-wval { color: #fff; }
    .jv-wsub {
      font-size: 11px;
      color: ${INVOICE_COLORS.secondaryText};
      margin-top: 3px;
      font-weight: 600;
    }
    .jv-dark .jv-wsub { color: #d6ebe4; }
    .jv-tbl-band {
      background: ${INVOICE_COLORS.primaryGreen};
      padding: 6px 26px 10px 26px;
    }
    table.jv-tbl {
      width: 100%;
      border-collapse: collapse;
      color: #fff;
      font-size: 13.5px;
    }
    table.jv-tbl th {
      text-align: left;
      padding: 12px 8px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      border-bottom: 2px solid ${INVOICE_COLORS.gold};
      color: #fff;
      vertical-align: bottom;
    }
    table.jv-tbl th .jv-ta {
      display: block;
      font-weight: 600;
      font-size: 10.5px;
      color: #e9f5f2;
      text-transform: none;
      letter-spacing: 0;
      margin-top: 2px;
    }
    .jv-num { text-align: right !important; }
    tr.jv-group-row td {
      background: ${INVOICE_COLORS.darkGreen};
      color: ${INVOICE_COLORS.gold};
      padding: 10px 8px;
      font-size: 13px;
      border-top: 1px solid rgba(229,189,72,0.4);
      border-bottom: 1px solid rgba(229,189,72,0.3);
    }
    .jv-dot {
      display: inline-block;
      width: 9px;
      height: 9px;
      border-radius: 99px;
      margin-right: 7px;
      vertical-align: middle;
    }
    .jv-dot-raasi { background: #4ade80; }
    .jv-dot-kurusu { background: ${INVOICE_COLORS.gold}; }
    .jv-group-meta {
      color: #e2f1ec;
      font-weight: 500;
      font-size: 11.5px;
      margin-left: 6px;
    }
    tr.jv-data-row td {
      padding: 10px 8px;
      border-bottom: 1px solid rgba(255,255,255,0.14);
      color: #fff;
      font-size: 13.5px;
    }
    tr.jv-data-row:nth-child(even) td {
      background: rgba(5,46,36,0.18);
    }
    td.jv-cloth { color: #fde68a !important; font-weight: 700; }
    tr.jv-sub-row td {
      padding: 10px 8px;
      background: ${INVOICE_COLORS.deepGreen};
      color: ${INVOICE_COLORS.gold};
      font-size: 13px;
      font-weight: 700;
      border-bottom: 1.5px solid rgba(229,189,72,0.45);
    }
    .jv-lower {
      padding: 22px 36px 16px 36px;
      display: grid;
      grid-template-columns: 1fr 315px;
      gap: 20px;
      align-items: start;
      flex: 1;
    }
    .jv-left-col {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .jv-pay-card, .jv-ov-box {
      background: #fff;
      border: 1.5px solid ${INVOICE_COLORS.champagneGold};
      border-radius: 10px;
      padding: 14px 16px;
    }
    .jv-pay-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px solid #f0e8d2;
      font-size: 14px;
    }
    .jv-pay-row:last-child { border-bottom: 0; padding-bottom: 2px; }
    .jv-pay-lbl { font-weight: 700; color: ${INVOICE_COLORS.primaryText}; }
    .jv-pay-lbl .jv-ta {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: ${INVOICE_COLORS.secondaryText};
      margin-top: 2px;
    }
    .jv-paid-val { font-size: 16px; font-weight: 800; color: ${INVOICE_COLORS.primaryGreen}; }
    .jv-due-val { font-size: 16px; font-weight: 800; color: #b91c1c; }
    .jv-status-pill {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 99px;
      font-size: 12px;
      font-weight: 800;
    }
    .jv-status-paid { background: #dcfce7; color: #065f46; }
    .jv-status-partial { background: #fef3c7; color: #92400e; }
    .jv-status-pending { background: #fee2e2; color: #991b1b; }
    .jv-sec-title {
      font-size: 12.5px;
      font-weight: 800;
      color: ${INVOICE_COLORS.darkGreen};
      display: flex;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 10px;
      padding-bottom: 6px;
      border-bottom: 1px solid #ece3ca;
    }
    .jv-sec-title .jv-ta { color: ${INVOICE_COLORS.primaryGreen}; font-size: 12px; }
    .jv-ov-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .jv-ov-item {
      background: ${INVOICE_COLORS.cream};
      border-radius: 8px;
      padding: 9px 8px;
      text-align: center;
    }
    .jv-ov-label {
      font-size: 11px;
      color: ${INVOICE_COLORS.secondaryText};
      font-weight: 700;
    }
    .jv-ov-label .jv-ta { display: block; font-size: 11px; margin-top: 2px; }
    .jv-ov-val {
      font-size: 16px;
      font-weight: 800;
      color: ${INVOICE_COLORS.deepGreen};
      margin-top: 4px;
    }
    .jv-gold-box {
      background: ${INVOICE_COLORS.gold};
      border: 2px solid ${INVOICE_COLORS.champagneGold};
      border-radius: 6px;
      padding: 16px 18px;
      color: ${INVOICE_COLORS.deepGreen};
    }
    .jv-g-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
      padding: 5px 0;
    }
    .jv-g-row strong { font-size: 14px; font-weight: 800; white-space: nowrap; }
    .jv-g-div {
      border-top: 1.5px solid rgba(5,46,36,0.24);
      margin-top: 6px;
      padding-top: 8px;
    }
    .jv-grand {
      margin-top: 8px;
      padding-top: 10px;
      border-top: 2.5px solid ${INVOICE_COLORS.deepGreen};
      align-items: flex-end;
    }
    .jv-grand-lbl { font-size: 14px; font-weight: 800; letter-spacing: 0.03em; }
    .jv-grand-ta { font-size: 12px; font-weight: 700; margin-top: 2px; }
    .jv-grand-amt { font-size: 26px; font-weight: 800; color: ${INVOICE_COLORS.deepGreen}; white-space: nowrap; }
    .jv-words {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1.5px dashed rgba(5,46,36,0.34);
      font-size: 11.5px;
      font-weight: 700;
      line-height: 1.45;
    }
    .jv-thanks-wrap {
      padding: 8px 36px 20px 36px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
    }
    .jv-thanks {
      font-size: 24px;
      font-weight: 800;
      color: ${INVOICE_COLORS.darkGreen};
      letter-spacing: 0.03em;
    }
    .jv-thanks-ta {
      font-size: 14px;
      font-weight: 700;
      color: ${INVOICE_COLORS.primaryGreen};
      margin-top: 3px;
    }
    .jv-sig {
      text-align: center;
      min-width: 220px;
      border-top: 1.5px solid ${INVOICE_COLORS.primaryGreen};
      padding-top: 7px;
      font-size: 12.5px;
      font-weight: 700;
      color: ${INVOICE_COLORS.deepGreen};
    }
    .jv-sig .jv-ta {
      display: block;
      font-size: 11.5px;
      color: ${INVOICE_COLORS.secondaryText};
      font-weight: 600;
      margin-top: 2px;
    }
    .jv-footer {
      background: ${INVOICE_COLORS.primaryGreen};
      border-top: 4px solid ${INVOICE_COLORS.gold};
      color: #fff;
      padding: 16px 36px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-top: auto;
    }
    .jv-footer-l { display: flex; align-items: center; gap: 12px; }
    .jv-footer-name { font-size: 15px; font-weight: 800; letter-spacing: 0.03em; }
    .jv-footer-tag { font-size: 11.5px; color: ${INVOICE_COLORS.gold}; margin-top: 2px; font-weight: 600; }
    .jv-footer-contact { font-size: 11.5px; color: #e2f1ec; text-align: right; line-height: 1.5; }
  `;

  const bodyHtml = `
    <div class="pdf-page">
      <div class="jv-hdr">
        <div class="jv-hdr-left">
          <div class="jv-brand-row">
            ${JV_LEAF_SVG}
            <div>
              <div class="jv-brand-name">${escapeHtml(companyName)}</div>
              <div class="jv-brand-sub">${escapeHtml(companyTagline)}</div>
            </div>
          </div>
          <div class="jv-inv-title">PURCHASE INVOICE</div>
          <div class="jv-inv-title-ta jv-ta">கொள்முதல் ரசீது / விலைப்பட்டியல்</div>
          <span class="jv-copy-pill">${copyBadgeEn} • <span class="jv-ta">${copyBadgeTa}</span></span>
        </div>

        <div class="jv-gold-banner">
          <div class="jv-gb-lbl">Purchase No / கொள்முதல் எண்</div>
          <div class="jv-gb-val">${escapeHtml(purchase.purchaseNumber || '-')}</div>
          <div class="jv-gb-meta">
            <div>Date / தேதி: <strong>${escapeHtml(formatDate(purchase.purchaseDate))}</strong></div>
            ${batchNo ? `<div>Batch / தொகுதி: <strong>${escapeHtml(batchNo)}</strong></div>` : ''}
          </div>
        </div>
      </div>

      <div class="jv-info">
        <div>
          <div class="jv-info-title">Farmer / விவசாயி</div>
          <div class="jv-info-name">${escapeHtml(purchase.farmerName || '-')}</div>
          ${purchase.farmerPhone ? `<div class="jv-info-line jv-muted">${escapeHtml(purchase.farmerPhone)}</div>` : ''}
        </div>
        <div>
          <div class="jv-info-title">Rate Per Unit / அலகு விலை</div>
          ${rateTextParts.map((line) => `<div class="jv-info-line"><strong>${escapeHtml(line)}</strong></div>`).join('')}
          ${
            purchase.paymentMethod
              ? `<div class="jv-info-line jv-muted">Method: ${escapeHtml(formatMethodEnglish(purchase.paymentMethod))} (${escapeHtml(formatMethodTamil(purchase.paymentMethod))})</div>`
              : ''
          }
        </div>
      </div>

      <div class="jv-wstrip">
        <div class="jv-wcard">
          <div class="jv-wlbl">Gross Weight<span class="jv-ta">மொத்த எடை</span></div>
          <div class="jv-wval">${formatNumber(grossScaleWeight)} ${escapeHtml(unit)}</div>
          <div class="jv-wsub">${totalMuttaiCount} muttai / மூட்டை</div>
        </div>
        <div class="jv-wcard">
          <div class="jv-wlbl">Cloth Deduction<span class="jv-ta">துணி கழிவு</span></div>
          <div class="jv-wval" style="color:#92400e;">−${formatNumber(totalClothDeduction)} ${escapeHtml(unit)}</div>
          <div class="jv-wsub">${totalMuttaiCount} × ${formatNumber(defaultCloth)} ${escapeHtml(unit)}</div>
        </div>
        <div class="jv-wcard jv-dark">
          <div class="jv-wlbl">Net Tobacco Weight<span class="jv-ta">நிகர புகையிலை எடை</span></div>
          <div class="jv-wval">${formatNumber(netTobaccoWeight)} ${escapeHtml(unit)}</div>
          <div class="jv-wsub">${raasiCount} Raasi • ${kurusuCount} Kurusu</div>
        </div>
        <div class="jv-wcard">
          <div class="jv-wlbl">Farmer Leaf Cost<span class="jv-ta">இலை செலவு</span></div>
          <div class="jv-wval">${formatInrSymbol(farmerLeafCost)}</div>
          <div class="jv-wsub">Net × Rate</div>
        </div>
      </div>

      <div class="jv-tbl-band">
        <table class="jv-tbl">
          <thead>
            <tr>
              <th>Muttai No.<span class="jv-ta">மூட்டை எண்</span></th>
              <th>Grade<span class="jv-ta">வகை</span></th>
              <th class="jv-num">Gross Wt<span class="jv-ta">மொத்த எடை</span></th>
              <th class="jv-num">Cloth Ded.<span class="jv-ta">துணி கழிவு</span></th>
              <th class="jv-num">Net Wt<span class="jv-ta">நிகர எடை</span></th>
              <th class="jv-num">Rate / ${escapeHtml(unit)}<span class="jv-ta">விலை</span></th>
            </tr>
          </thead>
          <tbody>
            ${renderGradeSectionRows('RAASI', raasiRows, raasiRate)}
            ${renderGradeSectionRows('KURUSU', kurusuRows, kurusuRate)}
            ${fallbackTableRows}
          </tbody>
        </table>
      </div>

      <div class="jv-lower">
        <div class="jv-left-col">
          <div class="jv-pay-card">
            <div class="jv-pay-row">
              <div class="jv-pay-lbl">Paid to Farmer<span class="jv-ta">விவசாயிக்கு செலுத்தியது</span></div>
              <div class="jv-paid-val">${formatInrSymbol(paidToFarmer)}</div>
            </div>
            <div class="jv-pay-row">
              <div class="jv-pay-lbl">Farmer Balance Due<span class="jv-ta">விவசாயி மீதித் தொகை</span></div>
              <div class="jv-due-val">${formatInrSymbol(farmerBalanceDue)}</div>
            </div>
            <div class="jv-pay-row">
              <div class="jv-pay-lbl">Status<span class="jv-ta">நிலை</span></div>
              <div><span class="jv-status-pill ${statusClass}">${escapeHtml(statusEn)} / <span class="jv-ta">${escapeHtml(statusTa)}</span></span></div>
            </div>
          </div>

          ${overheadsHtml}

          ${
            purchase.notes
              ? `<div style="font-size:12px;color:${INVOICE_COLORS.secondaryText};line-height:1.45;">
                  <strong style="color:${INVOICE_COLORS.darkGreen};">Notes / குறிப்பு:</strong> ${escapeHtml(purchase.notes)}
                 </div>`
              : ''
          }
        </div>

        <div class="jv-gold-box">
          ${summaryGoldRowsHtml}
          <div class="jv-words">
            Amount in Words:<br/>
            ${escapeHtml(amountInWordsINR(amountForWords))}
          </div>
        </div>
      </div>

      <div class="jv-thanks-wrap">
        <div>
          <div class="jv-thanks">THANK YOU</div>
          <div class="jv-thanks-ta jv-ta">தங்கள் நம்பிக்கைக்கு மிக்க நன்றி!</div>
        </div>
        <div class="jv-sig">
          Authorized Signature
          <span class="jv-ta">அங்கீகரிக்கப்பட்ட கையொப்பம்</span>
        </div>
      </div>

      <div class="jv-footer">
        <div class="jv-footer-l">
          ${JV_LEAF_SVG}
          <div>
            <div class="jv-footer-name">${escapeHtml(companyName)}</div>
            <div class="jv-footer-tag">${escapeHtml(companyTagline)} • ${copyBadgeEn}</div>
          </div>
        </div>
        <div class="jv-footer-contact">
          ${
            contactLines.length > 0
              ? contactLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')
              : `<div>${escapeHtml(purchase.purchaseNumber || '')}</div>`
          }
        </div>
      </div>
    </div>
  `;

  const safeNum = String(purchase.purchaseNumber || 'Purchase').replace(/[^a-zA-Z0-9_-]/g, '_');
  await downloadHtmlAsPdf(
    bodyHtml,
    scopedCss,
    `JV_Agro_${safeNum}_${isAdminCopy ? 'Admin' : 'Farmer'}.pdf`
  );
}
