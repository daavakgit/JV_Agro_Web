'use client';

import React, { useEffect, useState } from 'react';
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
  CheckCircle2,
} from 'lucide-react';

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Add / Edit Purchase Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    farmerId: '',
    purchaseDate: toInputDate(),
    tobaccoQuantity: '',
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
    setForm({
      farmerId: '',
      purchaseDate: toInputDate(),
      tobaccoQuantity: '',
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
    setForm({
      farmerId: p.farmerId || '',
      purchaseDate: p.purchaseDate ? toInputDate(p.purchaseDate) : toInputDate(),
      tobaccoQuantity: String(p.tobaccoQuantity ?? ''),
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

  // Live Calculations
  // Farmer Cost = Quantity * Rate Per Unit (Truck Rent, Labour Cost, Other Expenses are tracked separately)
  const qty = Number(form.tobaccoQuantity) || 0;
  const rate = Number(form.ratePerUnit) || 0;
  const truck = Number(form.truckRent) || 0;
  const labour = Number(form.labourCost) || 0;
  const other = Number(form.otherExpenses) || 0;
  const purchaseAmount = qty * rate;
  const extraExpensesTotal = truck + labour + other;
  const totalPurchaseCost = purchaseAmount + extraExpensesTotal;
  const paid = Number(form.amountPaid) || 0;
  const remaining = Math.max(0, purchaseAmount - paid);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        farmerId: form.farmerId,
        purchaseDate: form.purchaseDate,
        tobaccoQuantity: Number(form.tobaccoQuantity),
        quantityUnit: form.quantityUnit,
        ratePerUnit: Number(form.ratePerUnit),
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

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    setSubmitting(true);
    setError('');
    try {
      const newTotalPaid = (Number(payModal.amountPaid) || 0) + Number(payAmount);
      const farmerCost = Number(payModal.purchaseAmount) || 0;
      const newStatus =
        newTotalPaid >= farmerCost ? 'PAID' : newTotalPaid > 0 ? 'PARTIAL' : 'PENDING';
      const newRemaining = Math.max(0, farmerCost - newTotalPaid);

      await api.put(`/purchases/${payModal.id}`, {
        amountPaid: newTotalPaid,
        remainingPayment: newRemaining,
        paymentStatus: newStatus,
      });
      setSuccess('Farmer payment updated successfully.');
      setPayModal(null);
      setPayAmount('');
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

  return (
    <AppLayout pageTitle="Tobacco Purchases">
      <PageHeader
        title="Tobacco Leaf Procurement"
        description="Record farmer leaf purchases separately from truck rent, labour cost, and other overheads."
        actions={
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Record Purchase
          </Button>
        }
      />

      {error && !formOpen && !payModal && (
        <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      )}
      {success && (
        <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Purchase Entries"
          value={purchases.length}
          subtitle={`${formatNumber(totalQty)} Kg procured`}
          icon={ShoppingBag}
          accent="green"
        />
        <StatCard
          title="Farmer Leaf Cost"
          value={formatCurrency(totalFarmerCost)}
          subtitle="Payable to farmers"
          icon={Scale}
          accent="gold"
        />
        <StatCard
          title="Truck, Labour & Other"
          value={formatCurrency(totalExtraExpenses)}
          subtitle="Tracked separately"
          icon={IndianRupee}
          accent="dark"
        />
        <StatCard
          title="Pending Farmer Dues"
          value={formatCurrency(totalPending)}
          subtitle="Farmer leaf balance"
          icon={IndianRupee}
          accent="red"
        />
      </div>

      {/* Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchData()}
              placeholder="Search purchase # or farmer name..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Payment Status</option>
            <option value="PAID">Paid</option>
            <option value="PARTIAL">Partial</option>
            <option value="PENDING">Pending</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#7A857D] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-[#E5E9E2] text-[#245C3A]"
            />
            Show Archived
          </label>
          <Button variant="secondary" onClick={fetchData}>
            Filter
          </Button>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-3.5 py-3.5 font-semibold">Ref #</th>
                  <th className="text-left px-3.5 py-3.5 font-semibold">Date</th>
                  <th className="text-left px-3.5 py-3.5 font-semibold">Farmer</th>
                  <th className="text-right px-3.5 py-3.5 font-semibold">Quantity</th>
                  <th className="text-right px-3.5 py-3.5 font-semibold">Rate</th>
                  <th className="text-right px-3.5 py-3.5 font-semibold">Farmer Cost</th>
                  <th className="text-right px-3.5 py-3.5 font-semibold">Truck Rent</th>
                  <th className="text-right px-3.5 py-3.5 font-semibold">Labour Cost</th>
                  <th className="text-right px-3.5 py-3.5 font-semibold">Other Exp.</th>
                  <th className="text-right px-3.5 py-3.5 font-semibold">Farmer Balance</th>
                  <th className="text-center px-3.5 py-3.5 font-semibold">Status</th>
                  <th className="text-center px-3.5 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {purchases.map((p) => {
                  const farmerCost = Number(p.purchaseAmount) || 0;
                  const farmerBalance = Math.max(0, farmerCost - (Number(p.amountPaid) || 0));
                  const labourVal = Number(p.labourCost ?? p.transportCost ?? 0);
                  return (
                    <tr key={p.id} className="hover:bg-[#F8F7F0]/60">
                      <td className="px-3.5 py-3.5 font-mono text-xs font-bold text-[#245C3A] whitespace-nowrap">
                        {p.purchaseNumber}
                        {p.isArchived && (
                          <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-sans text-[10px]">
                            Archived
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 text-[#7A857D] whitespace-nowrap">
                        {formatDate(p.purchaseDate)}
                      </td>
                      <td className="px-3.5 py-3.5 font-medium text-[#202B24] whitespace-nowrap">
                        {p.farmerName}
                      </td>
                      <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                        {formatNumber(p.tobaccoQuantity)} {p.quantityUnit}
                      </td>
                      <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                        {formatCurrency(p.ratePerUnit)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right font-bold text-[#202B24] whitespace-nowrap">
                        {formatCurrency(farmerCost)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#7A857D] whitespace-nowrap">
                        {formatCurrency(p.truckRent || 0)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#7A857D] whitespace-nowrap">
                        {formatCurrency(labourVal)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right text-[#7A857D] whitespace-nowrap">
                        {formatCurrency(p.otherExpenses || 0)}
                      </td>
                      <td className="px-3.5 py-3.5 text-right font-semibold text-red-700 whitespace-nowrap">
                        {farmerBalance > 0 ? formatCurrency(farmerBalance) : '₹0'}
                      </td>
                      <td className="px-3.5 py-3.5 text-center">
                        <PaymentStatusBadge status={p.paymentStatus} />
                      </td>
                      <td className="px-3.5 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setViewing(p)}
                            className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10"
                            title="View Breakdown"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg text-[#7A857D] hover:bg-[#F8F7F0] hover:text-[#202B24]"
                            title="Edit Purchase"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {farmerBalance > 0 && (
                            <button
                              onClick={() => {
                                setError('');
                                setPayModal({ ...p, remainingPayment: farmerBalance });
                                setPayAmount(String(farmerBalance));
                              }}
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                              title="Record Farmer Payment"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {!p.isArchived && (
                            <>
                              <button
                                onClick={() => openArchiveConfirmation(p)}
                                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                                title="Archive Purchase & Batch"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openDeleteConfirmation(p)}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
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
        )}
      </Card>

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
              value={form.purchaseDate}
              onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Tobacco Quantity"
              type="number"
              step="0.01"
              min="0.1"
              required
              value={form.tobaccoQuantity}
              onChange={(e) => setForm({ ...form, tobaccoQuantity: e.target.value })}
              placeholder="e.g. 500"
            />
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
              value={form.truckRent}
              onChange={(e) => setForm({ ...form, truckRent: e.target.value })}
            />
            <Input
              label="Labour Cost (₹)"
              type="number"
              min="0"
              value={form.labourCost}
              onChange={(e) => setForm({ ...form, labourCost: e.target.value })}
            />
            <Input
              label="Other Expenses (₹)"
              type="number"
              min="0"
              value={form.otherExpenses}
              onChange={(e) => setForm({ ...form, otherExpenses: e.target.value })}
            />
          </div>

          {/* Live Financial Summary Box — Farmer Cost Separated from Logistics & Labour */}
          <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-[11px] uppercase text-[#245C3A] font-semibold">
                Farmer Leaf Cost
              </p>
              <p className="text-base font-bold text-[#202B24] mt-0.5">
                {formatCurrency(purchaseAmount)}
              </p>
              <p className="text-[10px] text-[#7A857D]">Payable to farmer</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                Truck / Labour / Other
              </p>
              <p className="text-base font-bold text-[#202B24] mt-0.5">
                {formatCurrency(extraExpensesTotal)}
              </p>
              <p className="text-[10px] text-[#7A857D]">
                {formatCurrency(truck)} • {formatCurrency(labour)} • {formatCurrency(other)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                Overall Business Cost
              </p>
              <p className="text-base font-bold text-[#245C3A] mt-0.5">
                {formatCurrency(totalPurchaseCost)}
              </p>
              <p className="text-[10px] text-[#7A857D]">Leaf + Overhead</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-red-600 font-semibold">
                Farmer Balance Due
              </p>
              <p className="text-base font-bold text-red-700 mt-0.5">
                {formatCurrency(remaining)}
              </p>
              <p className="text-[10px] text-[#7A857D]">Leaf Cost - Paid</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Amount Paid to Farmer (₹)"
              type="number"
              min="0"
              max={purchaseAmount || undefined}
              value={form.amountPaid}
              onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
            />
            <Input
              label="Target Warehouse Location"
              value={form.warehouseLocation}
              onChange={(e) => setForm({ ...form, warehouseLocation: e.target.value })}
              placeholder="e.g. Warehouse-A (Bay 1)"
            />
          </div>

          <Textarea
            label="Purchase Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Moisture grade, leaf color, transport lorry number..."
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E5E9E2]">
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
            <Button type="submit" loading={submitting}>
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
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <div>
                <span className="text-[#7A857D]">Tobacco Quantity:</span>{' '}
                <strong className="ml-1">
                  {formatNumber(viewing.tobaccoQuantity)} {viewing.quantityUnit}
                </strong>
              </div>
              <div>
                <span className="text-[#7A857D]">Rate Per Unit:</span>{' '}
                <strong className="ml-1">{formatCurrency(viewing.ratePerUnit)}</strong>
              </div>
              <div className="col-span-2 pt-2 border-t border-[#E5E9E2] flex justify-between">
                <span className="font-semibold text-[#245C3A]">
                  Farmer Leaf Cost (Quantity × Rate):
                </span>
                <strong className="text-[#245C3A]">
                  {formatCurrency(viewing.purchaseAmount)}
                </strong>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#7A857D] mb-2">
                Separate Procurement Overheads
              </p>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                  <p className="text-xs text-[#7A857D]">Truck Rent</p>
                  <p className="font-bold text-[#202B24] mt-0.5">
                    {formatCurrency(viewing.truckRent || 0)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                  <p className="text-xs text-[#7A857D]">Labour Cost</p>
                  <p className="font-bold text-[#202B24] mt-0.5">
                    {formatCurrency(viewing.labourCost ?? viewing.transportCost ?? 0)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                  <p className="text-xs text-[#7A857D]">Other Expenses</p>
                  <p className="font-bold text-[#202B24] mt-0.5">
                    {formatCurrency(viewing.otherExpenses || 0)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20">
              <span className="font-bold text-[#173F2A]">
                Overall Total Cost (Leaf + Overheads)
              </span>
              <span className="text-xl font-bold text-[#173F2A]">
                {formatCurrency(viewing.totalPurchaseCost)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg border border-[#E5E9E2]">
                <p className="text-xs text-[#7A857D]">Paid to Farmer</p>
                <p className="font-bold text-emerald-700 mt-0.5">
                  {formatCurrency(viewing.amountPaid)}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-[#E5E9E2]">
                <p className="text-xs text-[#7A857D]">Farmer Balance Due</p>
                <p className="font-bold text-red-700 mt-0.5">
                  {formatCurrency(
                    Math.max(
                      0,
                      (Number(viewing.purchaseAmount) || 0) -
                        (Number(viewing.amountPaid) || 0)
                    )
                  )}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-[#E5E9E2] flex flex-col items-center justify-center">
                <p className="text-xs text-[#7A857D] mb-1">Status</p>
                <PaymentStatusBadge status={viewing.paymentStatus} />
              </div>
            </div>

            {viewing.notes && (
              <p className="text-xs text-[#7A857D] bg-[#F8F7F0] p-3 rounded-lg">
                <strong className="text-[#202B24]">Notes:</strong> {viewing.notes}
              </p>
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
        title="Record Farmer Payment"
        subtitle={`${payModal?.purchaseNumber} — ${payModal?.farmerName}`}
        size="sm"
      >
        {payModal && (
          <form onSubmit={handleUpdatePayment} className="space-y-4">
            {error && (
              <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
            )}
            <div className="p-3.5 rounded-xl bg-[#F8F7F0] text-sm flex justify-between">
              <span className="text-[#7A857D]">Farmer Leaf Balance:</span>
              <span className="font-bold text-red-700">
                {formatCurrency(payModal.remainingPayment)}
              </span>
            </div>
            <Input
              label="Payment Amount (₹)"
              type="number"
              step="0.01"
              min="1"
              max={payModal.remainingPayment}
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPayModal(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Confirm Payment
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppLayout>
  );
}
