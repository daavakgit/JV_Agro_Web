'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { downloadSaleInvoicePdf, downloadBilingualSaleInvoicePdf } from '@/lib/saleInvoicePdf';
import type { CompanyContactInfo } from '@/lib/invoiceHelpers';
import { useActiveBatch } from '@/context/BatchContext';
import { useLanguage } from '@/context/LanguageContext';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  PageHeader,
  Button,
  Input,
  Select,
  Modal,
  LoadingState,
  EmptyState,
  AlertBanner,
  PaymentStatusBadge,
  Badge,
  StatCard,
  TablePagination,
} from '@/components/ui';
import {
  Plus,
  FileDown,
  Trash2,
  TrendingUp,
  IndianRupee,
  Scale,
  Search,
  Package,
  Eye,
  RotateCcw,
  Wallet,
  X,
  User,
  Phone,
  Calendar,
  FileText,
  Sparkles,
} from 'lucide-react';

const SALES_PAGE_SIZE = 10;
const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

interface MuttaiRowInput {
  id: string;
  weightKg: string;
}

const createEmptyMuttaiRow = (): MuttaiRowInput => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  weightKg: '',
});

const formatMethodLabel = (method?: string) => {
  if (!method) return 'Cash';
  const up = method.toUpperCase();
  if (up === 'UPI') return 'UPI';
  if (up === 'BANK_TRANSFER' || up === 'BANK') return 'Bank Transfer';
  if (up === 'CHEQUE') return 'Cheque';
  return 'Cash';
};

