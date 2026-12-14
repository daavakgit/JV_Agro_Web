'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  PageHeader,
  Button,
  Input,
  Select,
  Textarea,
  Modal,
  LoadingState,
  EmptyState,
  AlertBanner,
  Badge,
  PaymentStatusBadge,
  StatCard,
  TablePagination,
} from '@/components/ui';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Archive,
  ShoppingBag,
  Scale,
  IndianRupee,
  Wallet,
  X,
  Calendar,
  Truck,
  Users,
  Receipt,
  MapPin,
  FileText,
  Sparkles,
} from 'lucide-react';

const PURCHASES_PAGE_SIZE = 10;

interface MuttaiWeightRow {
  id: string;
  weightKg: string;
}

let muttaiRowSeq = 0;
const createMuttaiRow = (weightKg = ''): MuttaiWeightRow => ({
  id: `pur-muttai-${Date.now()}-${++muttaiRowSeq}`,
  weightKg,
});

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export default function PurchasesPage() {
  const prefersReduced = useReducedMotion();
  const [purchases, setPurchases] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Add / Edit Purchase Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [muttaiRows, setMuttaiRows] = useState<MuttaiWeightRow[]>([createMuttaiRow()]);
  const [pendingFocusMuttaiId, setPendingFocusMuttaiId] = useState<string | null>(null);
  const muttaiInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [form, setForm] = useState({
    farmerId: '',
    purchaseDate: toInputDate(),
    quantityUnit: 'Kg',
    ratePerUnit: '',
    truckRent: '0',
    labourCost: '0',
    otherExpenses: '0',
    amountPaid: '0',
    warehouseLocation: 'Warehouse-A',
    notes: '',
  });

  // View / Payment / Delete-Archive Modal
  const [viewing, setViewing] = useState<any>(null);
  const [payModal, setPayModal] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [actionModal, setActionModal] = useState<{
    mode: 'delete' | 'archive' | 'blocked';
    purchase: any;
    reason: string;
    errorMsg: string;
  } | null>(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (statusFilter) params.paymentStatus = statusFilter;
      if (showArchived) params.includeArchived = true;
      const [purRes, farmRes] = await Promise.all([
        api.get('/purchases', { params }),
        api.get('/farmers'),
      ]);
      setPurchases(purRes.data.data || []);
      setFarmers(farmRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter, showArchived]);

  const resetForm = () => {
    setEditing(null);
    setMuttaiRows([createMuttaiRow()]);
    setPendingFocusMuttaiId(null);
    setForm({
      farmerId: '',
      purchaseDate: toInputDate(),
      quantityUnit: 'Kg',
      ratePerUnit: '',
      truckRent: '0',
      labourCost: '0',
      otherExpenses: '0',
      amountPaid: '0',
      warehouseLocation: 'Warehouse-A',
      notes: '',
    });
  };

  useEffect(() => {
    if (!pendingFocusMuttaiId) return;
    const inputEl = muttaiInputRefs.current[pendingFocusMuttaiId];
    if (inputEl) {
      inputEl.focus();
      inputEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setPendingFocusMuttaiId(null);
    }
  }, [muttaiRows, pendingFocusMuttaiId]);

  const handleAddMuttai = () => {
    const nextRow = createMuttaiRow();
    setMuttaiRows((prev) => [...prev, nextRow]);
    setPendingFocusMuttaiId(nextRow.id);
  };

  const handleRemoveMuttai = (rowId: string) => {
    setMuttaiRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== rowId)));
  };

  const handleMuttaiWeightChange = (rowId: string, weightKg: string) => {
    setMuttaiRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, weightKg } : r))
    );
  };

  const openAdd = () => {
    setError('');
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (p: any) => {
    setError('');
    setEditing(p);
    const linkedWarehouse =
      p.batches && p.batches.length > 0 ? p.batches[0].warehouseLocation : 'Warehouse-A';
    const existingMuttai = Array.isArray(p.muttaiItems) ? p.muttaiItems : [];
    setMuttaiRows(
      existingMuttai.length > 0
        ? existingMuttai.map((item: any) => createMuttaiRow(String(item.weightKg ?? '')))
        : [createMuttaiRow(p.tobaccoQuantity ? String(p.tobaccoQuantity) : '')]
    );
    setPendingFocusMuttaiId(null);
    setForm({
      farmerId: p.farmerId || '',
      purchaseDate: p.purchaseDate ? toInputDate(p.purchaseDate) : toInputDate(),
      quantityUnit: p.quantityUnit || 'Kg',
      ratePerUnit: String(p.ratePerUnit ?? ''),
      truckRent: String(p.truckRent ?? 0),
      labourCost: String(p.labourCost ?? p.transportCost ?? 0),
      otherExpenses: String(p.otherExpenses ?? 0),
      amountPaid: String(p.amountPaid ?? 0),
      warehouseLocation: linkedWarehouse || 'Warehouse-A',
      notes: p.notes || '',
    });
    setFormOpen(true);
  };

  // Live Muttai & Financial Calculations
  // Farmer Cost = Total Muttai Quantity * Rate Per Unit (Truck Rent, Labour Cost, Other Expenses are tracked separately)
  const parsedMuttaiWeights = muttaiRows.map((row) => round2(Number(row.weightKg) || 0));
  const totalMuttaiCount = muttaiRows.length;
  const qty = round2(parsedMuttaiWeights.reduce((sum, w) => sum + (w > 0 ? w : 0), 0));
  const hasInvalidMuttai = muttaiRows.length === 0 || parsedMuttaiWeights.some((w) => w <= 0);
  const rate = Number(form.ratePerUnit) || 0;
  const truck = Number(form.truckRent) || 0;
  const labour = Number(form.labourCost) || 0;
  const other = Number(form.otherExpenses) || 0;
  const purchaseAmount = round2(qty * rate);
  const extraExpensesTotal = round2(truck + labour + other);
  const totalPurchaseCost = round2(purchaseAmount + extraExpensesTotal);
  const paid = Number(form.amountPaid) || 0;
  const remaining = Math.max(0, round2(purchaseAmount - paid));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.farmerId) {
      setError('Please select a registered farmer.');
      return;
    }
    if (hasInvalidMuttai) {
      setError('Every muttai entry must have a valid weight greater than 0 kg.');
      return;
    }
    if (rate <= 0) {
      setError('Please enter a valid Rate Per Unit greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        farmerId: form.farmerId,
        purchaseDate: form.purchaseDate,
        muttaiWeights: parsedMuttaiWeights.map((weightKg, idx) => ({
          muttaiNo: idx + 1,
          weightKg,
        })),
        tobaccoQuantity: qty,
        quantityUnit: form.quantityUnit,
        ratePerUnit: rate,
        truckRent: Number(form.truckRent || 0),
        labourCost: Number(form.labourCost || 0),
        otherExpenses: Number(form.otherExpenses || 0),
        amountPaid: Number(form.amountPaid || 0),
        warehouseLocation: form.warehouseLocation,
        notes: form.notes,
      };

      if (editing) {
        await api.put(`/purchases/${editing.id}`, payload);
        setSuccess(`Purchase ${editing.purchaseNumber} updated successfully.`);
      } else {
        await api.post('/purchases', payload);
        setSuccess('Tobacco purchase recorded and Inventory Batch automatically created.');
      }

      setFormOpen(false);
      resetForm();
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openPayBalanceModal = (p: any) => {
    const farmerCost = Number(p.purchaseAmount) || 0;
    const paidSoFar = Number(p.amountPaid) || 0;
    const balance = Math.max(0, Math.round((farmerCost - paidSoFar) * 100) / 100);
    setError('');
    setPayModal({ ...p, remainingPayment: balance });
    setPayAmount(balance > 0 ? String(balance) : '');
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    const farmerCost = Number(payModal.purchaseAmount) || 0;
    const currentPaid = Number(payModal.amountPaid) || 0;
    const currentBalance = Math.max(0, Math.round((farmerCost - currentPaid) * 100) / 100);
    const payVal = Math.round((Number(payAmount) || 0) * 100) / 100;

    if (payVal <= 0 || payVal > currentBalance) {
      setError(
        `Payment amount must be between ₹1 and remaining farmer balance (${formatCurrency(currentBalance)}).`
      );
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const newTotalPaid = Math.round((currentPaid + payVal) * 100) / 100;
      const newStatus =
        newTotalPaid >= farmerCost ? 'PAID' : newTotalPaid > 0 ? 'PARTIAL' : 'PENDING';
      const newRemaining = Math.max(0, Math.round((farmerCost - newTotalPaid) * 100) / 100);

      const res = await api.put(`/purchases/${payModal.id}`, {
        amountPaid: newTotalPaid,
        remainingPayment: newRemaining,
        paymentStatus: newStatus,
      });
      const updatedPurchase = res.data.data;
      setSuccess(
        `Paid ${formatCurrency(payVal)} to ${payModal.farmerName}. Remaining farmer balance: ${formatCurrency(newRemaining)}.`
      );
      setPayModal(null);
      setPayAmount('');
      if (viewing && viewing.id === payModal.id && updatedPurchase) {
        setViewing(updatedPurchase);
      }
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteConfirmation = (p: any) => {
    setError('');
    setActionModal({
      mode: p.hasProcessingRecords ? 'blocked' : 'delete',
      purchase: p,
      reason: 'Archived due to existing processing records',
      errorMsg: p.hasProcessingRecords
        ? 'This batch has processing records and cannot be deleted. You can archive this batch instead.'
        : '',
    });
  };

  const openArchiveConfirmation = (p: any) => {
    setError('');
    setActionModal({
      mode: 'archive',
      purchase: p,
      reason: '',
      errorMsg: '',
    });
  };

  const handleConfirmDelete = async () => {
    if (!actionModal) return;
    setActionSubmitting(true);
    try {
      await api.delete(`/purchases/${actionModal.purchase.id}`);
      setSuccess(`Purchase ${actionModal.purchase.purchaseNumber} and unused batch deleted.`);
      setActionModal(null);
      fetchData();
    } catch (err: any) {
      const msg = getErrorMessage(err);
      setError(msg);
      if (err?.response?.status === 409) {
        setActionModal((prev) =>
          prev ? { ...prev, mode: 'blocked', errorMsg: msg } : null
        );
      } else {
        setActionModal((prev) => (prev ? { ...prev, errorMsg: msg } : null));
      }
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleConfirmArchive = async () => {
    if (!actionModal) return;
    setActionSubmitting(true);
    try {
      await api.post(`/purchases/${actionModal.purchase.id}/archive`, {
        reason: actionModal.reason || undefined,
      });
      setSuccess(
        `Purchase ${actionModal.purchase.purchaseNumber} and linked inventory batch archived. Processing history and financial records preserved.`
      );
      setActionModal(null);
      fetchData();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      setActionModal((prev) => (prev ? { ...prev, errorMsg: msg } : null));
    } finally {
      setActionSubmitting(false);
    }
  };

  const totalQty = purchases.reduce((s, p) => s + (Number(p.tobaccoQuantity) || 0), 0);
  const totalFarmerCost = purchases.reduce((s, p) => s + (Number(p.purchaseAmount) || 0), 0);
  const totalExtraExpenses = purchases.reduce(
    (s, p) =>
      s +
      (Number(p.truckRent) || 0) +
      (Number(p.labourCost ?? p.transportCost) || 0) +
      (Number(p.otherExpenses) || 0),
    0
  );
  const totalPending = purchases.reduce(
    (s, p) => s + Math.max(0, (Number(p.purchaseAmount) || 0) - (Number(p.amountPaid) || 0)),
    0
  );
  const totalPages = Math.max(1, Math.ceil(purchases.length / PURCHASES_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedPurchases = purchases.slice(
    (currentPage - 1) * PURCHASES_PAGE_SIZE,
    currentPage * PURCHASES_PAGE_SIZE
  );

  const cardReveal = (idx: number) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 18, rotateX: 6 },
          animate: { opacity: 1, y: 0, rotateX: 0 },
          transition: { duration: 0.36, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] as const },
          whileHover: { y: -4, scale: 1.015 },
        };

  return (
    <AppLayout pageTitle="Tobacco Purchases">
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
      >
        <PageHeader
          title="Tobacco Leaf Procurement"
          description="Record farmer leaf purchases separately from truck rent, labour cost, and other overheads."
          actions={
            <Button
              onClick={openAdd}
              className="shadow-[0_10px_24px_-8px_rgba(11,43,32,0.45)] hover:-translate-y-0.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              Record Purchase
            </Button>
          }
        />
      </motion.div>

      {error && !formOpen && !payModal && (
        <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      )}
      {success && (
        <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />
      )}

      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6"
        style={{ perspective: 1200 }}
      >
        <motion.div {...cardReveal(0)}>
          <StatCard
            title="Purchase Entries"
            value={purchases.length}
            numericValue={purchases.length}
            formatter={(v) => String(Math.round(v))}
            subtitle={`${formatNumber(totalQty)} Kg procured`}
            icon={ShoppingBag}
            accent="green"
            variant="emerald"
            showSparkline
          />
        </motion.div>
        <motion.div {...cardReveal(1)}>
          <StatCard
            title="Farmer Leaf Cost"
            value={formatCurrency(totalFarmerCost)}
            numericValue={totalFarmerCost}
            formatter={formatCurrency}
            subtitle="Payable to farmers"
            icon={Scale}
            accent="gold"
            variant="gold"
            showSparkline
          />
        </motion.div>
        <motion.div {...cardReveal(2)}>
          <StatCard
            title="Truck, Labour & Other"
            value={formatCurrency(totalExtraExpenses)}
            numericValue={totalExtraExpenses}
            formatter={formatCurrency}
            subtitle="Tracked separately"
            icon={Truck}
            accent="dark"
            variant="deep-emerald"
            showSparkline
          />
        </motion.div>
        <motion.div {...cardReveal(3)}>
          <StatCard
            title="Pending Farmer Dues"
            value={formatCurrency(totalPending)}
            numericValue={totalPending}
            formatter={formatCurrency}
            subtitle="Farmer leaf balance"
            icon={IndianRupee}
            accent="red"
            variant={totalPending > 0 ? 'deep-emerald' : 'emerald'}
            showSparkline
          />
        </motion.div>
      </div>

      {/* Filters */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: prefersReduced ? 0 : 0.14 }}
      >
        <Card className="p-4 mb-6 border-[#DFDCD0] shadow-[0_10px_28px_-14px_rgba(11,43,32,0.16)] bg-gradient-to-r from-white via-[#FAFBF8] to-[#F7F5EE]/70">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 group">
              <Search className="w-4 h-4 text-[#7A857D] group-focus-within:text-[#176B45] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchData()}
                placeholder="Search purchase # or farmer name..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D]/80 focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 focus:shadow-[0_8px_20px_-8px_rgba(197,164,109,0.4)] transition-all"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all"
            >
              <option value="">All Payment Status</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partial</option>
              <option value="PENDING">Pending</option>
            </select>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C6B62] cursor-pointer px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#E2E4DC] hover:border-[#176B45]/35 transition-colors">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-[#E2E4DC] text-[#176B45]"
              />
              Show Archived
            </label>
            <Button variant="gold" onClick={fetchData} className="shadow-sm hover:-translate-y-0.5 transition-all">
              Filter
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Table */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: prefersReduced ? 0 : 0.2 }}
      >
      <Card className="overflow-hidden border-[#DFDCD0] shadow-[0_18px_40px_-18px_rgba(11,43,32,0.22)]">
        {loading ? (
          <LoadingState message="Loading tobacco purchases..." />
        ) : purchases.length === 0 ? (
          <EmptyState
            title="No purchases found"
            description="Record a tobacco leaf purchase from a registered farmer."
            action={
              <Button onClick={openAdd}>
                <Plus className="w-4 h-4" /> Record Purchase
              </Button>
            }
          />
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gradient-to-r from-[#0B2B20] via-[#10382A] to-[#0B2B20] text-[11px] uppercase tracking-[0.07em] text-[#E8EFE9]/90 border-b-2 border-[#C5A46D]">
                <tr>
                  <th className="text-left px-3.5 py-4 font-semibold">Ref #</th>
                  <th className="text-left px-3.5 py-4 font-semibold">Date</th>
                  <th className="text-left px-3.5 py-4 font-semibold">Farmer</th>
                  <th className="text-right px-3.5 py-4 font-semibold">Quantity</th>
                  <th className="text-right px-3.5 py-4 font-semibold">Rate</th>
                  <th className="text-right px-3.5 py-4 font-semibold">Farmer Cost</th>
                  <th className="text-right px-3.5 py-4 font-semibold">Truck Rent</th>
                  <th className="text-right px-3.5 py-4 font-semibold">Labour Cost</th>
                  <th className="text-right px-3.5 py-4 font-semibold">Other Exp.</th>
                  <th className="text-right px-3.5 py-4 font-semibold">Farmer Balance</th>
                  <th className="text-center px-3.5 py-4 font-semibold">Status</th>
                  <th className="text-center px-3.5 py-4 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody
                key={`purchases-page-${currentPage}`}
                className={`divide-y divide-[#EAECE6] bg-white ${
                  pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                }`}
              >
                {paginatedPurchases.map((p, idx) => {
                  const farmerCost = Number(p.purchaseAmount) || 0;
                  const farmerBalance = Math.max(0, farmerCost - (Number(p.amountPaid) || 0));
                  const labourVal = Number(p.labourCost ?? p.transportCost ?? 0);
                  const initial = (p.farmerName || '?').charAt(0).toUpperCase();
                  return (
                    <tr
                      key={p.id}
                      style={{ '--row-delay': `${idx * 24}ms` } as React.CSSProperties}
                      className="jv-stagger-row bg-white even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/60 transition-all duration-200"
                    >
                      <td className="px-3.5 py-3.5 font-mono text-xs font-bold text-[#176B45] whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#E8EFE9] text-[#0B2B20] border border-[#176B45]/15">
                          {p.purchaseNumber}
                        </span>
                        {p.isArchived && (
                          <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-sans text-[10px]">
                            Archived
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 text-[#5C6B62] whitespace-nowrap">
                        {formatDate(p.purchaseDate)}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#0B2B20] to-[#176B45] text-[#F7E8C8] text-xs font-bold flex items-center justify-center shadow-sm shrink-0">
                            {initial}
                          </span>
                          <span className="font-semibold text-[#0B2B20]">{p.farmerName}</span>
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                        <div className="font-semibold text-[#0B2B20] tabular-nums">
                          {formatNumber(p.tobaccoQuantity)} {p.quantityUnit}
                        </div>
                        {Number(p.muttaiCount) > 0 && (
                          <div className="text-[11px] font-medium text-[#176B45]">
                            {p.muttaiCount} muttai
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#5C6B62] tabular-nums whitespace-nowrap">
                        {formatCurrency(p.ratePerUnit)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right font-bold text-[#0B2B20] tabular-nums whitespace-nowrap">
                        {formatCurrency(farmerCost)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#5C6B62] tabular-nums whitespace-nowrap">
                        {formatCurrency(p.truckRent || 0)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#5C6B62] tabular-nums whitespace-nowrap">
                        {formatCurrency(labourVal)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#5C6B62] tabular-nums whitespace-nowrap">
                        {formatCurrency(p.otherExpenses || 0)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                        {farmerBalance > 0 ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200 tabular-nums">
                            {formatCurrency(farmerBalance)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            ₹0
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 text-center">
                        <PaymentStatusBadge status={p.paymentStatus} />
                      </td>
                      <td className="px-3.5 py-3.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setViewing(p)}
                            className="p-2 rounded-xl bg-[#E8EFE9]/70 text-[#176B45] hover:bg-[#176B45] hover:text-white hover:scale-105 active:scale-95 transition-all"
                            title="View Breakdown"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEdit(p)}
                            className="p-2 rounded-xl bg-[#F7F5EE] text-[#8E6C32] hover:bg-[#C5A46D] hover:text-white hover:scale-105 active:scale-95 transition-all"
                            title="Edit Purchase"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {farmerBalance > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openPayBalanceModal(p)}
                              title="Pay Remaining Farmer Balance Due"
                              className="hover:-translate-y-0.5 transition-all"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              Pay Due
                            </Button>
                          )}
                          {!p.isArchived && (
                            <>
                              <button
                                onClick={() => openArchiveConfirmation(p)}
                                className="p-2 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white hover:scale-105 active:scale-95 transition-all"
                                title="Archive Purchase & Batch"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openDeleteConfirmation(p)}
                                className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white hover:scale-105 active:scale-95 transition-all"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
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
            totalItems={purchases.length}
            pageSize={PURCHASES_PAGE_SIZE}
            itemLabel="purchases"
            onPageChange={(nextPage, direction) => {
              setPageDirection(direction);
              setPage(nextPage);
            }}
          />
          </>
        )}
      </Card>
      </motion.div>

      {/* Add / Edit Purchase Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          resetForm();
        }}
        title={
          editing
            ? `Edit Tobacco Purchase — ${editing.purchaseNumber}`
            : 'Record New Tobacco Purchase'
        }
        subtitle={
          editing
            ? 'Updates purchase costs, farmer balance, and linked warehouse batch'
            : 'Creates an inventory batch automatically upon submission'
        }
        headerIcon={<ShoppingBag className="w-5 h-5" />}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Select Farmer"
              required
              placeholder="-- Choose Registered Farmer --"
              value={form.farmerId}
              onChange={(e) => setForm({ ...form, farmerId: e.target.value })}
              options={farmers.map((f) => ({
                value: f.id,
                label: `${f.name} (${f.village})`,
              }))}
            />
            <Input
              label="Purchase Date"
              type="date"
              required
              leftIcon={Calendar}
              value={form.purchaseDate}
              onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
            />
          </div>

          {/* Individual Muttai Weight Entry (replaces manual Tobacco Quantity input) */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className="rounded-2xl border border-[#DFDCD0] overflow-hidden bg-white shadow-[0_10px_28px_-12px_rgba(11,43,32,0.16)]"
          >
            <div className="px-4 py-3 bg-gradient-to-r from-[#0B2B20] via-[#10382A] to-[#0B2B20] border-b-2 border-[#C5A46D]/75 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[#C5A46D]" />
                  Individual Muttai Weight Entry
                </h3>
                <p className="text-[11px] text-[#E8EFE9]/80 mt-0.5">
                  Enter each muttai weight ({form.quantityUnit.toLowerCase()}). Totals calculate automatically. Press Enter or click + Add Muttai.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="gold"
                onClick={handleAddMuttai}
                className="shadow-[0_6px_16px_-4px_rgba(197,164,109,0.45)] hover:-translate-y-0.5 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Muttai
              </Button>
            </div>

            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-[#F7F5EE] text-[11px] uppercase tracking-wider text-[#5C6B62] border-b border-[#E4E7DF] sticky top-0 z-10">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold w-32">Muttai Number</th>
                    <th className="text-left px-4 py-2.5 font-semibold">
                      Weight ({form.quantityUnit.toLowerCase()}) *
                    </th>
                    <th className="text-center px-4 py-2.5 font-semibold w-24">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE6] bg-white">
                  <AnimatePresence initial={false}>
                    {muttaiRows.map((row, idx) => (
                      <motion.tr
                        key={row.id}
                        initial={prefersReduced ? false : { opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                        transition={{ duration: 0.18 }}
                        className="bg-white even:bg-[#F7F5EE]/45 hover:bg-[#E8EFE9]/55 transition-colors"
                      >
                        <td className="px-4 py-2">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#E8EFE9] text-[#176B45] font-mono text-xs font-bold border border-[#176B45]/15">
                            Muttai #{idx + 1}
                          </span>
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
                            placeholder="e.g. 45"
                            className="w-full max-w-[220px] px-3.5 py-1.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] font-semibold tabular-nums placeholder:text-[#7A857D]/70 placeholder:font-normal focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 focus:shadow-[0_6px_16px_-6px_rgba(197,164,109,0.45)] transition-all duration-200"
                          />
                        </td>
                        <td className="px-4 py-2 text-center">
                          <button
                            type="button"
                            disabled={muttaiRows.length <= 1}
                            onClick={() => handleRemoveMuttai(row.id)}
                            className="p-1.5 rounded-xl text-red-600 bg-red-50/70 hover:bg-red-600 hover:text-white hover:scale-105 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all duration-150"
                            title={`Remove Muttai #${idx + 1}`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 bg-gradient-to-r from-[#F7F5EE] via-[#FAF9F5] to-[#E8EFE9]/60 border-t border-[#E4E7DF] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#5C6B62] font-semibold uppercase tracking-wider text-[11px]">
                  Total Muttai Count:
                </span>
                <span className="px-3 py-1 rounded-lg bg-white border border-[#DFDCD0] font-bold text-[#0B2B20] shadow-sm tabular-nums">
                  {totalMuttaiCount}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#5C6B62] font-semibold uppercase tracking-wider text-[11px]">
                  Total Tobacco Quantity:
                </span>
                <span className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white font-bold shadow-sm tabular-nums">
                  {formatNumber(qty)} {form.quantityUnit.toLowerCase()}
                </span>
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Quantity Unit"
              value={form.quantityUnit}
              onChange={(e) => setForm({ ...form, quantityUnit: e.target.value })}
              options={[
                { value: 'Kg', label: 'Kilograms (Kg)' },
                { value: 'Pudi', label: 'Pudi' },
                { value: 'Quintal', label: 'Quintal' },
                { value: 'Bundle', label: 'Bundles' },
              ]}
            />
            <Input
              label="Rate Per Unit (₹)"
              type="number"
              step="0.01"
              min="0.1"
              required
              leftIcon={IndianRupee}
              value={form.ratePerUnit}
              onChange={(e) => setForm({ ...form, ratePerUnit: e.target.value })}
              placeholder="e.g. 145"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Truck Rent (₹)"
              type="number"
              min="0"
              leftIcon={Truck}
              value={form.truckRent}
              onChange={(e) => setForm({ ...form, truckRent: e.target.value })}
            />
            <Input
              label="Labour Cost (₹)"
              type="number"
              min="0"
              leftIcon={Users}
              value={form.labourCost}
              onChange={(e) => setForm({ ...form, labourCost: e.target.value })}
            />
            <Input
              label="Other Expenses (₹)"
              type="number"
              min="0"
              leftIcon={Receipt}
              value={form.otherExpenses}
              onChange={(e) => setForm({ ...form, otherExpenses: e.target.value })}
            />
          </div>

          {/* Live Financial Summary Box — 3D Executive Gradient Strip */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-r from-[#0B2B20] via-[#124A35] to-[#176B45] border border-[#C5A46D]/45 text-white shadow-[0_14px_30px_-10px_rgba(11,43,32,0.45)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm"
          >
            <div className="p-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-sm">
              <p className="text-[10px] uppercase tracking-wider text-[#F7E8C8] font-semibold">
                Farmer Leaf Cost
              </p>
              <p className="text-base font-bold text-white mt-0.5 tabular-nums">
                {formatCurrency(purchaseAmount)}
              </p>
              <p className="text-[10px] text-white/70">Payable to farmer</p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-sm">
              <p className="text-[10px] uppercase tracking-wider text-white/80 font-semibold">
                Truck / Labour / Other
              </p>
              <p className="text-base font-bold text-white mt-0.5 tabular-nums">
                {formatCurrency(extraExpensesTotal)}
              </p>
              <p className="text-[10px] text-white/70 truncate">
                {formatCurrency(truck)} • {formatCurrency(labour)} • {formatCurrency(other)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#C5A46D]/20 border border-[#C5A46D]/40 backdrop-blur-sm">
              <p className="text-[10px] uppercase tracking-wider text-[#F7E8C8] font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Overall Business Cost
              </p>
              <p className="text-base font-bold text-[#F7E8C8] mt-0.5 tabular-nums">
                {formatCurrency(totalPurchaseCost)}
              </p>
              <p className="text-[10px] text-white/75">Leaf + Overhead</p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-sm">
              <p className="text-[10px] uppercase tracking-wider text-rose-200 font-semibold">
                Farmer Balance Due
              </p>
              <p className="text-base font-bold text-rose-100 mt-0.5 tabular-nums">
                {formatCurrency(remaining)}
              </p>
              <p className="text-[10px] text-white/70">Leaf Cost - Paid</p>
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, amountPaid: String(purchaseAmount) })}
                  className="mt-1 text-[11px] font-semibold text-[#F7E8C8] underline hover:text-white transition-colors"
                >
                  Pay Full Balance Due
                </button>
              )}
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Amount Paid to Farmer (₹)"
              type="number"
              min="0"
              max={purchaseAmount || undefined}
              leftIcon={Wallet}
              value={form.amountPaid}
              onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
            />
            <Input
              label="Target Warehouse Location"
              leftIcon={MapPin}
              value={form.warehouseLocation}
              onChange={(e) => setForm({ ...form, warehouseLocation: e.target.value })}
              placeholder="e.g. Warehouse-A (Bay 1)"
            />
          </div>

          <Textarea
            label="Purchase Notes"
            leftIcon={FileText}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Moisture grade, leaf color, transport lorry number..."
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E7DF]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting} className="hover:-translate-y-0.5 transition-all">
              {editing ? 'Update Purchase' : 'Save Purchase & Generate Batch'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Details Modal */}
      <Modal
        isOpen={!!viewing}
        onClose={() => setViewing(null)}
        title={`Purchase ${viewing?.purchaseNumber || ''}`}
        subtitle={`Farmer: ${viewing?.farmerName || ''} • ${formatDate(viewing?.purchaseDate)}`}
        headerIcon={<Eye className="w-5 h-5" />}
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-gradient-to-br from-[#F7F5EE] to-[#E8EFE9]/60 border border-[#DFDCD0]">
              <div>
                <span className="text-[#5C6B62]">Total Tobacco Quantity:</span>{' '}
                <strong className="ml-1 text-[#0B2B20]">
                  {formatNumber(viewing.tobaccoQuantity)} {viewing.quantityUnit}
                  {Number(viewing.muttaiCount) > 0 ? ` (${viewing.muttaiCount} muttai)` : ''}
                </strong>
              </div>
              <div>
                <span className="text-[#5C6B62]">Rate Per Unit:</span>{' '}
                <strong className="ml-1 text-[#0B2B20]">{formatCurrency(viewing.ratePerUnit)}</strong>
              </div>
              <div className="col-span-2 pt-2 border-t border-[#DFDCD0] flex justify-between">
                <span className="font-semibold text-[#176B45]">
                  Farmer Leaf Cost (Quantity × Rate):
                </span>
                <strong className="text-[#0B2B20] text-base">
                  {formatCurrency(viewing.purchaseAmount)}
                </strong>
              </div>
            </div>

            {Array.isArray(viewing.muttaiItems) && viewing.muttaiItems.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#5C6B62] mb-2">
                  Individual Muttai Weights ({viewing.muttaiItems.length} Muttai)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-3 rounded-2xl bg-[#F7F5EE] border border-[#DFDCD0]">
                  {viewing.muttaiItems.map((m: any) => (
                    <div
                      key={m.id || m.muttaiNo}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white border border-[#E4E7DF] text-xs shadow-sm"
                    >
                      <span className="font-mono font-semibold text-[#176B45]">
                        #{m.muttaiNo}
                      </span>
                      <span className="font-bold text-[#0B2B20] tabular-nums">
                        {formatNumber(m.weightKg)} {viewing.quantityUnit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5C6B62] mb-2">
                Separate Procurement Overheads
              </p>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-gradient-to-br from-[#F7F5EE] to-white border border-[#DFDCD0]">
                  <p className="text-xs text-[#5C6B62]">Truck Rent</p>
                  <p className="font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {formatCurrency(viewing.truckRent || 0)}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-gradient-to-br from-[#F7F5EE] to-white border border-[#DFDCD0]">
                  <p className="text-xs text-[#5C6B62]">Labour Cost</p>
                  <p className="font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {formatCurrency(viewing.labourCost ?? viewing.transportCost ?? 0)}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-gradient-to-br from-[#F7F5EE] to-white border border-[#DFDCD0]">
                  <p className="text-xs text-[#5C6B62]">Other Expenses</p>
                  <p className="font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {formatCurrency(viewing.otherExpenses || 0)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-2xl bg-gradient-to-r from-[#0B2B20] via-[#124A35] to-[#176B45] border border-[#C5A46D]/45 text-white shadow-md">
              <span className="font-bold text-[#F7E8C8]">
                Overall Total Cost (Leaf + Overheads)
              </span>
              <span className="text-xl font-bold text-white tabular-nums">
                {formatCurrency(viewing.totalPurchaseCost)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                <p className="text-xs text-emerald-800">Paid to Farmer</p>
                <p className="font-bold text-emerald-700 mt-0.5 tabular-nums">
                  {formatCurrency(viewing.amountPaid)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-red-50/70 border border-red-200/80">
                <p className="text-xs text-red-700">Farmer Balance Due</p>
                <p className="font-bold text-red-700 mt-0.5 tabular-nums">
                  {formatCurrency(
                    Math.max(
                      0,
                      (Number(viewing.purchaseAmount) || 0) -
                        (Number(viewing.amountPaid) || 0)
                    )
                  )}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E4E7DF] flex flex-col items-center justify-center">
                <p className="text-xs text-[#5C6B62] mb-1">Status</p>
                <PaymentStatusBadge status={viewing.paymentStatus} />
              </div>
            </div>

            {viewing.notes && (
              <p className="text-xs text-[#5C6B62] bg-[#F7F5EE] border border-[#E4E7DF] p-3 rounded-xl">
                <strong className="text-[#0B2B20]">Notes:</strong> {viewing.notes}
              </p>
            )}

            {Math.max(0, (Number(viewing.purchaseAmount) || 0) - (Number(viewing.amountPaid) || 0)) > 0 && (
              <div className="flex justify-end pt-3 border-t border-[#E4E7DF]">
                <Button
                  type="button"
                  onClick={() => openPayBalanceModal(viewing)}
                  className="hover:-translate-y-0.5 transition-all"
                >
                  <Wallet className="w-4 h-4" />
                  Pay Farmer Balance Due (
                  {formatCurrency(
                    Math.max(
                      0,
                      (Number(viewing.purchaseAmount) || 0) - (Number(viewing.amountPaid) || 0)
                    )
                  )}
                  )
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Safe Delete / Archive Confirmation Modal */}
      <Modal
        isOpen={!!actionModal}
        onClose={() => setActionModal(null)}
        title={
          actionModal?.mode === 'delete'
            ? `Delete Purchase — ${actionModal?.purchase?.purchaseNumber}`
            : actionModal?.mode === 'blocked'
            ? `Cannot Delete — ${actionModal?.purchase?.purchaseNumber}`
            : `Archive Purchase & Batch — ${actionModal?.purchase?.purchaseNumber}`
        }
        subtitle={actionModal?.purchase?.farmerName}
        headerIcon={actionModal?.mode === 'delete' ? <Trash2 className="w-5 h-5" /> : <Archive className="w-5 h-5" />}
        size="sm"
      >
        {actionModal && (
          <div className="space-y-4">
            {actionModal.errorMsg && (
              <AlertBanner type="error" message={actionModal.errorMsg} />
            )}

            {actionModal.mode === 'delete' && (
              <p className="text-sm text-[#202B24]">
                This purchase and its unused inventory batch will be permanently deleted. Are you sure you want to continue?
              </p>
            )}

            {(actionModal.mode === 'archive' || actionModal.mode === 'blocked') && (
              <>
                <p className="text-sm text-[#202B24]">
                  Archiving preserves all processing history, inventory movements, and financial records while hiding this purchase and batch from active procurement and allocation lists.
                </p>
                <Input
                  label="Archive Reason (Optional)"
                  leftIcon={FileText}
                  value={actionModal.reason}
                  onChange={(e) =>
                    setActionModal({ ...actionModal, reason: e.target.value })
                  }
                  placeholder="e.g. Completed or cancelled after processing"
                />
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setActionModal(null)}
              >
                Cancel
              </Button>
              {actionModal.mode === 'delete' ? (
                <Button
                  type="button"
                  variant="danger"
                  loading={actionSubmitting}
                  onClick={handleConfirmDelete}
                >
                  Confirm Delete
                </Button>
              ) : (
                <Button
                  type="button"
                  loading={actionSubmitting}
                  onClick={handleConfirmArchive}
                >
                  <Archive className="w-4 h-4" />
                  {actionModal.mode === 'blocked' ? 'Archive This Batch Instead' : 'Confirm Archive'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Update Farmer Payment Modal */}
      <Modal
        isOpen={!!payModal}
        onClose={() => setPayModal(null)}
        title="Pay Farmer Balance Due"
        subtitle={`${payModal?.purchaseNumber} — ${payModal?.farmerName}`}
        headerIcon={<Wallet className="w-5 h-5" />}
        size="sm"
      >
        {payModal && (
          <form onSubmit={handleUpdatePayment} className="space-y-4">
            {error && (
              <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
            )}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0B2B20] via-[#124A35] to-[#176B45] border border-[#C5A46D]/45 text-white space-y-2 text-sm shadow-md">
              <div className="flex justify-between">
                <span className="text-white/80">Farmer Leaf Cost:</span>
                <strong className="tabular-nums">{formatCurrency(payModal.purchaseAmount)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-white/80">Already Paid to Farmer:</span>
                <strong className="text-emerald-200 tabular-nums">{formatCurrency(payModal.amountPaid)}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/15">
                <span className="font-semibold text-[#F7E8C8]">Farmer Balance Due:</span>
                <span className="font-bold text-rose-200 tabular-nums">
                  {formatCurrency(payModal.remainingPayment)}
                </span>
              </div>
            </div>

            <div>
              <Input
                label="Payment Amount to Pay Now (₹)"
                type="number"
                step="0.01"
                min="0.01"
                max={payModal.remainingPayment}
                required
                leftIcon={IndianRupee}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
              <div className="flex items-center justify-between mt-1.5 text-xs">
                <span className="text-[#5C6B62]">
                  Remaining after payment:{' '}
                  <strong className="text-[#0B2B20] tabular-nums">
                    {formatCurrency(
                      Math.max(0, (Number(payModal.remainingPayment) || 0) - (Number(payAmount) || 0))
                    )}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(payModal.remainingPayment))}
                  className="font-semibold text-[#176B45] underline hover:text-[#0B2B20] transition-colors"
                >
                  Pay Full Due
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E7DF]">
              <Button type="button" variant="secondary" onClick={() => setPayModal(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting} className="hover:-translate-y-0.5 transition-all">
                <Wallet className="w-4 h-4" />
                Confirm Farmer Payment
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppLayout>
  );
}
