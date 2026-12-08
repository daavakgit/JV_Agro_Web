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
  PaymentStatusBadge,
  StatCard,
} from '@/components/ui';
import { Plus, Search, Eye, Trash2, ShoppingBag, Scale, IndianRupee, CheckCircle2 } from 'lucide-react';

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Add Purchase Modal
  const [formOpen, setFormOpen] = useState(false);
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

  // View / Payment Modal
  const [viewing, setViewing] = useState<any>(null);
  const [payModal, setPayModal] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (statusFilter) params.paymentStatus = statusFilter;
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
  }, [statusFilter]);

  // Live Calculations
  const qty = Number(form.tobaccoQuantity) || 0;
  const rate = Number(form.ratePerUnit) || 0;
  const truck = Number(form.truckRent) || 0;
  const labour = Number(form.labourCost) || 0;
  const other = Number(form.otherExpenses) || 0;
  const purchaseAmount = qty * rate;
  const totalPurchaseCost = purchaseAmount + truck + labour + other;
  const paid = Number(form.amountPaid) || 0;
  const remaining = Math.max(0, totalPurchaseCost - paid);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/purchases', {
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
      });
      setSuccess('Tobacco purchase recorded and Inventory Batch automatically created.');
      setFormOpen(false);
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
    try {
      const newTotalPaid = (Number(payModal.amountPaid) || 0) + Number(payAmount);
      const totalCost = Number(payModal.totalPurchaseCost);
      const newStatus = newTotalPaid >= totalCost ? 'PAID' : newTotalPaid > 0 ? 'PARTIAL' : 'PENDING';
      const newRemaining = Math.max(0, totalCost - newTotalPaid);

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

  const handleDelete = async (p: any) => {
    if (!confirm(`Delete purchase ${p.purchaseNumber}?`)) return;
    try {
      await api.delete(`/purchases/${p.id}`);
      setSuccess(`Purchase ${p.purchaseNumber} deleted.`);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const totalQty = purchases.reduce((s, p) => s + (Number(p.tobaccoQuantity) || 0), 0);
  const totalCost = purchases.reduce((s, p) => s + (Number(p.totalPurchaseCost) || 0), 0);
  const totalPending = purchases.reduce((s, p) => s + (Number(p.remainingPayment) || 0), 0);

  return (
    <AppLayout pageTitle="Tobacco Purchases">
      <PageHeader
        title="Tobacco Leaf Procurement"
        description="Record farmer leaf purchases, transport overheads, and automatically generate warehouse batches."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            Record Purchase
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard title="Purchase Entries" value={purchases.length} icon={ShoppingBag} accent="green" />
        <StatCard title="Total Quantity" value={`${formatNumber(totalQty)} Kg`} icon={Scale} accent="gold" />
        <StatCard title="Total Purchase Cost" value={formatCurrency(totalCost)} icon={IndianRupee} accent="dark" />
        <StatCard title="Pending Farmer Dues" value={formatCurrency(totalPending)} icon={IndianRupee} accent="red" />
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
          <Button variant="secondary" onClick={fetchData}>Filter</Button>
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
            action={<Button onClick={() => setFormOpen(true)}><Plus className="w-4 h-4" /> Record Purchase</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Ref #</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Farmer</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Quantity</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Rate</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Total Cost</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Balance</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Status</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">{p.purchaseNumber}</td>
                    <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">{formatDate(p.purchaseDate)}</td>
                    <td className="px-4 py-3.5 font-medium text-[#202B24]">{p.farmerName}</td>
                    <td className="px-4 py-3.5 text-right">{formatNumber(p.tobaccoQuantity)} {p.quantityUnit}</td>
                    <td className="px-4 py-3.5 text-right">{formatCurrency(p.ratePerUnit)}</td>
                    <td className="px-4 py-3.5 text-right font-bold">{formatCurrency(p.totalPurchaseCost)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-red-700">
                      {p.remainingPayment > 0 ? formatCurrency(p.remainingPayment) : '₹0'}
                    </td>
                    <td className="px-4 py-3.5 text-center"><PaymentStatusBadge status={p.paymentStatus} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button onClick={() => setViewing(p)} className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10" title="View Breakdown">
                          <Eye className="w-4 h-4" />
                        </button>
                        {p.remainingPayment > 0 && (
                          <button
                            onClick={() => {
                              setPayModal(p);
                              setPayAmount(String(p.remainingPayment));
                            }}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                            title="Record Payment"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                        <button onClick={() => handleDelete(p)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Purchase Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Record New Tobacco Purchase"
        subtitle="Creates an inventory batch automatically upon submission"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Select Farmer"
              required
              placeholder="-- Choose Registered Farmer --"
              value={form.farmerId}
              onChange={(e) => setForm({ ...form, farmerId: e.target.value })}
              options={farmers.map((f) => ({ value: f.id, label: `${f.name} (${f.village})` }))}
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

          {/* Live Financial Summary Box */}
          <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-[11px] uppercase text-[#7A857D] font-semibold">Leaf Amount</p>
              <p className="font-bold text-[#202B24] mt-0.5">{formatCurrency(purchaseAmount)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-[#7A857D] font-semibold">Truck, Labour &amp; Other</p>
              <p className="font-bold text-[#202B24] mt-0.5">{formatCurrency(truck + labour + other)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-[#245C3A] font-semibold">Total Cost</p>
              <p className="text-base font-bold text-[#245C3A] mt-0.5">{formatCurrency(totalPurchaseCost)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-red-600 font-semibold">Remaining Due</p>
              <p className="font-bold text-red-700 mt-0.5">{formatCurrency(remaining)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Amount Paid Immediately (₹)"
              type="number"
              min="0"
              max={totalPurchaseCost || undefined}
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
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Save Purchase &amp; Generate Batch</Button>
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
              <div><span className="text-[#7A857D]">Tobacco Quantity:</span> <strong className="ml-1">{formatNumber(viewing.tobaccoQuantity)} {viewing.quantityUnit}</strong></div>
              <div><span className="text-[#7A857D]">Rate Per Unit:</span> <strong className="ml-1">{formatCurrency(viewing.ratePerUnit)}</strong></div>
              <div><span className="text-[#7A857D]">Leaf Purchase Amount:</span> <strong className="ml-1">{formatCurrency(viewing.purchaseAmount)}</strong></div>
              <div><span className="text-[#7A857D]">Truck Rent:</span> <strong className="ml-1">{formatCurrency(viewing.truckRent)}</strong></div>
              <div><span className="text-[#7A857D]">Labour Cost:</span> <strong className="ml-1">{formatCurrency(viewing.labourCost ?? viewing.transportCost)}</strong></div>
              <div><span className="text-[#7A857D]">Other Expenses:</span> <strong className="ml-1">{formatCurrency(viewing.otherExpenses)}</strong></div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20">
              <span className="font-bold text-[#173F2A]">Total Purchase Cost</span>
              <span className="text-xl font-bold text-[#173F2A]">{formatCurrency(viewing.totalPurchaseCost)}</span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg border border-[#E5E9E2]">
                <p className="text-xs text-[#7A857D]">Amount Paid</p>
                <p className="font-bold text-emerald-700 mt-0.5">{formatCurrency(viewing.amountPaid)}</p>
              </div>
              <div className="p-3 rounded-lg border border-[#E5E9E2]">
                <p className="text-xs text-[#7A857D]">Balance Due</p>
                <p className="font-bold text-red-700 mt-0.5">{formatCurrency(viewing.remainingPayment)}</p>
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
            <div className="p-3.5 rounded-xl bg-[#F8F7F0] text-sm flex justify-between">
              <span className="text-[#7A857D]">Remaining Balance:</span>
              <span className="font-bold text-red-700">{formatCurrency(payModal.remainingPayment)}</span>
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
              <Button type="button" variant="secondary" onClick={() => setPayModal(null)}>Cancel</Button>
              <Button type="submit" loading={submitting}>Confirm Payment</Button>
            </div>
          </form>
        )}
      </Modal>
    </AppLayout>
  );
}

