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
import { Plus, Trash2, Package, IndianRupee, Search, CheckCircle2 } from 'lucide-react';

export default function KaruppattiPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    purchaseDate: toInputDate(),
    supplierName: '',
    supplierPhone: '',
    numberOfMuttai: '',
    ratePerMuttai: '',
    quantity: '',
    amountPaid: '',
    paymentStatus: 'PAID',
    notes: '',
  });

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.supplierName = search;
      if (statusFilter) params.paymentStatus = statusFilter;
      const res = await api.get('/karuppatti', { params });
      setRecords(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [statusFilter]);

  const muttai = Number(form.numberOfMuttai) || 0;
  const rate = Number(form.ratePerMuttai) || 0;
  const totalAmount = muttai * rate;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const paidVal = form.amountPaid !== '' ? Number(form.amountPaid) : totalAmount;
      await api.post('/karuppatti', {
        purchaseDate: form.purchaseDate,
        supplierName: form.supplierName,
        supplierPhone: form.supplierPhone,
        numberOfMuttai: Number(form.numberOfMuttai),
        ratePerMuttai: Number(form.ratePerMuttai),
        quantity: form.quantity ? Number(form.quantity) : undefined,
        amountPaid: paidVal,
        notes: form.notes,
      });
      setSuccess('Karuppatti procurement logged successfully.');
      setFormOpen(false);
      setForm({
        purchaseDate: toInputDate(),
        supplierName: '',
        supplierPhone: '',
        numberOfMuttai: '',
        ratePerMuttai: '',
        quantity: '',
        amountPaid: '',
        paymentStatus: 'PAID',
        notes: '',
      });
      fetchRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async (k: any) => {
    try {
      await api.put(`/karuppatti/${k.id}`, {
        amountPaid: k.totalAmount,
        remainingAmount: 0,
        paymentStatus: 'PAID',
      });
      setSuccess(`Marked ${k.purchaseNumber} as Paid.`);
      fetchRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (k: any) => {
    if (!confirm(`Delete Karuppatti record ${k.purchaseNumber}?`)) return;
    try {
      await api.delete(`/karuppatti/${k.id}`);
      setSuccess('Record deleted.');
      fetchRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const totalMuttai = records.reduce((s, r) => s + (Number(r.numberOfMuttai) || 0), 0);
  const totalSpend = records.reduce((s, r) => s + (Number(r.totalAmount) || 0), 0);
  const totalPending = records.reduce((s, r) => s + (Number(r.remainingAmount) || 0), 0);

  return (
    <AppLayout pageTitle="Karuppatti Procurement">
      <PageHeader
        title="Karuppatti (Palm Jaggery) Management"
        description="Track Karuppatti muttai purchases used in Ambram tobacco curing, supplier records, and payments."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            Add Karuppatti Purchase
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Total Muttai Procured" value={formatNumber(totalMuttai)} icon={Package} accent="gold" />
        <StatCard title="Total Karuppatti Spend" value={formatCurrency(totalSpend)} icon={IndianRupee} accent="dark" />
        <StatCard title="Pending Supplier Dues" value={formatCurrency(totalPending)} icon={IndianRupee} accent="red" />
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
              onKeyDown={(e) => e.key === 'Enter' && fetchRecords()}
              placeholder="Search supplier name..."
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
          <Button variant="secondary" onClick={fetchRecords}>Filter</Button>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading Karuppatti records..." />
        ) : records.length === 0 ? (
          <EmptyState
            title="No Karuppatti purchases logged"
            description="Record palm jaggery muttai purchases from your suppliers."
            action={<Button onClick={() => setFormOpen(true)}><Plus className="w-4 h-4" /> Add Purchase</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Ref #</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Supplier</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Muttai</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Rate / Muttai</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Total Amount</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Status</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {records.map((k) => (
                  <tr key={k.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">{k.purchaseNumber}</td>
                    <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">{formatDate(k.purchaseDate)}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#202B24]">{k.supplierName}</p>
                      {k.supplierPhone && <p className="text-xs text-[#7A857D]">{k.supplierPhone}</p>}
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium">{formatNumber(k.numberOfMuttai)}</td>
                    <td className="px-4 py-3.5 text-right">{formatCurrency(k.ratePerMuttai)}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#202B24]">{formatCurrency(k.totalAmount)}</td>
                    <td className="px-4 py-3.5 text-center"><PaymentStatusBadge status={k.paymentStatus} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        {k.paymentStatus !== 'PAID' && (
                          <button onClick={() => handleMarkPaid(k)} className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50" title="Mark Fully Paid">
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                        <button onClick={() => handleDelete(k)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Delete">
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

      {/* Add Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Record Karuppatti Purchase"
        subtitle="Total Amount = Number of Muttai × Rate Per Muttai"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Purchase Date"
              type="date"
              required
              value={form.purchaseDate}
              onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
            />
            <Input
              label="Supplier Name"
              required
              value={form.supplierName}
              onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
              placeholder="e.g. Udangudi Palm Jaggery Traders"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Number of Muttai"
              type="number"
              min="1"
              required
              value={form.numberOfMuttai}
              onChange={(e) => setForm({ ...form, numberOfMuttai: e.target.value })}
            />
            <Input
              label="Rate Per Muttai (₹)"
              type="number"
              step="0.01"
              min="1"
              required
              value={form.ratePerMuttai}
              onChange={(e) => setForm({ ...form, ratePerMuttai: e.target.value })}
            />
            <Input
              label="Approx. Weight (Kg)"
              type="number"
              min="0"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              placeholder="Optional"
            />
          </div>

          <div className="p-4 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20 flex items-center justify-between">
            <span className="text-sm font-semibold text-[#173F2A]">Calculated Total Amount</span>
            <span className="text-xl font-bold text-[#173F2A]">{formatCurrency(totalAmount)}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Amount Paid (₹)"
              type="number"
              min="0"
              max={totalAmount || undefined}
              value={form.amountPaid}
              onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
              placeholder={String(totalAmount)}
            />
            <Input
              label="Supplier Phone"
              value={form.supplierPhone}
              onChange={(e) => setForm({ ...form, supplierPhone: e.target.value })}
              placeholder="+91 ..."
            />
          </div>

          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Grade, moisture, batch allocation..."
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Save Karuppatti Purchase</Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}

