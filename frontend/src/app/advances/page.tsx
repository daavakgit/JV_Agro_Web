'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, toInputDate } from '@/lib/utils';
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
  StatCard,
} from '@/components/ui';
import { Plus, HandCoins, Users, AlertTriangle } from 'lucide-react';

export default function AdvancesPage() {
  const [advances, setAdvances] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [workerFilter, setWorkerFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    workerId: '',
    amount: '',
    date: toInputDate(),
    paymentMethod: 'CASH',
    reason: '',
    notes: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (workerFilter) params.workerId = workerFilter;
      const [advRes, wRes] = await Promise.all([
        api.get('/advances', { params }),
        api.get('/workers'),
      ]);
      setAdvances(advRes.data.data || []);
      setWorkers(wRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [workerFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/advances', {
        workerId: form.workerId,
        amount: Number(form.amount),
        date: form.date,
        paymentMethod: form.paymentMethod,
        reason: form.reason,
        notes: form.notes,
      });
      setSuccess('Worker advance recorded and added to outstanding recovery ledger.');
      setFormOpen(false);
      setForm({ workerId: '', amount: '', date: toInputDate(), paymentMethod: 'CASH', reason: '', notes: '' });
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const totalDisbursed = advances.reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const workersWithBalance = workers.filter((w) => Number(w.outstandingAdvance) > 0);
  const totalCurrentOutstanding = workers.reduce((s, w) => s + (Number(w.outstandingAdvance) || 0), 0);

  return (
    <AppLayout pageTitle="Worker Advances">
      <PageHeader
        title="Worker Advance Ledger"
        description="Disburse worker advances and monitor live outstanding advance balances carried forward into weekly salaries."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            Record Advance
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Total Advances Issued" value={formatCurrency(totalDisbursed)} icon={HandCoins} accent="gold" />
        <StatCard title="Current Outstanding Balance" value={formatCurrency(totalCurrentOutstanding)} icon={AlertTriangle} accent="red" />
        <StatCard title="Workers With Dues" value={workersWithBalance.length} icon={Users} accent="green" />
      </div>

      {/* Outstanding Worker Balances Summary */}
      {workersWithBalance.length > 0 && (
        <Card className="p-5 mb-6">
          <h3 className="text-sm font-bold text-[#202B24] mb-3">Active Outstanding Worker Balances</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {workersWithBalance.map((w) => (
              <div key={w.id} className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#202B24]">{w.name}</p>
                  <p className="text-xs text-[#7A857D]">{w.workerType} • {w.phone}</p>
                </div>
                <span className="text-base font-bold text-red-700">{formatCurrency(w.outstandingAdvance)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Filter */}
      <Card className="p-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={workerFilter}
            onChange={(e) => setWorkerFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Workers</option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>
      </Card>

      {/* Advance History Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading advance history..." />
        ) : advances.length === 0 ? (
          <EmptyState
            title="No advances recorded"
            description="Record an advance payment when a worker requests funds ahead of weekly salary."
            action={<Button onClick={() => setFormOpen(true)}><Plus className="w-4 h-4" /> Record Advance</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Ref #</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Worker</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Amount</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Method</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Reason / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {advances.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">{a.advanceNumber}</td>
                    <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">{formatDate(a.date)}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#202B24]">{a.workerName}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#9B7523]">{formatCurrency(a.amount)}</td>
                    <td className="px-4 py-3.5"><Badge variant="neutral">{a.paymentMethod}</Badge></td>
                    <td className="px-4 py-3.5 text-xs text-[#7A857D]">{a.reason || a.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Advance Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Disburse Worker Advance"
        subtitle="Automatically added to worker's recoverable advance balance"
        size="sm"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <Select
            label="Select Worker"
            required
            placeholder="-- Choose Worker --"
            value={form.workerId}
            onChange={(e) => setForm({ ...form, workerId: e.target.value })}
            options={workers.map((w) => ({
              value: w.id,
              label: `${w.name} (Current Bal: ₹${w.outstandingAdvance})`,
            }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Advance Amount (₹)"
              type="number"
              min="1"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <Input
              label="Date"
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>
          <Select
            label="Payment Method"
            value={form.paymentMethod}
            onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            options={[
              { value: 'CASH', label: 'Cash' },
              { value: 'UPI', label: 'UPI / GPay' },
              { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
            ]}
          />
          <Textarea
            label="Reason / Remarks"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="e.g. Festival advance, medical emergency..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Confirm Advance</Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}