export default function SalesPage() {
  const { selectedBatchId, batchVersion, refreshBatches } = useActiveBatch();
  const { t, tMethod } = useLanguage();
  const prefersReduced = useReducedMotion();
  const [sales, setSales] = useState<any[]>([]);
  const [openBatches, setOpenBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create Sale Modal
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [muttaiRows, setMuttaiRows] = useState<MuttaiRowInput[]>([createEmptyMuttaiRow()]);
  const muttaiInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [pendingFocusMuttaiId, setPendingFocusMuttaiId] = useState<string | null>(null);
  const [form, setForm] = useState({
    batchId: '',
    customerName: '',
    customerPhone: '',
    saleDate: toInputDate(),
    clothWeightPerMuttai: '2',
    ratePerKg: '',
    paymentMethod: 'CASH',
    paymentStatus: 'PAID' as 'PAID' | 'PARTIAL' | 'PENDING',
    amountReceived: '',
    notes: '',
  });

  // Record Balance Payment Modal (for Partial / Pending Invoices)
  const [payModalSale, setPayModalSale] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  // Printable / Downloadable Invoice Modal
  const [invoice, setInvoice] = useState<any>(null);
  const [companyInfo, setCompanyInfo] = useState<CompanyContactInfo | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [bilingualPdfDownloading, setBilingualPdfDownloading] = useState(false);

  const handleDownloadInvoicePdf = () => {
    if (!invoice) return;
    setPdfDownloading(true);
    try {
      downloadSaleInvoicePdf(invoice, companyInfo);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleDownloadBilingualInvoicePdf = async () => {
    if (!invoice || bilingualPdfDownloading) return;
    setBilingualPdfDownloading(true);
    try {
      await downloadBilingualSaleInvoicePdf(invoice, companyInfo);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBilingualPdfDownloading(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (selectedBatchId) params.batchId = selectedBatchId;
      if (search.trim()) params.customerName = search.trim();
      if (statusFilter) params.paymentStatus = statusFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [saleRes, batRes, setRes] = await Promise.all([
        api.get('/sales', { params }),
        api.get('/inventory', { params: { openOnly: true } }).catch(() => ({ data: { data: [] } })),
        api.get('/settings').catch(() => ({ data: { data: null } })),
      ]);
      setSales(saleRes.data.data || []);
      setOpenBatches(batRes.data?.data || []);
      if (setRes.data?.data) {
        setCompanyInfo({
          businessName: setRes.data.data.businessName,
          tagline: setRes.data.data.tagline,
          address: setRes.data.data.address,
          contactNumber: setRes.data.data.contactNumber,
          email: setRes.data.data.email,
        });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    setSales([]);
    fetchData();
  }, [statusFilter, startDate, endDate, selectedBatchId, batchVersion]);

  const openCreateModal = () => {
    setFormError('');
    setMuttaiRows([createEmptyMuttaiRow()]);
    const stockedBatches = openBatches.filter((b) => Number(b.currentQuantity) > 0);
    const preferredBatch = selectedBatchId
      ? stockedBatches.find((b) => b.id === selectedBatchId)
      : stockedBatches[0];
    setForm({
      batchId: preferredBatch?.id || '',
      customerName: '',
      customerPhone: '',
      saleDate: toInputDate(),
      clothWeightPerMuttai: '2',
      ratePerKg: '',
      paymentMethod: 'CASH',
      paymentStatus: 'PAID',
      amountReceived: '',
      notes: '',
    });
    setFormOpen(true);
  };

  // Muttai-wise calculations with per-muttai cloth deduction (live)
  const rawClothVal = form.clothWeightPerMuttai === '' ? 2 : Number(form.clothWeightPerMuttai);
  const clothWeightPerMuttai = Number.isFinite(rawClothVal) && rawClothVal >= 0 ? round2(rawClothVal) : 0;
  const hasInvalidCloth = form.clothWeightPerMuttai !== '' && (!Number.isFinite(rawClothVal) || rawClothVal < 0);
  const ratePerKg = Number(form.ratePerKg) || 0;
  const parsedGrossWeights = muttaiRows.map((r) => round2(Number(r.weightKg) || 0));
  const rowBreakdowns = muttaiRows.map((r) => {
    const hasValue = r.weightKg.trim() !== '';
    const rawNum = Number(r.weightKg);
    const isNegative = hasValue && (!Number.isFinite(rawNum) || rawNum < 0);
    const grossWeightKg = hasValue && Number.isFinite(rawNum) && rawNum > 0 ? round2(rawNum) : 0;
    const belowCloth = hasValue && !isNegative && grossWeightKg < clothWeightPerMuttai;
    const netWeightKg = hasValue && !isNegative && !belowCloth ? Math.max(0, round2(grossWeightKg - clothWeightPerMuttai)) : 0;
    const amount = round2(netWeightKg * ratePerKg);
    return { id: r.id, hasValue, isNegative, belowCloth, grossWeightKg, netWeightKg, amount };
  });
  const totalMuttaiCount = muttaiRows.length;
  const totalGrossWeight = round2(rowBreakdowns.reduce((sum, r) => sum + r.grossWeightKg, 0));
  const totalClothDeduction = round2(totalMuttaiCount * clothWeightPerMuttai);
  const totalNetWeightSold = round2(rowBreakdowns.reduce((sum, r) => sum + r.netWeightKg, 0));
  const totalWeightSold = totalNetWeightSold;
  const totalSalesIncome = round2(totalNetWeightSold * ratePerKg);
  const hasInvalidMuttai =
    hasInvalidCloth ||
    muttaiRows.length === 0 ||
    rowBreakdowns.some((r) => !r.hasValue || r.isNegative || r.belowCloth) ||
    totalNetWeightSold <= 0;

  // Payment calculation sync
  const resolvedAmountReceived =
    form.paymentStatus === 'PAID'
      ? totalSalesIncome
      : form.paymentStatus === 'PENDING'
      ? 0
      : round2(Number(form.amountReceived) || 0);
  const remainingBalance = Math.max(0, round2(totalSalesIncome - resolvedAmountReceived));

  useEffect(() => {
    if (!pendingFocusMuttaiId) return;
    const inputEl = muttaiInputRefs.current[pendingFocusMuttaiId];
    if (inputEl) {
      inputEl.focus();
      inputEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setPendingFocusMuttaiId(null);
    }
  }, [muttaiRows, pendingFocusMuttaiId]);

  const handlePaymentStatusChange = (nextStatus: 'PAID' | 'PARTIAL' | 'PENDING') => {
    setForm((prev) => ({
      ...prev,
      paymentStatus: nextStatus,
      amountReceived:
        nextStatus === 'PAID'
          ? String(totalSalesIncome)
          : nextStatus === 'PENDING'
          ? '0'
          : prev.amountReceived === String(totalSalesIncome)
          ? ''
          : prev.amountReceived,
    }));
  };

  const handleAmountReceivedChange = (val: string) => {
    if (val === '') {
      setForm((prev) => ({ ...prev, amountReceived: '', paymentStatus: 'PARTIAL' }));
      return;
    }
    const num = Number(val) || 0;
    let derivedStatus: 'PAID' | 'PARTIAL' | 'PENDING' = 'PARTIAL';
    if (totalSalesIncome > 0 && num >= totalSalesIncome) derivedStatus = 'PAID';
    else if (num <= 0) derivedStatus = 'PENDING';
    setForm((prev) => ({
      ...prev,
      amountReceived: val,
      paymentStatus: derivedStatus,
    }));
  };

  const handleAddMuttai = () => {
    const newRow = createEmptyMuttaiRow();
    setMuttaiRows((prev) => [...prev, newRow]);
    setPendingFocusMuttaiId(newRow.id);
  };

  const handleRemoveMuttai = (rowId: string) => {
    setMuttaiRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== rowId)));
  };

  const handleMuttaiWeightChange = (rowId: string, weightKg: string) => {
    setMuttaiRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, weightKg } : r))
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.customerName.trim()) {
      setFormError('Buyer / Customer Name is required.');
      return;
    }
    if (ratePerKg <= 0) {
      setFormError('Please enter a valid agreed Price Per KG.');
      return;
    }
    if (hasInvalidCloth) {
      setFormError('Cloth weight per muttai cannot be negative.');
      return;
    }
    const firstBadIdx = rowBreakdowns.findIndex((r) => !r.hasValue || r.isNegative || r.belowCloth);
    if (firstBadIdx !== -1) {
      const bad = rowBreakdowns[firstBadIdx];
      if (!bad.hasValue) {
        setFormError(`Please enter gross weight for Muttai #${firstBadIdx + 1}.`);
      } else if (bad.isNegative) {
        setFormError(`Muttai #${firstBadIdx + 1} gross weight cannot be negative.`);
      } else {
        setFormError(
          `Muttai #${firstBadIdx + 1} gross weight (${bad.grossWeightKg} KG) must be at least ${clothWeightPerMuttai} KG to cover the cloth deduction.`
        );
      }
      return;
    }
    if (totalNetWeightSold <= 0) {
      setFormError('Total net weight sold must be greater than 0 KG.');
      return;
    }
    if (resolvedAmountReceived < 0 || resolvedAmountReceived > totalSalesIncome) {
      setFormError(
        `Amount received must be between ₹0 and Total Sales Amount (${formatCurrency(totalSalesIncome)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/sales', {
        batchId: form.batchId || undefined,
        saleDate: form.saleDate,
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        clothWeightPerMuttai,
        muttaiWeights: parsedGrossWeights.map((g) => ({ grossWeightKg: g })),
        ratePerUnit: ratePerKg,
        amountReceived: resolvedAmountReceived,
        paymentStatus: form.paymentStatus,
        paymentMethod: form.paymentMethod,
        notes: form.notes.trim(),
      });

      const createdSale = res.data.data;
      setSuccess(
        `Sale invoice ${createdSale.invoiceNumber} created (${createdSale.muttaiCount} muttai • ${formatNumber(createdSale.quantitySold)} Kg).`
      );
      setFormOpen(false);
      setInvoice(createdSale);
      await fetchData();
      refreshBatches();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openRecordPaymentModal = (sale: any) => {
    setPayError('');
    setPayModalSale(sale);
    setPayAmount(String(sale.balanceDue || ''));
    setPayMethod(sale.paymentMethod || 'CASH');
    setPayNotes('');
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalSale) return;
    setPayError('');
    const amt = round2(Number(payAmount) || 0);
    if (amt <= 0 || amt > Number(payModalSale.balanceDue)) {
      setPayError(
        `Enter an amount between ₹1 and pending balance (${formatCurrency(payModalSale.balanceDue)}).`
      );
      return;
    }
    setPaySubmitting(true);
    try {
      const res = await api.patch(`/sales/${payModalSale.id}/payment`, {
        amount: amt,
        paymentMethod: payMethod,
        notes: payNotes,
      });
      setSuccess(`Recorded payment of ${formatCurrency(amt)} on invoice ${payModalSale.invoiceNumber}.`);
      setPayModalSale(null);
      setInvoice(res.data.data);
      await fetchData();
    } catch (err) {
      setPayError(getErrorMessage(err));
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleDelete = async (s: any) => {
    const stockNote = s.batchNumber
      ? ` Sold weight (${s.quantitySold} ${s.quantityUnit}) will be restored to batch ${s.batchNumber}.`
      : '';
    if (!confirm(`Cancel sale ${s.invoiceNumber}?${stockNote}`)) {
      return;
    }
    try {
      await api.delete(`/sales/${s.id}`);
      setSuccess(`Sale ${s.invoiceNumber} cancelled successfully.`);
      await fetchData();
      refreshBatches();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  // Dashboard Metrics (computed strictly from filtered real DB records)
  const totalInvoices = sales.length;
  const totalMuttaiSold = sales.reduce(
    (sum, s) => sum + (Number(s.muttaiCount) || (s.muttaiItems?.length || 0)),
    0
  );
  const totalKgSold = round2(sales.reduce((sum, s) => sum + (Number(s.quantitySold) || 0), 0));
  const totalSalesRevenue = round2(
    sales.reduce((sum, s) => sum + (Number(s.totalSaleAmount) || 0), 0)
  );
  const totalAmountReceived = round2(
    sales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0)
  );
  const totalReceivables = round2(
    sales.reduce((sum, s) => sum + (Number(s.balanceDue) || 0), 0)
  );

  const totalPages = Math.max(1, Math.ceil(sales.length / SALES_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedSales = sales.slice(
    (currentPage - 1) * SALES_PAGE_SIZE,
    currentPage * SALES_PAGE_SIZE
  );

  const sectionAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.32, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle={t('sales.pageTitle')} backdrop="luxury-ivory">
      <motion.div {...sectionAnim(0)}>
        <PageHeader
          title={t('sales.title')}
          description={t('sales.description')}
          actions={
            <Button
              onClick={openCreateModal}
              className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] hover:from-[#125537] hover:to-[#081F17] shadow-[0_8px_20px_-6px_rgba(23,107,69,0.5)] hover:-translate-y-0.5 px-4 py-2.5"
            >
              <Plus className="w-4 h-4 text-[#F6E6C6]" />
              {t('sales.createInvoice')}
            </Button>
          }
        />
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* 6 Sales Dashboard Cards */}
      <motion.div {...sectionAnim(0.05)} className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatCard
          title={t('sales.salesInvoices')}
          value={totalInvoices}
          numericValue={totalInvoices}
          formatter={(v) => formatNumber(Math.round(v))}
          icon={TrendingUp}
          accent="dark"
        />
        <StatCard
          title={t('sales.totalMuttaiSold')}
          value={formatNumber(totalMuttaiSold)}
          numericValue={totalMuttaiSold}
          formatter={(v) => formatNumber(Math.round(v))}
          icon={Package}
          accent="green"
        />
        <StatCard
          title={t('sales.totalKgSold')}
          value={`${formatNumber(totalKgSold)} ${t('common.kg')}`}
          numericValue={totalKgSold}
          formatter={(v) => `${formatNumber(Math.round(v))} ${t('common.kg')}`}
          icon={Scale}
          accent="gold"
        />
        <StatCard
          title={t('sales.totalSalesRevenue')}
          value={formatCurrency(totalSalesRevenue)}
          numericValue={totalSalesRevenue}
          formatter={formatCurrency}
          icon={IndianRupee}
          accent="dark"
        />
        <StatCard
          title={t('sales.amountReceived')}
          value={formatCurrency(totalAmountReceived)}
          numericValue={totalAmountReceived}
          formatter={formatCurrency}
          icon={Wallet}
          accent="green"
        />
        <StatCard
          title={t('sales.pendingReceivables')}
          value={formatCurrency(totalReceivables)}
          numericValue={totalReceivables}
          formatter={formatCurrency}
          icon={IndianRupee}
          accent="red"
        />
      </motion.div>

      {/* Filters */}
      <motion.div {...sectionAnim(0.1)}>
        <Card className="p-4 sm:p-5 mb-6 border-[#E4E7DF] shadow-[0_6px_22px_-8px_rgba(11,43,32,0.08)]">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
            <div className="relative flex-1 group">
              <Search className="w-4 h-4 text-[#6A7870] group-focus-within:text-[#176B45] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setPage(1);
                    fetchData();
                  }
                }}
                placeholder={t('sales.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D]/80 focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200"
              />
            </div>

            <select
              aria-label={t('sales.paymentStatus')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2.5 text-sm border border-[#E2E4DC] rounded-xl bg-[#FAF9F5] text-[#0B2B20] font-medium focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200 cursor-pointer"
            >
              <option value="">{t('purchases.allPaymentStatus')}</option>
              <option value="PAID">{t('common.paid')}</option>
              <option value="PARTIAL">{t('sales.partiallyPaid')}</option>
              <option value="PENDING">{t('common.pending')}</option>
            </select>

            <input
              type="date"
              aria-label={t('common.startDate')}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3.5 py-2.5 text-sm border border-[#E2E4DC] rounded-xl bg-[#FAF9F5] text-[#0B2B20] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200"
            />
            <input
              type="date"
              aria-label={t('common.endDate')}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3.5 py-2.5 text-sm border border-[#E2E4DC] rounded-xl bg-[#FAF9F5] text-[#0B2B20] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200"
            />

            <Button
              variant="secondary"
              onClick={() => {
                setPage(1);
                fetchData();
              }}
              className="px-5 py-2.5 font-semibold border-[#DFDCD0] hover:border-[#176B45]/40 hover:bg-[#E8EFE9]/60 hover:text-[#0B2B20]"
            >
              {t('common.filter')}
            </Button>

            {(search || statusFilter || startDate || endDate) && (
              <Button variant="ghost" onClick={handleResetFilters} title={t('common.reset')}>
                <RotateCcw className="w-4 h-4" />
              </Button>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Sales Invoices Table */}
      <motion.div {...sectionAnim(0.15)}>
        <Card className="overflow-hidden rounded-2xl border-[#DFDCD0] bg-white shadow-[0_14px_38px_-14px_rgba(11,43,32,0.14)]">
          {loading ? (
            <LoadingState message={t('sales.loadingSales')} />
          ) : sales.length === 0 ? (
            <EmptyState
              title={t('sales.noSales')}
              description={t('sales.noSalesDesc')}
              action={
                <Button
                  onClick={openCreateModal}
                  className="bg-gradient-to-r from-[#176B45] to-[#0B2B20]"
                >
                  <Plus className="w-4 h-4 text-[#F6E6C6]" /> {t('sales.createInvoice')}
                </Button>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-[#0B2B20] text-[11px] uppercase tracking-[0.09em] text-[#F7F5EE] border-b-2 border-[#C5A46D]">
                    <tr>
                      <th className="text-left px-4 py-4 font-semibold">{t('sales.invoiceNo')}</th>
                      <th className="text-left px-4 py-4 font-semibold">{t('common.date')}</th>
                      <th className="text-left px-4 py-4 font-semibold">{t('sales.buyer')}</th>
                      <th className="text-center px-4 py-4 font-semibold">{t('sales.muttai')}</th>
                      <th className="text-right px-4 py-4 font-semibold">{t('sales.totalWeight')}</th>
                      <th className="text-right px-4 py-4 font-semibold">{t('sales.ratePerKg')}</th>
                      <th className="text-right px-4 py-4 font-semibold">{t('sales.totalAmount')}</th>
                      <th className="text-right px-4 py-4 font-semibold">{t('sales.receivedDue')}</th>
                      <th className="text-center px-4 py-4 font-semibold">{t('common.status')}</th>
                      <th className="text-center px-4 py-4 font-semibold">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody
                    key={`sales-page-${currentPage}`}
                    className={`divide-y divide-[#EAECE6] bg-white ${
                      pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                    }`}
                  >
                    {paginatedSales.map((s, idx) => {
                      const mCount = Number(s.muttaiCount) || s.muttaiItems?.length || 0;
                      return (
                        <tr
                          key={s.id}
                          style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                          className="jv-stagger-row bg-white even:bg-[#F7F5EE]/55 hover:bg-[#E8EFE9]/60 hover:shadow-[inset_3px_0_0_0_#C5A46D,0_2px_10px_rgba(11,43,32,0.05)] transition-all duration-200 group"
                        >
                          <td className="px-4 py-4">
                            <button
                              type="button"
                              onClick={() => setInvoice(s)}
                              className="font-mono text-xs font-bold text-[#176B45] hover:text-[#0B2B20] hover:underline"
                            >
                              {s.invoiceNumber}
                            </button>
                            {s.batchNumber && (
                              <div className="text-[10px] font-mono font-semibold text-[#8E6C32] mt-0.5">
                                {s.batchNumber}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-4 text-[#6A7870] whitespace-nowrap">
                            {formatDate(s.saleDate)}
                          </td>
                          <td className="px-4 py-4">
                            <p className="font-bold text-[#0B2B20] group-hover:text-[#176B45] transition-colors">
                              {s.customerName}
                            </p>
                            <p className="text-xs text-[#6A7870] mt-0.5">
                              {formatMethodLabel(s.paymentMethod)}
                              {s.customerPhone ? ` • ${s.customerPhone}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-4 text-center font-semibold text-[#26342D] tabular-nums">
                            {mCount > 0 ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs bg-[#F7F5EE] text-[#0B2B20] border border-[#E4E7DF]">
                                {mCount} muttai
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="px-4 py-4 text-right font-semibold tabular-nums text-[#26342D]">
                            {formatNumber(s.quantitySold)} {s.quantityUnit || 'Kg'}
                          </td>
                          <td className="px-4 py-4 text-right text-[#6A7870] tabular-nums">
                            {formatCurrency(s.ratePerUnit)}/Kg
                          </td>
                          <td className="px-4 py-4 text-right font-bold tabular-nums text-[#0B2B20]">
                            {formatCurrency(s.totalSaleAmount)}
                          </td>
                          <td className="px-4 py-4 text-right tabular-nums">
                            <p className="text-xs font-semibold text-[#176B45]">
                              Rcvd: {formatCurrency(s.amountPaid)}
                            </p>
                            {Number(s.balanceDue) > 0 && (
                              <p className="text-xs font-bold text-red-700 mt-0.5">
                                Due: {formatCurrency(s.balanceDue)}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-4 text-center">
                            <PaymentStatusBadge status={s.paymentStatus} />
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setInvoice(s)}
                                title="View & Download PDF Invoice"
                                className="hover:scale-[1.02] hover:-translate-y-0.5"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                {t('common.viewInvoice')}
                              </Button>
                              {Number(s.balanceDue) > 0 && (
                                <Button
                                  size="sm"
                                  variant="gold"
                                  onClick={() => openRecordPaymentModal(s)}
                                  title={t('sales.recordCustomerPayment')}
                                  className="hover:scale-[1.02] hover:-translate-y-0.5"
                                >
                                  {t('common.pay')}
                                </Button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDelete(s)}
                                className="p-2 rounded-xl bg-red-50 text-red-600 border border-red-200/80 hover:bg-red-600 hover:text-white hover:scale-105 hover:-translate-y-0.5 transition-all duration-200"
                                title="Cancel & Restore Stock"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <TablePagination
                currentPage={currentPage}
                totalItems={sales.length}
                pageSize={SALES_PAGE_SIZE}
                itemLabel="invoices"
                onPageChange={(nextPage, direction) => {
                  setPageDirection(direction);
                  setPage(nextPage);
                }}
              />
            </>
          )}
        </Card>
      </motion.div>

      {/* CREATE MUTTAI SALE INVOICE 3D LUXURY MODAL */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={t('sales.createModalTitle')}
        subtitle={t('sales.createModalSubtitle')}
        size="xl"
        variant="luxury3d"
        headerIcon={<Package className="w-5 h-5" />}
      >
        <form onSubmit={handleCreate} className="space-y-5">
          {formError && (
            <AlertBanner type="error" message={formError} onDismiss={() => setFormError('')} />
          )}

          {/* Shared Batch Source Selection */}
          <Select
            label={t('sales.sharedBatch')}
            value={form.batchId}
            onChange={(e) => setForm({ ...form, batchId: e.target.value })}
            options={[
              { value: '', label: t('sales.unlinkedSale') },
              ...openBatches
                .filter((b) => Number(b.currentQuantity) > 0)
                .map((b) => ({
                  value: b.id,
                  label: `${b.batchNumber} — ${b.farmerName} (${formatNumber(b.currentQuantity)} ${b.quantityUnit})`,
                })),
            ]}
          />

          {/* Buyer & Rate Details */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.04 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <Input
              label={t('sales.buyerName')}
              leftIcon={User}
              required
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              placeholder="e.g. Ravi Traders"
            />
            <Input
              label={t('sales.buyerPhone')}
              leftIcon={Phone}
              value={form.customerPhone}
              onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              placeholder="+91 ..."
            />
            <Input
              label={t('sales.saleDate')}
              leftIcon={Calendar}
              type="date"
              required
              value={form.saleDate}
              onChange={(e) => setForm({ ...form, saleDate: e.target.value })}
            />
            <Input
              label={t('sales.agreedPricePerKg')}
              leftIcon={IndianRupee}
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.ratePerKg}
              onChange={(e) => setForm((prev) => ({ ...prev, ratePerKg: e.target.value }))}
              placeholder="e.g. 120"
            />
          </motion.div>

          {/* MUTTAI WEIGHT DETAILS 3D SECTION */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: prefersReduced ? 0 : 0.08 }}
            className="rounded-2xl border border-[#DFDCD0] overflow-hidden bg-white shadow-[0_10px_28px_-12px_rgba(11,43,32,0.14)]"
          >
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#0B2B20] via-[#10382A] to-[#0B2B20] border-b-2 border-[#C5A46D]/75 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[#C5A46D]" />
                  {t('sales.muttaiWeightDetails')}
                </h3>
                <p className="text-xs text-[#E8EFE9]/75 mt-0.5">
                  {t('sales.muttaiWeightHint', { cloth: clothWeightPerMuttai })}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="gold"
                onClick={handleAddMuttai}
                className="shadow-[0_6px_16px_-4px_rgba(197,164,109,0.45)] hover:-translate-y-0.5 px-3.5 py-2"
              >
                <Plus className="w-3.5 h-3.5" />
                {t('sales.addMuttai')}
              </Button>
            </div>

            <div className="px-5 py-2.5 bg-[#FAF9F5] border-b border-[#EAECE6] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 text-[#5C6B62]">
                <span className="font-bold text-[#0B2B20]">{t('sales.clothPerMuttai')}</span>
                <span>{t('sales.deductedSeparately')}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  aria-label={t('sales.clothPerMuttai')}
                  value={form.clothWeightPerMuttai}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, clothWeightPerMuttai: e.target.value }))
                  }
                  className="w-20 px-2.5 py-1.5 text-center text-sm font-bold bg-white border border-[#DFDCD0] rounded-lg text-[#0B2B20] tabular-nums focus:outline-none focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15"
                />
                <span className="text-[#6A7870] font-medium">KG / {t('common.muttai')}</span>
              </div>
            </div>

            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-[#F7F5EE] text-[11px] uppercase tracking-wider text-[#5C6B62] border-b border-[#E4E7DF] sticky top-0 z-10">
                  <tr>
                    <th className="text-left px-4 py-3 w-28 font-semibold">{t('sales.muttaiNo')}</th>
                    <th className="text-left px-4 py-3 font-semibold">{t('sales.grossKg')}</th>
                    <th className="text-right px-4 py-3 font-semibold">{t('sales.clothKg')}</th>
                    <th className="text-right px-4 py-3 font-semibold">{t('sales.netKg')}</th>
                    <th className="text-right px-4 py-3 font-semibold">{t('sales.ratePerKg')}</th>
                    <th className="text-right px-4 py-3 font-semibold">{t('common.amount')}</th>
                    <th className="text-center px-3 py-3 w-16 font-semibold">{t('sales.remove')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE6] bg-white">
                  <AnimatePresence initial={false}>
                    {muttaiRows.map((row, idx) => {
                      const calc = rowBreakdowns[idx];
                      const invalidRow = calc.isNegative || calc.belowCloth;
                      return (
                        <motion.tr
                          key={row.id}
                          initial={prefersReduced ? false : { opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                          transition={{ duration: 0.18 }}
                          className="bg-white even:bg-[#F7F5EE]/45 hover:bg-[#E8EFE9]/55 transition-colors"
                        >
                          <td className="px-4 py-2.5">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#E8EFE9] text-[#176B45] font-mono text-xs font-bold border border-[#176B45]/15">
                              Muttai #{idx + 1}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <input
                              ref={(el) => {
                                muttaiInputRefs.current[row.id] = el;
                              }}
                              type="number"
                              step="0.01"
                              min={clothWeightPerMuttai}
                              required
                              value={row.weightKg}
                              onChange={(e) => handleMuttaiWeightChange(row.id, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddMuttai();
                                }
                              }}
                              placeholder="e.g. 45"
                              className={`w-full max-w-[160px] px-3 py-2 text-sm bg-[#FAF9F5] border rounded-xl text-[#0B2B20] font-semibold tabular-nums placeholder:text-[#7A857D]/70 placeholder:font-normal focus:outline-none focus:bg-white focus:ring-2 transition-all duration-200 ${
                                invalidRow
                                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                  : 'border-[#E2E4DC] focus:border-[#176B45] focus:ring-[#176B45]/15 focus:shadow-[0_6px_16px_-6px_rgba(197,164,109,0.45)]'
                              }`}
                            />
                            {invalidRow && (
                              <p className="text-[10px] font-semibold text-red-600 mt-1">
                                {calc.isNegative
                                  ? 'Cannot be negative'
                                  : `Must be ≥ ${clothWeightPerMuttai} KG`}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                            -{formatNumber(clothWeightPerMuttai)} KG
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                calc.netWeightKg > 0
                                  ? 'bg-[#E8EFE9] text-[#176B45]'
                                  : 'bg-[#F7F5EE] text-[#7A857D]'
                              }`}
                            >
                              {formatNumber(calc.netWeightKg)} KG
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right text-[#6A7870] tabular-nums whitespace-nowrap">
                            {ratePerKg > 0 ? formatCurrency(ratePerKg) : '₹0'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold text-[#0B2B20] tabular-nums whitespace-nowrap">
                            {formatCurrency(calc.amount)}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              disabled={muttaiRows.length <= 1}
                              onClick={() => handleRemoveMuttai(row.id)}
                              className="p-2 rounded-xl text-red-600 bg-red-50/70 hover:bg-red-600 hover:text-white hover:scale-105 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all duration-150"
                              title="Remove Muttai"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </motion.div>

          {/* LIVE SALES SUMMARY — 6 METRICS IN 3D EXECUTIVE GRADIENT CARD */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: prefersReduced ? 0 : 0.12 }}
            className="relative overflow-hidden p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#0B2B20] via-[#124A35] to-[#176B45] border border-[#C5A46D]/45 text-white shadow-[0_14px_30px_-10px_rgba(11,43,32,0.45)] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 w-40 h-40 rounded-full bg-[#C5A46D]/15 blur-2xl"
            />
            <div className="relative z-10 p-3 rounded-xl bg-white/[0.08] border border-white/10">
              <p className="text-[10px] uppercase font-semibold tracking-wider text-[#E8EFE9]/75">
                {t('sales.totalMuttaiCount')}
              </p>
              <p className="text-lg font-bold text-white mt-1 tabular-nums">
                {totalMuttaiCount}
              </p>
            </div>
            <div className="relative z-10 p-3 rounded-xl bg-white/[0.08] border border-white/10">
              <p className="text-[10px] uppercase font-semibold tracking-wider text-[#E8EFE9]/75">
                {t('sales.totalGrossWeight')}
              </p>
              <p className="text-lg font-bold text-white mt-1 tabular-nums">
                {formatNumber(totalGrossWeight)} KG
              </p>
            </div>
            <div className="relative z-10 p-3 rounded-xl bg-amber-500/15 border border-amber-300/35">
              <p className="text-[10px] uppercase font-semibold tracking-wider text-amber-200">
                {t('sales.totalClothDeduction')}
              </p>
              <p className="text-lg font-bold text-amber-200 mt-1 tabular-nums">
                -{formatNumber(totalClothDeduction)} KG
              </p>
              <p className="text-[10px] text-amber-100/75 tabular-nums">
                {totalMuttaiCount} × {formatNumber(clothWeightPerMuttai)} KG
              </p>
            </div>
            <div className="relative z-10 p-3 rounded-xl bg-emerald-400/15 border border-emerald-300/35">
              <p className="text-[10px] uppercase font-semibold tracking-wider text-emerald-100">
                {t('sales.totalNetWeightSold')}
              </p>
              <p className="text-lg font-extrabold text-white mt-1 tabular-nums">
                {formatNumber(totalNetWeightSold)} KG
              </p>
            </div>
            <div className="relative z-10 p-3 rounded-xl bg-white/[0.08] border border-white/10">
              <p className="text-[10px] uppercase font-semibold tracking-wider text-[#E8EFE9]/75">
                {t('sales.agreedRatePerKg')}
              </p>
              <p className="text-lg font-bold text-white mt-1 tabular-nums">
                {formatCurrency(ratePerKg)}
              </p>
            </div>
            <div className="relative z-10 p-3 rounded-xl bg-[#C5A46D]/20 border border-[#C5A46D]/45 shadow-inner">
              <p className="text-[10px] uppercase font-semibold tracking-wider text-[#F6E6C6] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#C5A46D]" />
                {t('sales.totalSalesIncome')}
              </p>
              <p className="text-lg sm:text-xl font-extrabold text-[#F6E6C6] mt-0.5 tabular-nums">
                {formatCurrency(totalSalesIncome)}
              </p>
            </div>
          </motion.div>

          {/* PAYMENT TRACKING */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: prefersReduced ? 0 : 0.16 }}
            className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F5] border border-[#C5A46D]/30 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#C5A46D]" />
              <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-[#0B2B20]">
                {t('sales.paymentTracking')}
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label={t('sales.paymentStatus')}
                value={form.paymentStatus}
                onChange={(e) =>
                  handlePaymentStatusChange(e.target.value as 'PAID' | 'PARTIAL' | 'PENDING')
                }
                options={[
                  { value: 'PAID', label: t('sales.paidFull') },
                  { value: 'PARTIAL', label: t('sales.partiallyPaid') },
                  { value: 'PENDING', label: t('sales.pendingLater') },
                ]}
              />

              <Input
                label={t('sales.amountReceivedLabel')}
                leftIcon={IndianRupee}
                type="number"
                step="0.01"
                min="0"
                max={totalSalesIncome || undefined}
                value={
                  form.paymentStatus === 'PAID'
                    ? String(totalSalesIncome)
                    : form.paymentStatus === 'PENDING'
                    ? '0'
                    : form.amountReceived
                }
                onChange={(e) => handleAmountReceivedChange(e.target.value)}
                placeholder={String(totalSalesIncome)}
              />

              <Select
                label={t('salaries.paymentMethod')}
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                options={[
                  { value: 'CASH', label: t('common.cash') },
                  { value: 'UPI', label: t('common.upi') },
                  { value: 'BANK_TRANSFER', label: t('common.bankTransfer') },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="px-4 py-3 rounded-xl bg-white border border-[#E2E4DC] flex items-center justify-between text-sm shadow-sm">
                <span className="text-[#5C6B62] font-medium">{t('sales.remainingReceivable')}</span>
                <strong
                  className={
                    remainingBalance > 0
                      ? 'text-red-700 text-base font-bold tabular-nums'
                      : 'text-[#176B45] text-base font-bold tabular-nums'
                  }
                >
                  {formatCurrency(remainingBalance)}
                </strong>
              </div>
              <Input
                label={t('sales.dispatchNotes')}
                leftIcon={FileText}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder={t('common.notes')}
              />
            </div>
          </motion.div>

          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-[#C5A46D]/25">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              className="bg-[#F7F5EE] text-[#26342D] border border-[#C5A46D]/45 hover:bg-[#EFECE0] hover:border-[#C5A46D]/75 hover:-translate-y-0.5 px-5 py-2.5 shadow-sm"
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={hasInvalidMuttai || ratePerKg <= 0}
              className="bg-gradient-to-r from-[#176B45] via-[#135A39] to-[#0B2B20] border border-[#C5A46D]/45 text-white hover:from-[#125537] hover:to-[#081F17] hover:scale-[1.02] hover:-translate-y-0.5 shadow-[0_10px_24px_-6px_rgba(23,107,69,0.52)] hover:shadow-[0_14px_30px_-6px_rgba(197,164,109,0.38)] px-6 py-2.5"
            >
              {t('sales.confirmAndGenerate')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* RECORD CUSTOMER PAYMENT MODAL */}
      <Modal
        isOpen={!!payModalSale}
        onClose={() => setPayModalSale(null)}
        title={t('sales.recordCustomerPayment')}
        subtitle={
          payModalSale ? `${payModalSale.invoiceNumber} — ${payModalSale.customerName}` : ''
        }
        size="sm"
        variant="luxury3d"
        headerIcon={<Wallet className="w-5 h-5" />}
      >
        {payModalSale && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            {payError && (
              <AlertBanner type="error" message={payError} onDismiss={() => setPayError('')} />
            )}
            <div className="p-4 rounded-xl bg-[#F7F5EE] border border-[#DFDCD0] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6A7870]">{t('sales.totalAmount')}:</span>
                <strong className="tabular-nums text-[#0B2B20]">
                  {formatCurrency(payModalSale.totalSaleAmount)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6A7870]">{t('sales.amountReceived')}:</span>
                <strong className="text-[#176B45] tabular-nums">
                  {formatCurrency(payModalSale.amountPaid)}
                </strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DFDCD0]">
                <span className="font-semibold text-[#0B2B20]">{t('sales.remainingReceivable')}</span>
                <strong className="text-red-700 tabular-nums">
                  {formatCurrency(payModalSale.balanceDue)}
                </strong>
              </div>
            </div>

            <Input
              label={t('sales.amountReceivedLabel')}
              leftIcon={IndianRupee}
              type="number"
              step="0.01"
              min="1"
              max={payModalSale.balanceDue}
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />

            <Select
              label={t('salaries.paymentMethod')}
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              options={[
                { value: 'CASH', label: t('common.cash') },
                { value: 'UPI', label: t('common.upi') },
                { value: 'BANK_TRANSFER', label: t('common.bankTransfer') },
              ]}
            />

            <Input
              label={t('common.notes')}
              leftIcon={FileText}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder={t('common.notes')}
            />

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#C5A46D]/25">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPayModalSale(null)}
                className="bg-[#F7F5EE] border border-[#C5A46D]/45"
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                loading={paySubmitting}
                className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/45 shadow-md"
              >
                {t('sales.savePayment')}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* PRINTABLE MUTTAI SALES INVOICE MODAL */}
      <Modal
        isOpen={!!invoice}
        onClose={() => setInvoice(null)}
        title={t('sales.invoiceModalTitle')}
        subtitle={invoice?.invoiceNumber}
        size="lg"
        variant="luxury3d"
        headerIcon={<FileDown className="w-5 h-5" />}
      >
        {invoice && (
          <div className="space-y-5 print-container">
            <div className="flex justify-between items-start border-b border-[#DFDCD0] pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#0B2B20]">{t('brand.name')}</h2>
                <p className="text-xs text-[#C5A46D] font-semibold uppercase tracking-widest">
                  {t('brand.tagline')}
                </p>
                <p className="text-xs text-[#6A7870] mt-1">
                  {t('sales.invoiceSubtitle')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase font-bold text-[#6A7870]">{t('sales.invoiceNo')}</p>
                <p className="font-mono font-bold text-[#176B45] text-base">
                  {invoice.invoiceNumber}
                </p>
                <p className="text-xs text-[#6A7870]">{formatDate(invoice.saleDate)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F7F5EE] p-4 rounded-xl border border-[#DFDCD0] text-xs">
              <div>
                <p className="text-[#6A7870] uppercase font-semibold mb-1">{t('sales.buyerDetails')}</p>
                <p className="text-sm font-bold text-[#0B2B20]">{invoice.customerName}</p>
                {invoice.customerPhone && <p className="text-[#6A7870]">{invoice.customerPhone}</p>}
              </div>
              <div className="sm:text-right">
                <p className="text-[#6A7870] uppercase font-semibold mb-1">{t('sales.saleRateMethod')}</p>
                {invoice.batchNumber && invoice.batchNumber !== '-' && (
                  <p className="font-mono font-bold text-[#176B45]">{invoice.batchNumber}</p>
                )}
                <p className="text-[#0B2B20] font-semibold">
                  {t('sales.ratePerKg')}: {formatCurrency(invoice.ratePerUnit)}/Kg
                </p>
                <p className="text-[#6A7870]">
                  {tMethod(invoice.paymentMethod)}
                </p>
              </div>
            </div>

            {/* Individual Muttai Weight Details Table */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#176B45] mb-2">
                Muttai Weight Details
              </h4>
              <div className="border border-[#DFDCD0] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#0B2B20] text-[#F7F5EE] uppercase border-b-2 border-[#C5A46D]">
                    <tr>
                      <th className="text-left px-3 py-2.5">Muttai No.</th>
                      <th className="text-right px-3 py-2.5">Gross (KG)</th>
                      <th className="text-right px-3 py-2.5">Cloth (KG)</th>
                      <th className="text-right px-3 py-2.5">Net (KG)</th>
                      <th className="text-right px-3 py-2.5">Rate Per KG</th>
                      <th className="text-right px-3 py-2.5">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECE6] bg-white">
                    {Array.isArray(invoice.muttaiItems) && invoice.muttaiItems.length > 0 ? (
                      invoice.muttaiItems.map((m: any) => {
                        const netW = Number(m.netWeightKg) > 0 ? Number(m.netWeightKg) : Number(m.weightKg) || 0;
                        const clothW = Number(m.clothWeightKg) || 0;
                        const grossW = Number(m.grossWeightKg) > 0 ? Number(m.grossWeightKg) : round2(netW + clothW);
                        return (
                          <tr key={m.id || m.muttaiNo} className="even:bg-[#F7F5EE]/50">
                            <td className="px-3 py-2 font-mono font-semibold text-[#176B45]">
                              Muttai {m.muttaiNo}
                            </td>
                            <td className="px-3 py-2 text-right font-medium tabular-nums">
                              {formatNumber(grossW)} KG
                            </td>
                            <td className="px-3 py-2 text-right text-amber-700 tabular-nums">
                              {clothW > 0 ? `-${formatNumber(clothW)} KG` : '0 KG'}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-[#176B45] tabular-nums">
                              {formatNumber(netW)} KG
                            </td>
                            <td className="px-3 py-2 text-right text-[#6A7870] tabular-nums">
                              {formatCurrency(m.ratePerKg ?? invoice.ratePerUnit)}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-[#0B2B20] tabular-nums">
                              {formatCurrency(m.amount)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="px-3 py-2.5 font-medium" colSpan={3}>
                          Processed Tobacco Leaf
                          {invoice.batchNumber && invoice.batchNumber !== '-'
                            ? ` (Batch ${invoice.batchNumber})`
                            : ''}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatNumber(invoice.quantitySold)} {invoice.quantityUnit || 'KG'}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatCurrency(invoice.ratePerUnit)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                          {formatCurrency(invoice.totalSaleAmount)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Invoice Summary */}
            <div className="border border-[#DFDCD0] rounded-xl overflow-hidden text-sm bg-white">
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6] bg-[#F7F5EE]/70">
                <span className="text-[#6A7870]">Total Muttai Count</span>
                <strong className="tabular-nums">
                  {Number(invoice.muttaiCount) || invoice.muttaiItems?.length || 0} muttai
                </strong>
              </div>
              {Number(invoice.totalClothDeduction) > 0 && (
                <>
                  <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6]">
                    <span className="text-[#6A7870]">Total Gross Weight</span>
                    <strong className="tabular-nums">
                      {formatNumber(invoice.grossWeightKg)} KG
                    </strong>
                  </div>
                  <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6] text-amber-700">
                    <span>
                      Total Cloth Deduction ({Number(invoice.muttaiCount) || invoice.muttaiItems?.length || 0} × {formatNumber(invoice.clothWeightPerMuttai || 2)} KG)
                    </span>
                    <strong className="tabular-nums">
                      -{formatNumber(invoice.totalClothDeduction)} KG
                    </strong>
                  </div>
                </>
              )}
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6]">
                <span className="text-[#6A7870]">
                  {Number(invoice.totalClothDeduction) > 0 ? 'Total Net Weight Sold' : 'Total Weight'}
                </span>
                <strong className="tabular-nums">{formatNumber(invoice.quantitySold)} KG</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#E8EFE9] font-bold text-[#0B2B20] border-b border-[#EAECE6]">
                <span>Total Sales Amount</span>
                <span className="text-base tabular-nums">{formatCurrency(invoice.totalSaleAmount)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6] text-[#176B45]">
                <span>Amount Received ({formatMethodLabel(invoice.paymentMethod)})</span>
                <strong className="tabular-nums">{formatCurrency(invoice.amountPaid)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6] text-red-700">
                <span>Balance Receivable</span>
                <strong className="tabular-nums">{formatCurrency(invoice.balanceDue)}</strong>
              </div>
              <div className="flex justify-between items-center px-4 py-2.5">
                <span className="text-[#6A7870]">Payment Status</span>
                <PaymentStatusBadge status={invoice.paymentStatus} />
              </div>
            </div>

            {invoice.notes && (
              <p className="text-xs text-[#6A7870]">
                <strong>Notes:</strong> {invoice.notes}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-[#C5A46D]/25 no-print">
              <Button
                variant="secondary"
                onClick={() => setInvoice(null)}
                className="bg-[#F7F5EE] border border-[#C5A46D]/45"
              >
                {t('common.close')}
              </Button>
              <Button
                type="button"
                variant="gold"
                loading={bilingualPdfDownloading}
                onClick={handleDownloadBilingualInvoicePdf}
              >
                <FileDown className="w-4 h-4" />
                தமிழ் / EN PDF
              </Button>
              <Button
                type="button"
                loading={pdfDownloading}
                onClick={handleDownloadInvoicePdf}
                className="bg-gradient-to-r from-[#075E54] to-[#052E24] border border-[#E5BD48]/50 shadow-md"
              >
                <FileDown className="w-4 h-4 text-[#E5BD48]" />
                {t('common.downloadPdf')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
