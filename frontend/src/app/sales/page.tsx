'use client';

import React, { useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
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
  Printer,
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
  const [sales, setSales] = useState<any[]>([]);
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
    customerName: '',
    customerPhone: '',
    saleDate: toInputDate(),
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

  // Printable Invoice Modal
  const [invoice, setInvoice] = useState<any>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.customerName = search.trim();
      if (statusFilter) params.paymentStatus = statusFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const saleRes = await api.get('/sales', { params });
      setSales(saleRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchData();
  }, [statusFilter, startDate, endDate]);

  const openCreateModal = () => {
    setFormError('');
    setMuttaiRows([createEmptyMuttaiRow()]);
    setForm({
      customerName: '',
      customerPhone: '',
      saleDate: toInputDate(),
      ratePerKg: '',
      paymentMethod: 'CASH',
      paymentStatus: 'PAID',
      amountReceived: '',
      notes: '',
    });
    setFormOpen(true);
  };

  // Muttai-wise calculations (live)
  const ratePerKg = Number(form.ratePerKg) || 0;
  const parsedWeights = muttaiRows.map((r) => round2(Number(r.weightKg) || 0));
  const totalMuttaiCount = muttaiRows.length;
  const totalWeightSold = round2(parsedWeights.reduce((sum, w) => sum + w, 0));
  const totalSalesIncome = round2(totalWeightSold * ratePerKg);
  const hasInvalidMuttai = muttaiRows.length === 0 || parsedWeights.some((w) => w <= 0);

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
    if (hasInvalidMuttai) {
      setFormError('Every muttai entry must have a valid weight greater than 0 KG.');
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
        saleDate: form.saleDate,
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        muttaiWeights: parsedWeights,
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

  return (
    <AppLayout pageTitle="Sales & Invoicing">
      <PageHeader
        title="Muttai Tobacco Sales & Invoicing"
        description="Weigh each muttai individually at the buyer's agreed per-KG rate, track payments, and generate printable invoices."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            Create Sale Invoice
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* 6 Sales Dashboard Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatCard
          title="Sales Invoices"
          value={totalInvoices}
          icon={TrendingUp}
          accent="dark"
        />
        <StatCard
          title="Total Muttai Sold"
          value={formatNumber(totalMuttaiSold)}
          icon={Package}
          accent="green"
        />
        <StatCard
          title="Total KG Sold"
          value={`${formatNumber(totalKgSold)} Kg`}
          icon={Scale}
          accent="gold"
        />
        <StatCard
          title="Total Sales Revenue"
          value={formatCurrency(totalSalesRevenue)}
          icon={IndianRupee}
          accent="dark"
        />
        <StatCard
          title="Amount Received"
          value={formatCurrency(totalAmountReceived)}
          icon={Wallet}
          accent="green"
        />
        <StatCard
          title="Pending Receivables"
          value={formatCurrency(totalReceivables)}
          icon={IndianRupee}
          accent="red"
        />
      </div>

      {/* Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              placeholder="Search buyer / customer name..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>

          <select
            aria-label="Filter Payment Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Payment Status</option>
            <option value="PAID">Paid</option>
            <option value="PARTIAL">Partially Paid</option>
            <option value="PENDING">Pending</option>
          </select>

          <input
            type="date"
            aria-label="Start Date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          />
          <input
            type="date"
            aria-label="End Date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          />

          <Button
            variant="secondary"
            onClick={() => {
              setPage(1);
              fetchData();
            }}
          >
            Filter
          </Button>

          {(search || statusFilter || startDate || endDate) && (
            <Button variant="ghost" onClick={handleResetFilters} title="Reset Filters">
              <RotateCcw className="w-4 h-4" />
            </Button>
          )}
        </div>
      </Card>

      {/* Sales Invoices Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading muttai sales invoices..." />
        ) : sales.length === 0 ? (
          <EmptyState
            title="No sales invoices yet"
            description="Click Create Sale Invoice to weigh muttai bundles, set the agreed per-KG rate, and finalize the sale."
            action={
              <Button onClick={openCreateModal}>
                <Plus className="w-4 h-4" /> Create Sale Invoice
              </Button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                  <tr>
                    <th className="text-left px-4 py-3.5 font-semibold">Invoice #</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Buyer</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Muttai</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Total Weight</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Rate / KG</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Total Amount</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Received / Due</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Status</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody
                  key={`sales-page-${currentPage}`}
                  className={`divide-y divide-[#E5E9E2] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedSales.map((s, idx) => {
                    const mCount = Number(s.muttaiCount) || s.muttaiItems?.length || 0;
                    return (
                      <tr
                        key={s.id}
                        style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                        className="jv-stagger-row hover:bg-[#F8F7F0]/60 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setInvoice(s)}
                            className="font-mono text-xs font-bold text-[#245C3A] hover:underline"
                          >
                            {s.invoiceNumber}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">
                          {formatDate(s.saleDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#202B24]">{s.customerName}</p>
                          <p className="text-xs text-[#7A857D]">
                            {formatMethodLabel(s.paymentMethod)}
                            {s.customerPhone ? ` • ${s.customerPhone}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-center font-semibold text-[#202B24]">
                          {mCount > 0 ? `${mCount} muttai` : '-'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-medium">
                          {formatNumber(s.quantitySold)} {s.quantityUnit || 'Kg'}
                        </td>
                        <td className="px-4 py-3.5 text-right text-[#7A857D]">
                          {formatCurrency(s.ratePerUnit)}/Kg
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-[#173F2A]">
                          {formatCurrency(s.totalSaleAmount)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <p className="text-xs font-semibold text-emerald-700">
                            Rcvd: {formatCurrency(s.amountPaid)}
                          </p>
                          {Number(s.balanceDue) > 0 && (
                            <p className="text-xs font-bold text-red-700">
                              Due: {formatCurrency(s.balanceDue)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <PaymentStatusBadge status={s.paymentStatus} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setInvoice(s)}
                              title="View & Print Invoice"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View Invoice
                            </Button>
                            {Number(s.balanceDue) > 0 && (
                              <Button
                                size="sm"
                                variant="gold"
                                onClick={() => openRecordPaymentModal(s)}
                                title="Record Customer Payment"
                              >
                                Pay
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDelete(s)}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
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

      {/* CREATE MUTTAI SALE INVOICE MODAL */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Create Muttai Sale Invoice"
        subtitle="Enter buyer details, agreed price per KG, and individual muttai weights."
        size="xl"
      >
        <form onSubmit={handleCreate} className="space-y-5">
          {formError && (
            <AlertBanner type="error" message={formError} onDismiss={() => setFormError('')} />
          )}

          {/* Buyer & Rate Details (No Batch Selection Needed) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Input
              label="Buyer / Customer Name"
              required
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              placeholder="e.g. Ravi Traders"
            />
            <Input
              label="Buyer Phone Number (Optional)"
              value={form.customerPhone}
              onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              placeholder="+91 ..."
            />
            <Input
              label="Sale Date"
              type="date"
              required
              value={form.saleDate}
              onChange={(e) => setForm({ ...form, saleDate: e.target.value })}
            />
            <Input
              label="Agreed Price Per KG (₹)"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.ratePerKg}
              onChange={(e) => setForm((prev) => ({ ...prev, ratePerKg: e.target.value }))}
              placeholder="e.g. 120"
            />
          </div>

          {/* MUTTAI WEIGHT DETAILS SECTION */}
          <div className="border border-[#E5E9E2] rounded-xl overflow-hidden bg-white">
            <div className="px-4 py-3 bg-[#F8F7F0] border-b border-[#E5E9E2] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#173F2A]">Muttai Weight Details</h3>
                <p className="text-xs text-[#7A857D]">
                  Enter each muttai weight in KG (decimals allowed, e.g. 75.5). Press Enter or click + Add Muttai.
                </p>
              </div>
              <Button type="button" size="sm" onClick={handleAddMuttai}>
                <Plus className="w-3.5 h-3.5" />
                Add Muttai
              </Button>
            </div>

            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8F7F0]/70 text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2] sticky top-0">
                  <tr>
                    <th className="text-left px-4 py-2.5 w-24">Muttai No.</th>
                    <th className="text-left px-4 py-2.5">Weight (KG)</th>
                    <th className="text-right px-4 py-2.5">Rate per KG</th>
                    <th className="text-right px-4 py-2.5">Amount</th>
                    <th className="text-center px-3 py-2.5 w-20">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E9E2]">
                  {muttaiRows.map((row, idx) => {
                    const weight = round2(Number(row.weightKg) || 0);
                    const rowAmount = round2(weight * ratePerKg);
                    return (
                      <tr key={row.id} className="hover:bg-[#F8F7F0]/40">
                        <td className="px-4 py-2 font-mono font-bold text-[#245C3A]">
                          Muttai #{idx + 1}
                        </td>
                        <td className="px-4 py-2">
                          <input
                            ref={(el) => {
                              muttaiInputRefs.current[row.id] = el;
                            }}
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            value={row.weightKg}
                            onChange={(e) => handleMuttaiWeightChange(row.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddMuttai();
                              }
                            }}
                            placeholder="e.g. 75.5"
                            className="w-full max-w-[180px] px-3 py-1.5 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
                          />
                        </td>
                        <td className="px-4 py-2 text-right text-[#7A857D]">
                          {ratePerKg > 0 ? formatCurrency(ratePerKg) : '₹0'}
                        </td>
                        <td className="px-4 py-2 text-right font-bold text-[#202B24]">
                          {formatCurrency(rowAmount)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            disabled={muttaiRows.length <= 1}
                            onClick={() => handleRemoveMuttai(row.id)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none"
                            title="Remove Muttai"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* LIVE SALES SUMMARY */}
          <div className="p-4 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[11px] uppercase font-semibold text-[#7A857D]">Total Muttai Count</p>
              <p className="text-lg font-bold text-[#173F2A]">{totalMuttaiCount}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase font-semibold text-[#7A857D]">Total Weight Sold</p>
              <p className="text-lg font-bold text-[#173F2A]">
                {formatNumber(totalWeightSold)} KG
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase font-semibold text-[#7A857D]">Rate Per KG</p>
              <p className="text-lg font-bold text-[#173F2A]">{formatCurrency(ratePerKg)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase font-semibold text-[#7A857D]">Total Sales Income</p>
              <p className="text-xl font-bold text-[#245C3A]">{formatCurrency(totalSalesIncome)}</p>
            </div>
          </div>

          {/* PAYMENT TRACKING */}
          <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
              Payment Tracking
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="Payment Status"
                value={form.paymentStatus}
                onChange={(e) =>
                  handlePaymentStatusChange(e.target.value as 'PAID' | 'PARTIAL' | 'PENDING')
                }
                options={[
                  { value: 'PAID', label: 'Paid (Full)' },
                  { value: 'PARTIAL', label: 'Partially Paid' },
                  { value: 'PENDING', label: 'Pending (Pay Later)' },
                ]}
              />

              <Input
                label="Amount Received (₹)"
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
                label="Payment Method"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                options={[
                  { value: 'CASH', label: 'Cash' },
                  { value: 'UPI', label: 'UPI' },
                  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="p-3 rounded-lg bg-white border border-[#E5E9E2] flex items-center justify-between text-sm">
                <span className="text-[#7A857D] font-medium">Remaining Receivable Balance:</span>
                <strong className={remainingBalance > 0 ? 'text-red-700 text-base' : 'text-emerald-700 text-base'}>
                  {formatCurrency(remainingBalance)}
                </strong>
              </div>
              <Input
                label="Dispatch / Notes (Optional)"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Vehicle #, delivery notes..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={hasInvalidMuttai || ratePerKg <= 0}
            >
              Confirm Sale &amp; Generate Invoice
            </Button>
          </div>
        </form>
      </Modal>

      {/* RECORD CUSTOMER PAYMENT MODAL */}
      <Modal
        isOpen={!!payModalSale}
        onClose={() => setPayModalSale(null)}
        title="Record Customer Payment"
        subtitle={
          payModalSale ? `${payModalSale.invoiceNumber} — ${payModalSale.customerName}` : ''
        }
        size="sm"
      >
        {payModalSale && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            {payError && (
              <AlertBanner type="error" message={payError} onDismiss={() => setPayError('')} />
            )}
            <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Total Invoice Amount:</span>
                <strong>{formatCurrency(payModalSale.totalSaleAmount)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Already Received:</span>
                <strong className="text-emerald-700">{formatCurrency(payModalSale.amountPaid)}</strong>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-[#E5E9E2]">
                <span className="font-semibold text-[#202B24]">Remaining Receivable:</span>
                <strong className="text-red-700">{formatCurrency(payModalSale.balanceDue)}</strong>
              </div>
            </div>

            <Input
              label="Amount Received Now (₹)"
              type="number"
              step="0.01"
              min="1"
              max={payModalSale.balanceDue}
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />

            <Select
              label="Payment Method"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              options={[
                { value: 'CASH', label: 'Cash' },
                { value: 'UPI', label: 'UPI' },
                { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
              ]}
            />

            <Input
              label="Notes (Optional)"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Reference #, cheque or UPI note..."
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E2]">
              <Button type="button" variant="secondary" onClick={() => setPayModalSale(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={paySubmitting}>
                Save Payment
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* PRINTABLE MUTTAI SALES INVOICE MODAL */}
      <Modal
        isOpen={!!invoice}
        onClose={() => setInvoice(null)}
        title="Muttai Tobacco Sales Invoice"
        subtitle={invoice?.invoiceNumber}
        size="lg"
      >
        {invoice && (
          <div className="space-y-5 print-container">
            <div className="flex justify-between items-start border-b border-[#E5E9E2] pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#173F2A]">J&amp;V AGRO INDUSTRIES</h2>
                <p className="text-xs text-[#D4A84B] font-semibold uppercase tracking-widest">
                  Rooted in Tradition. Built on Trust.
                </p>
                <p className="text-xs text-[#7A857D] mt-1">
                  Wholesale Tobacco Sales &amp; Muttai Invoice
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase font-bold text-[#7A857D]">Invoice #</p>
                <p className="font-mono font-bold text-[#245C3A] text-base">
                  {invoice.invoiceNumber}
                </p>
                <p className="text-xs text-[#7A857D]">{formatDate(invoice.saleDate)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8F7F0] p-3.5 rounded-xl border border-[#E5E9E2] text-xs">
              <div>
                <p className="text-[#7A857D] uppercase font-semibold mb-1">Buyer Details</p>
                <p className="text-sm font-bold text-[#202B24]">{invoice.customerName}</p>
                {invoice.customerPhone && <p className="text-[#7A857D]">{invoice.customerPhone}</p>}
              </div>
              <div className="sm:text-right">
                <p className="text-[#7A857D] uppercase font-semibold mb-1">Sale Rate &amp; Method</p>
                {invoice.batchNumber && invoice.batchNumber !== '-' && (
                  <p className="font-mono font-bold text-[#245C3A]">{invoice.batchNumber}</p>
                )}
                <p className="text-[#202B24] font-semibold">
                  Rate Per KG: {formatCurrency(invoice.ratePerUnit)}/Kg
                </p>
                <p className="text-[#7A857D]">
                  Payment: {formatMethodLabel(invoice.paymentMethod)}
                </p>
              </div>
            </div>

            {/* Individual Muttai Weight Details Table */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#245C3A] mb-2">
                Muttai Weight Details
              </h4>
              <div className="border border-[#E5E9E2] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                    <tr>
                      <th className="text-left px-3.5 py-2.5">Muttai No.</th>
                      <th className="text-right px-3.5 py-2.5">Weight (KG)</th>
                      <th className="text-right px-3.5 py-2.5">Rate Per KG</th>
                      <th className="text-right px-3.5 py-2.5">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E9E2]">
                    {Array.isArray(invoice.muttaiItems) && invoice.muttaiItems.length > 0 ? (
                      invoice.muttaiItems.map((m: any) => (
                        <tr key={m.id || m.muttaiNo}>
                          <td className="px-3.5 py-2 font-mono font-semibold text-[#245C3A]">
                            Muttai {m.muttaiNo}
                          </td>
                          <td className="px-3.5 py-2 text-right font-medium">
                            {formatNumber(m.weightKg)} KG
                          </td>
                          <td className="px-3.5 py-2 text-right text-[#7A857D]">
                            {formatCurrency(m.ratePerKg ?? invoice.ratePerUnit)}
                          </td>
                          <td className="px-3.5 py-2 text-right font-bold text-[#202B24]">
                            {formatCurrency(m.amount)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="px-3.5 py-2.5 font-medium">
                          Processed Tobacco Leaf
                          {invoice.batchNumber && invoice.batchNumber !== '-'
                            ? ` (Batch ${invoice.batchNumber})`
                            : ''}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          {formatNumber(invoice.quantitySold)} {invoice.quantityUnit || 'KG'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          {formatCurrency(invoice.ratePerUnit)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold">
                          {formatCurrency(invoice.totalSaleAmount)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Invoice Summary */}
            <div className="border border-[#E5E9E2] rounded-xl overflow-hidden text-sm">
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] bg-[#F8F7F0]/60">
                <span className="text-[#7A857D]">Total Muttai Count</span>
                <strong>
                  {Number(invoice.muttaiCount) || invoice.muttaiItems?.length || 0} muttai
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2]">
                <span className="text-[#7A857D]">Total Weight</span>
                <strong>{formatNumber(invoice.quantitySold)} KG</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#245C3A]/10 font-bold text-[#173F2A] border-b border-[#E5E9E2]">
                <span>Total Sales Amount</span>
                <span className="text-base">{formatCurrency(invoice.totalSaleAmount)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-emerald-700">
                <span>Amount Received ({formatMethodLabel(invoice.paymentMethod)})</span>
                <strong>{formatCurrency(invoice.amountPaid)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-red-700">
                <span>Balance Receivable</span>
                <strong>{formatCurrency(invoice.balanceDue)}</strong>
              </div>
              <div className="flex justify-between items-center px-4 py-2.5">
                <span className="text-[#7A857D]">Payment Status</span>
                <PaymentStatusBadge status={invoice.paymentStatus} />
              </div>
            </div>

            {invoice.notes && (
              <p className="text-xs text-[#7A857D]">
                <strong>Notes:</strong> {invoice.notes}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setInvoice(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Invoice
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
