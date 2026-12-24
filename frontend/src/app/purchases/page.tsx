'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { useActiveBatch } from '@/context/BatchContext';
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
const MUTTAI_PAGE_SIZE = 10;

type MuttaiType = 'RAASI' | 'KURUSU';

interface MuttaiWeightRow {
  id: string;
  weightKg: string;
  muttaiType: MuttaiType;
}

let muttaiRowSeq = 0;
const createMuttaiRow = (
  weightKg = '',
  muttaiType: MuttaiType = 'RAASI'
): MuttaiWeightRow => ({
  id: `pur-muttai-${Date.now()}-${++muttaiRowSeq}`,
  weightKg,
  muttaiType,
});

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export default function PurchasesPage() {
  const { selectedBatchId, batchVersion, refreshBatches } = useActiveBatch();
  const prefersReduced = useReducedMotion();
  const [purchases, setPurchases] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [openBatches, setOpenBatches] = useState<any[]>([]);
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
  const [activeMuttaiType, setActiveMuttaiType] = useState<MuttaiType>('RAASI');
  const [muttaiPage, setMuttaiPage] = useState(1);
  const [muttaiPageDirection, setMuttaiPageDirection] = useState<'next' | 'prev'>('next');
  const [pendingFocusMuttaiId, setPendingFocusMuttaiId] = useState<string | null>(null);
  const muttaiInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [form, setForm] = useState({
    farmerId: '',
    batchId: '',
    purchaseDate: toInputDate(),
    clothWeightPerMuttai: '2',
    quantityUnit: 'Kg',
    raasiRatePerUnit: '',
    kurusuRatePerUnit: '',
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
      if (selectedBatchId) params.batchId = selectedBatchId;
      if (search) params.search = search;
      if (statusFilter) params.paymentStatus = statusFilter;
      if (showArchived) params.includeArchived = true;
      const [purRes, farmRes, batRes] = await Promise.all([
        api.get('/purchases', { params }),
        api.get('/farmers'),
        api.get('/inventory', { params: { openOnly: true } }).catch(() => ({ data: { data: [] } })),
      ]);
      setPurchases(purRes.data.data || []);
      setFarmers(farmRes.data.data || []);
      setOpenBatches(batRes.data?.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPurchases([]);
    fetchData();
  }, [statusFilter, showArchived, selectedBatchId, batchVersion]);

  const resetForm = () => {
    setEditing(null);
    setMuttaiRows([createMuttaiRow()]);
    setActiveMuttaiType('RAASI');
    setMuttaiPage(1);
    setMuttaiPageDirection('next');
    setPendingFocusMuttaiId(null);
    setForm({
      farmerId: '',
      batchId: selectedBatchId || '',
      purchaseDate: toInputDate(),
      clothWeightPerMuttai: '2',
      quantityUnit: 'Kg',
      raasiRatePerUnit: '',
      kurusuRatePerUnit: '',
      truckRent: '0',
      labourCost: '0',
      otherExpenses: '0',
      amountPaid: '0',
      warehouseLocation: 'Warehouse-A',
      notes: '',
    });
  };

  const totalMuttaiPages = Math.max(1, Math.ceil(muttaiRows.length / MUTTAI_PAGE_SIZE));
  const currentMuttaiPage = Math.min(muttaiPage, totalMuttaiPages);
  const muttaiPageStartIdx = (currentMuttaiPage - 1) * MUTTAI_PAGE_SIZE;
  const paginatedMuttaiRows = muttaiRows.slice(
    muttaiPageStartIdx,
    muttaiPageStartIdx + MUTTAI_PAGE_SIZE
  );

  useEffect(() => {
    if (!pendingFocusMuttaiId) return;
    const rafId = window.requestAnimationFrame(() => {
      const inputEl = muttaiInputRefs.current[pendingFocusMuttaiId];
      if (inputEl) {
        inputEl.focus();
        inputEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        setPendingFocusMuttaiId(null);
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [muttaiRows, currentMuttaiPage, pendingFocusMuttaiId]);

  const handleAddMuttai = () => {
    const nextRow = createMuttaiRow('', activeMuttaiType);
    const targetPage = Math.ceil((muttaiRows.length + 1) / MUTTAI_PAGE_SIZE);
    setMuttaiRows((prev) => [...prev, nextRow]);
    if (targetPage !== currentMuttaiPage) {
      setMuttaiPageDirection(targetPage > currentMuttaiPage ? 'next' : 'prev');
      setMuttaiPage(targetPage);
    }
    setPendingFocusMuttaiId(nextRow.id);
  };

  const handleRowTypeToggle = (rowId: string, nextType: MuttaiType) => {
    setMuttaiRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, muttaiType: nextType } : r))
    );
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
    const savedCloth =
      p.clothWeightPerMuttai !== undefined && p.clothWeightPerMuttai !== null
        ? Number(p.clothWeightPerMuttai)
        : existingMuttai.length > 0
        ? 2
        : 0;
    setMuttaiRows(
      existingMuttai.length > 0
        ? existingMuttai.map((item: any) =>
            createMuttaiRow(
              String(
                item.grossWeightKg && Number(item.grossWeightKg) > 0
                  ? item.grossWeightKg
                  : item.weightKg ?? ''
              ),
              String(item.muttaiType || '').toUpperCase() === 'KURUSU' ? 'KURUSU' : 'RAASI'
            )
          )
        : [createMuttaiRow(p.tobaccoQuantity ? String(p.tobaccoQuantity) : '', 'RAASI')]
    );
    setActiveMuttaiType('RAASI');
    setMuttaiPage(1);
    setMuttaiPageDirection('next');
    setPendingFocusMuttaiId(null);
    setForm({
      farmerId: p.farmerId || '',
      batchId: p.batchId || p.batches?.[0]?.id || '',
      purchaseDate: p.purchaseDate ? toInputDate(p.purchaseDate) : toInputDate(),
      clothWeightPerMuttai: String(savedCloth),
      quantityUnit: p.quantityUnit || 'Kg',
      raasiRatePerUnit: String(
        Number(p.raasiRatePerUnit) > 0 ? p.raasiRatePerUnit : p.ratePerUnit ?? ''
      ),
      kurusuRatePerUnit: String(
        Number(p.kurusuRatePerUnit) > 0 ? p.kurusuRatePerUnit : p.ratePerUnit ?? ''
      ),
      truckRent: String(p.truckRent ?? 0),
      labourCost: String(p.labourCost ?? p.transportCost ?? 0),
      otherExpenses: String(p.otherExpenses ?? 0),
      amountPaid: String(p.amountPaid ?? 0),
      warehouseLocation: linkedWarehouse || 'Warehouse-A',
      notes: p.notes || '',
    });
    setFormOpen(true);
  };

  // Live Muttai Gross / Cloth Tare / Net Calculations
  // Farmer Cost = Net Tobacco Weight * Rate Per Unit (Truck Rent, Labour Cost, Other Expenses tracked separately)
  const rawClothVal = Number(form.clothWeightPerMuttai);
  const clothPerMuttai =
    form.clothWeightPerMuttai === '' || !Number.isFinite(rawClothVal) || rawClothVal < 0
      ? 0
      : round2(rawClothVal);
  const parsedGrossWeights = muttaiRows.map((row) => round2(Number(row.weightKg) || 0));
  const parsedNetWeights = parsedGrossWeights.map((gross) =>
    gross > 0 ? round2(gross - clothPerMuttai) : 0
  );
  const raasiMuttaiCount = muttaiRows.filter((r) => r.muttaiType === 'RAASI').length;
  const kurusuMuttaiCount = muttaiRows.filter((r) => r.muttaiType === 'KURUSU').length;
  const raasiNetWeight = round2(
    muttaiRows.reduce(
      (sum, r, idx) =>
        r.muttaiType === 'RAASI' && parsedNetWeights[idx] > 0
          ? sum + parsedNetWeights[idx]
          : sum,
      0
    )
  );
  const kurusuNetWeight = round2(
    muttaiRows.reduce(
      (sum, r, idx) =>
        r.muttaiType === 'KURUSU' && parsedNetWeights[idx] > 0
          ? sum + parsedNetWeights[idx]
          : sum,
      0
    )
  );
  const totalMuttaiCount = raasiMuttaiCount + kurusuMuttaiCount;
  const grossWeightTotal = round2(
    parsedGrossWeights.reduce((sum, w) => sum + (w > 0 ? w : 0), 0)
  );
  const totalClothDeduction = round2(totalMuttaiCount * clothPerMuttai);
  const qty = round2(raasiNetWeight + kurusuNetWeight);
  const hasInvalidCloth =
    form.clothWeightPerMuttai === '' || !Number.isFinite(rawClothVal) || rawClothVal < 0;
  const hasInvalidMuttai =
    muttaiRows.length === 0 ||
    parsedGrossWeights.some((gross, idx) => gross <= 0 || parsedNetWeights[idx] <= 0);
  const raasiRate = Number(form.raasiRatePerUnit) || 0;
  const kurusuRate = Number(form.kurusuRatePerUnit) || 0;
  const truck = Number(form.truckRent) || 0;
  const labour = Number(form.labourCost) || 0;
  const other = Number(form.otherExpenses) || 0;
  const raasiAmount = round2(raasiNetWeight * raasiRate);
  const kurusuAmount = round2(kurusuNetWeight * kurusuRate);
  const purchaseAmount = round2(raasiAmount + kurusuAmount);
  const rate = qty > 0 ? round2(purchaseAmount / qty) : round2(raasiRate || kurusuRate || 0);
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
    if (hasInvalidCloth) {
      setError('Cloth Weight Per Muttai must be 0 or greater.');
      return;
    }
    if (hasInvalidMuttai) {
      const firstBadIdx = parsedGrossWeights.findIndex(
        (gross, idx) => gross <= 0 || parsedNetWeights[idx] <= 0
      );
      if (firstBadIdx >= 0) {
        const targetPage = Math.floor(firstBadIdx / MUTTAI_PAGE_SIZE) + 1;
        if (targetPage !== currentMuttaiPage) {
          setMuttaiPageDirection(targetPage > currentMuttaiPage ? 'next' : 'prev');
          setMuttaiPage(targetPage);
        }
      }
      setError(
        `Every muttai gross weight must be greater than ${formatNumber(
          clothPerMuttai
        )} ${form.quantityUnit.toLowerCase()} (cloth tare weight per muttai) so net tobacco weight is positive.`
      );
      return;
    }
    if (raasiNetWeight > 0 && raasiRate <= 0) {
      setActiveMuttaiType('RAASI');
      setError('Please enter a valid Raasi Rate Per Unit greater than 0.');
      return;
    }
    if (kurusuNetWeight > 0 && kurusuRate <= 0) {
      setActiveMuttaiType('KURUSU');
      setError('Please enter a valid Kurusu Rate Per Unit greater than 0.');
      return;
    }
    if (purchaseAmount <= 0) {
      setError('Please enter valid weights and Rate Per Unit greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        farmerId: form.farmerId,
        ...(!editing && form.batchId ? { batchId: form.batchId } : {}),
        purchaseDate: form.purchaseDate,
        clothWeightPerMuttai: clothPerMuttai,
        muttaiWeights: parsedGrossWeights.map((grossWeightKg, idx) => ({
          muttaiNo: idx + 1,
          muttaiType: muttaiRows[idx]?.muttaiType || 'RAASI',
          grossWeightKg,
          weightKg: grossWeightKg,
        })),
        tobaccoQuantity: qty,
        quantityUnit: form.quantityUnit,
        ratePerUnit: rate,
        raasiRatePerUnit: raasiRate,
        kurusuRatePerUnit: kurusuRate,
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
      refreshBatches();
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
      mode: 'delete',
      purchase: p,
      reason: 'Archived due to existing processing records',
      errorMsg: '',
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
      await api.delete(`/purchases/${actionModal.purchase.id}?force=true`);
      setSuccess(`Purchase ${actionModal.purchase.purchaseNumber} deleted successfully.`);
      setActionModal(null);
      fetchData();
    } catch (err: any) {
      const msg = getErrorMessage(err);
      setError(msg);
      setActionModal((prev) => (prev ? { ...prev, errorMsg: msg } : null));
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
                        {(p.batchNumber || p.batch?.batchNumber || p.batches?.[0]?.batchNumber) && (
                          <div className="mt-1 text-[10px] font-mono text-[#8E6C32] font-semibold">
                            Batch: {p.batchNumber || p.batch?.batchNumber || p.batches?.[0]?.batchNumber}
                          </div>
                        )}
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
                            {Number(p.totalClothDeduction) > 0
                              ? ` • -${formatNumber(p.totalClothDeduction)} cloth`
                              : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#5C6B62] tabular-nums whitespace-nowrap">
                        {Number(p.raasiMuttaiCount) > 0 && Number(p.kurusuMuttaiCount) > 0 && Number(p.raasiRatePerUnit) !== Number(p.kurusuRatePerUnit) ? (
                          <div className="text-xs leading-tight">
                            <span className="block text-[#176B45] font-semibold">R: {formatCurrency(p.raasiRatePerUnit)}</span>
                            <span className="block text-amber-800 font-semibold">K: {formatCurrency(p.kurusuRatePerUnit)}</span>
                          </div>
                        ) : (
                          formatCurrency(p.ratePerUnit)
                        )}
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

          {!editing && (
            <Select
              label="Shared Processing Batch (Attach multiple farmers or open a new batch)"
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              options={[
                { value: '', label: '+ Create New Shared Batch Automatically' },
                ...openBatches.map((b) => ({
                  value: b.id,
                  label: `${b.batchNumber} — ${b.farmerName} (${formatNumber(
                    b.currentQuantity
                  )} ${b.quantityUnit} • ${b.processingStatus})`,
                })),
              ]}
            />
          )}

          {/* Individual Muttai Weight Entry with Per-Muttai Cloth Tare Deduction */}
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
                  Enter gross scale weight ({form.quantityUnit.toLowerCase()}) per muttai. Deducts {formatNumber(clothPerMuttai)} {form.quantityUnit.toLowerCase()} cloth tare per muttai.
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

            {/* Configurable Cloth Tare Weight Per Muttai & Active New-Muttai Type Toggle */}
            <div className="px-4 py-2.5 bg-[#FAF9F5] border-b border-[#E4E7DF] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#26342D]">
                <span className="font-semibold">New Muttai Type:</span>
                <div
                  className="inline-flex rounded-xl bg-white p-0.5 border border-[#DFDCD0] shadow-sm"
                  role="group"
                  aria-label="Select Muttai Type for New Entries"
                >
                  <button
                    type="button"
                    onClick={() => setActiveMuttaiType('RAASI')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      activeMuttaiType === 'RAASI'
                        ? 'bg-[#176B45] text-white shadow-sm'
                        : 'text-[#5C6B62] hover:text-[#0B2B20]'
                    }`}
                  >
                    Raasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMuttaiType('KURUSU')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      activeMuttaiType === 'KURUSU'
                        ? 'bg-[#B9852B] text-white shadow-sm'
                        : 'text-[#5C6B62] hover:text-[#0B2B20]'
                    }`}
                  >
                    Kurusu
                  </button>
                </div>
                <span className="text-[11px] text-[#6A7870]">
                  (Applies to newly added rows only)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#26342D]">
                    Cloth Weight ({form.quantityUnit.toLowerCase()}):
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.clothWeightPerMuttai}
                    onChange={(e) => setForm({ ...form, clothWeightPerMuttai: e.target.value })}
                    aria-label="Cloth Weight Per Muttai (kg)"
                    className="w-20 px-3 py-1.5 text-sm bg-white border border-[#DFDCD0] rounded-xl text-[#0B2B20] font-bold text-right tabular-nums focus:outline-none focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all"
                  />
                  <span className="text-xs font-semibold text-[#5C6B62]">
                    {form.quantityUnit.toLowerCase()} / muttai
                  </span>
                </div>

                <div className="h-5 w-px bg-[#DFDCD0] hidden sm:block" aria-hidden="true" />

                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold ${
                      activeMuttaiType === 'RAASI' ? 'text-[#176B45]' : 'text-amber-800'
                    }`}
                  >
                    {activeMuttaiType === 'RAASI' ? 'Raasi' : 'Kurusu'} Rate Per Unit (₹) *:
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    value={
                      activeMuttaiType === 'RAASI'
                        ? form.raasiRatePerUnit
                        : form.kurusuRatePerUnit
                    }
                    onChange={(e) =>
                      setForm(
                        activeMuttaiType === 'RAASI'
                          ? { ...form, raasiRatePerUnit: e.target.value }
                          : { ...form, kurusuRatePerUnit: e.target.value }
                      )
                    }
                    placeholder="e.g. 145"
                    aria-label={`${
                      activeMuttaiType === 'RAASI' ? 'Raasi' : 'Kurusu'
                    } Rate Per Unit`}
                    className={`w-24 px-3 py-1.5 text-sm bg-white border rounded-xl text-[#0B2B20] font-bold text-right tabular-nums focus:outline-none focus:ring-2 transition-all ${
                      activeMuttaiType === 'RAASI'
                        ? 'border-emerald-300 focus:border-[#176B45] focus:ring-[#176B45]/15'
                        : 'border-amber-300 focus:border-amber-600 focus:ring-amber-500/20'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-[#F7F5EE] text-[11px] uppercase tracking-wider text-[#5C6B62] border-b border-[#E4E7DF] sticky top-0 z-10">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold w-28">Muttai No.</th>
                    <th className="text-left px-3 py-2.5 font-semibold w-28">Type</th>
                    <th className="text-left px-4 py-2.5 font-semibold">
                      Gross Weight ({form.quantityUnit.toLowerCase()}) *
                    </th>
                    <th className="text-right px-4 py-2.5 font-semibold">Cloth Deduction</th>
                    <th className="text-right px-4 py-2.5 font-semibold">
                      Net Weight ({form.quantityUnit.toLowerCase()})
                    </th>
                    <th className="text-center px-4 py-2.5 font-semibold w-20">Remove</th>
                  </tr>
                </thead>
                <tbody
                  key={`muttai-page-${currentMuttaiPage}`}
                  className={`divide-y divide-[#EAECE6] bg-white ${
                    muttaiPageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  <AnimatePresence initial={false}>
                    {paginatedMuttaiRows.map((row, localIdx) => {
                      const globalIdx = muttaiPageStartIdx + localIdx;
                      const grossVal = parsedGrossWeights[globalIdx] || 0;
                      const netVal = parsedNetWeights[globalIdx] || 0;
                      const isBadRow = grossVal > 0 && netVal <= 0;
                      const isRaasi = row.muttaiType === 'RAASI';
                      return (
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
                              Muttai #{globalIdx + 1}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleRowTypeToggle(row.id, isRaasi ? 'KURUSU' : 'RAASI')
                              }
                              title="Click to switch this row between Raasi and Kurusu"
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                isRaasi
                                  ? 'bg-emerald-50 text-[#176B45] border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                              }`}
                            >
                              {isRaasi ? 'Raasi' : 'Kurusu'}
                            </button>
                          </td>
                          <td className="px-4 py-2">
                            <input
                              ref={(el) => {
                                muttaiInputRefs.current[row.id] = el;
                              }}
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={row.weightKg}
                              onChange={(e) => handleMuttaiWeightChange(row.id, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddMuttai();
                                }
                              }}
                              placeholder="e.g. 45"
                              className="w-full max-w-[170px] px-3.5 py-1.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] font-semibold tabular-nums placeholder:text-[#7A857D]/70 placeholder:font-normal focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 focus:shadow-[0_6px_16px_-6px_rgba(197,164,109,0.45)] transition-all duration-200"
                            />
                          </td>
                          <td className="px-4 py-2 text-right text-amber-700 font-medium tabular-nums whitespace-nowrap">
                            -{formatNumber(clothPerMuttai)} {form.quantityUnit.toLowerCase()}
                          </td>
                          <td className="px-4 py-2 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-lg font-bold text-xs tabular-nums ${
                                isBadRow
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : 'bg-[#E8EFE9] text-[#0B2B20] border border-[#176B45]/20'
                              }`}
                            >
                              {grossVal > 0
                                ? `${formatNumber(netVal)} ${form.quantityUnit.toLowerCase()}`
                                : `0 ${form.quantityUnit.toLowerCase()}`}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-center">
                            <button
                              type="button"
                              disabled={muttaiRows.length <= 1}
                              onClick={() => handleRemoveMuttai(row.id)}
                              className="p-1.5 rounded-xl text-red-600 bg-red-50/70 hover:bg-red-600 hover:text-white hover:scale-105 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all duration-150"
                              title={`Remove Muttai #${globalIdx + 1}`}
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

            {muttaiRows.length > MUTTAI_PAGE_SIZE && (
              <TablePagination
                currentPage={currentMuttaiPage}
                totalItems={muttaiRows.length}
                pageSize={MUTTAI_PAGE_SIZE}
                itemLabel="muttais"
                onPageChange={(nextPage, direction) => {
                  setMuttaiPageDirection(direction);
                  setMuttaiPage(nextPage);
                }}
              />
            )}

            <div className="px-4 py-3 bg-gradient-to-r from-[#F7F5EE] via-[#FAF9F5] to-[#E8EFE9]/60 border-t border-[#E4E7DF] space-y-2.5 text-xs">
              {/* Row 1: Overall Weight Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="px-3 py-2 rounded-xl bg-white border border-[#DFDCD0]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6A7870]">
                    Total Muttai Count
                  </p>
                  <p className="text-sm font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {totalMuttaiCount}
                  </p>
                </div>
                <div className="px-3 py-2 rounded-xl bg-white border border-[#DFDCD0]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6A7870]">
                    Gross Weight
                  </p>
                  <p className="text-sm font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {formatNumber(grossWeightTotal)} {form.quantityUnit.toLowerCase()}
                  </p>
                </div>
                <div className="px-3 py-2 rounded-xl bg-amber-50/80 border border-amber-200/80">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                    Total Cloth Deduction
                  </p>
                  <p className="text-sm font-bold text-amber-900 mt-0.5 tabular-nums">
                    -{formatNumber(totalClothDeduction)} {form.quantityUnit.toLowerCase()}
                  </p>
                  <p className="text-[10px] text-amber-700/90 tabular-nums">
                    {totalMuttaiCount} × {formatNumber(clothPerMuttai)} {form.quantityUnit.toLowerCase()}
                  </p>
                </div>
                <div className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white shadow-sm">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F7E8C8]">
                    Net Tobacco Weight
                  </p>
                  <p className="text-sm font-bold text-white mt-0.5 tabular-nums">
                    {formatNumber(qty)} {form.quantityUnit.toLowerCase()}
                  </p>
                </div>
              </div>

              {/* Row 2: Separate Raasi & Kurusu Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200/90">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#176B45] mb-1.5">
                    Raasi Summary
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/95 border border-emerald-200/70">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C6B62]">
                        Raasi Muttai Count
                      </p>
                      <p className="text-sm font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                        {raasiMuttaiCount}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/95 border border-emerald-200/70">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C6B62]">
                        Raasi Net Weight
                      </p>
                      <p className="text-sm font-bold text-[#176B45] mt-0.5 tabular-nums">
                        {formatNumber(raasiNetWeight)} {form.quantityUnit.toLowerCase()}
                      </p>
                      {raasiRate > 0 && (
                        <p className="text-[10px] font-semibold text-[#176B45]/85 tabular-nums">
                          {formatCurrency(raasiAmount)} (@ {formatCurrency(raasiRate)})
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-amber-50/75 border border-[#C5A46D]/60">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E6C32] mb-1.5">
                    Kurusu Summary
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/95 border border-[#C5A46D]/45">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6A7870]">
                        Kurusu Muttai Count
                      </p>
                      <p className="text-sm font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                        {kurusuMuttaiCount}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/95 border border-[#C5A46D]/45">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6A7870]">
                        Kurusu Net Weight
                      </p>
                      <p className="text-sm font-bold text-amber-800 mt-0.5 tabular-nums">
                        {formatNumber(kurusuNetWeight)} {form.quantityUnit.toLowerCase()}
                      </p>
                      {kurusuRate > 0 && (
                        <p className="text-[10px] font-semibold text-amber-800/85 tabular-nums">
                          {formatCurrency(kurusuAmount)} (@ {formatCurrency(kurusuRate)})
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              label="Raasi Rate Per Unit (₹)"
              type="number"
              step="0.01"
              min="0"
              leftIcon={IndianRupee}
              value={form.raasiRatePerUnit}
              onChange={(e) => setForm({ ...form, raasiRatePerUnit: e.target.value })}
              placeholder="e.g. 150"
            />
            <Input
              label="Kurusu Rate Per Unit (₹)"
              type="number"
              step="0.01"
              min="0"
              leftIcon={IndianRupee}
              value={form.kurusuRatePerUnit}
              onChange={(e) => setForm({ ...form, kurusuRatePerUnit: e.target.value })}
              placeholder="e.g. 100"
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
                <span className="text-[#5C6B62]">Net Tobacco Weight:</span>{' '}
                <strong className="ml-1 text-[#0B2B20]">
                  {formatNumber(viewing.tobaccoQuantity)} {viewing.quantityUnit}
                  {Number(viewing.muttaiCount) > 0 ? ` (${viewing.muttaiCount} muttai)` : ''}
                </strong>
              </div>
              <div>
                <span className="text-[#5C6B62]">Rate Per Unit:</span>{' '}
                {Number(viewing.raasiMuttaiCount) > 0 && Number(viewing.kurusuMuttaiCount) > 0 && Number(viewing.raasiRatePerUnit) !== Number(viewing.kurusuRatePerUnit) ? (
                  <strong className="ml-1 text-[#0B2B20]">
                    Raasi {formatCurrency(viewing.raasiRatePerUnit)} • Kurusu {formatCurrency(viewing.kurusuRatePerUnit)}
                  </strong>
                ) : (
                  <strong className="ml-1 text-[#0B2B20]">{formatCurrency(viewing.ratePerUnit)}</strong>
                )}
              </div>
              {Number(viewing.grossWeight) > 0 && (
                <>
                  <div>
                    <span className="text-[#5C6B62]">Gross Scale Weight:</span>{' '}
                    <strong className="ml-1 text-[#0B2B20]">
                      {formatNumber(viewing.grossWeight)} {viewing.quantityUnit}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#5C6B62]">Total Cloth Deduction:</span>{' '}
                    <strong className="ml-1 text-amber-800">
                      -{formatNumber(viewing.totalClothDeduction || 0)} {viewing.quantityUnit}
                      {viewing.clothWeightPerMuttai !== undefined
                        ? ` (${formatNumber(viewing.clothWeightPerMuttai)}/muttai)`
                        : ''}
                    </strong>
                  </div>
                </>
              )}
              <div className="col-span-2 pt-2 border-t border-[#DFDCD0] flex justify-between">
                <span className="font-semibold text-[#176B45]">
                  Farmer Leaf Cost (Net Weight × Rate):
                </span>
                <strong className="text-[#0B2B20] text-base">
                  {formatCurrency(viewing.purchaseAmount)}
                </strong>
              </div>
            </div>

            {Array.isArray(viewing.muttaiItems) && viewing.muttaiItems.length > 0 && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#5C6B62]">
                    Individual Muttai Weights ({viewing.muttaiItems.length} Muttai)
                  </p>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#176B45] font-semibold border border-emerald-200">
                      Raasi: {viewing.raasiMuttaiCount ?? viewing.muttaiItems.filter((i: any) => (i.muttaiType || 'RAASI') === 'RAASI').length} ({formatNumber(viewing.raasiNetWeightKg ?? viewing.muttaiItems.filter((i: any) => (i.muttaiType || 'RAASI') === 'RAASI').reduce((s: number, i: any) => s + Number(i.netWeightKg || i.weightKg || 0), 0))} {viewing.quantityUnit})
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-semibold border border-amber-200">
                      Kurusu: {viewing.kurusuMuttaiCount ?? viewing.muttaiItems.filter((i: any) => i.muttaiType === 'KURUSU').length} ({formatNumber(viewing.kurusuNetWeightKg ?? viewing.muttaiItems.filter((i: any) => i.muttaiType === 'KURUSU').reduce((s: number, i: any) => s + Number(i.netWeightKg || i.weightKg || 0), 0))} {viewing.quantityUnit})
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-3 rounded-2xl bg-[#F7F5EE] border border-[#DFDCD0]">
                  {viewing.muttaiItems.map((m: any) => {
                    const gross = m.grossWeightKg > 0 ? m.grossWeightKg : m.weightKg;
                    const net = m.netWeightKg > 0 ? m.netWeightKg : m.weightKg;
                    const cloth = m.clothWeightKg ?? viewing.clothWeightPerMuttai ?? 0;
                    const isKurusu = String(m.muttaiType || '').toUpperCase() === 'KURUSU';
                    return (
                      <div
                        key={m.id || m.muttaiNo}
                        className="flex flex-col px-3 py-2 rounded-xl bg-white border border-[#E4E7DF] text-xs shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono font-semibold text-[#176B45]">
                            Muttai #{m.muttaiNo}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isKurusu
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-[#176B45] border border-emerald-200'
                            }`}
                          >
                            {isKurusu ? 'Kurusu' : 'Raasi'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="font-bold text-[#0B2B20] tabular-nums">
                            {formatNumber(net)} {viewing.quantityUnit} net
                          </span>
                          {cloth > 0 && (
                            <span className="text-[10px] text-[#6A7870] tabular-nums">
                              {formatNumber(gross)} − {formatNumber(cloth)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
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
              <div className="space-y-3">
                <p className="text-sm text-[#202B24]">
                  This purchase entry will be permanently deleted, and its quantity will be removed from the linked inventory batch. Are you sure you want to continue?
                </p>
                {(actionModal.purchase?.hasProcessingRecords || actionModal.purchase?.hasSales) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    Note: The linked batch already has processing or sales records. Deleting will remove this purchase and adjust the batch accordingly, or you can choose Archive Instead.
                  </div>
                )}
              </div>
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
                <>
                  {(actionModal.purchase?.hasProcessingRecords || actionModal.purchase?.hasSales) && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        setActionModal({ ...actionModal, mode: 'archive', errorMsg: '' })
                      }
                    >
                      <Archive className="w-4 h-4" />
                      Archive Instead
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="danger"
                    loading={actionSubmitting}
                    onClick={handleConfirmDelete}
                  >
                    Confirm Delete
                  </Button>
                </>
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
