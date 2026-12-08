'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate, PROCESSING_STAGES } from '@/lib/utils';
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
import { Plus, Factory, IndianRupee, Users, Layers } from 'lucide-react';

export default function ProcessingPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [stageSummary, setStageSummary] = useState<Record<string, any>>({});
  const [batches, setBatches] = useState<any[]>([]);
  const [configuredRates, setConfiguredRates] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    batchId: '',
    processingStage: PROCESSING_STAGES[0],
    processingDate: toInputDate(),
    quantity: '',
    maleWorkers: '0',
    femaleWorkers: '0',
    labourRate: '',
    otherExpenses: '0',
    notes: '',
    updateBatchStatus: true,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (stageFilter) params.stage = stageFilter;
      const [recRes, sumRes, batRes, setRes] = await Promise.all([
        api.get('/processing', { params }),
        api.get('/processing/stages-summary'),
        api.get('/inventory', { params: { inStockOnly: true } }),
        api.get('/settings'),
      ]);
      setRecords(recRes.data.data || []);
      setStageSummary(sumRes.data.data || {});
      setBatches(batRes.data.data || []);
      const rates = setRes.data.data?.processingRates || {};
      setConfiguredRates(rates);
      if (!form.labourRate && rates[PROCESSING_STAGES[0]]) {
        setForm((prev) => ({ ...prev, labourRate: String(rates[PROCESSING_STAGES[0]]) }));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [stageFilter]);

  const handleStageChange = (stage: string) => {
    const defaultRate = configuredRates[stage];
    setForm((prev) => ({
      ...prev,
      processingStage: stage,
      labourRate: defaultRate !== undefined ? String(defaultRate) : prev.labourRate,
    }));
  };

  const handleBatchChange = (batchId: string) => {
    const selected = batches.find((b) => b.id === batchId);
    setForm((prev) => ({
      ...prev,
      batchId,
      quantity: selected ? String(selected.currentQuantity) : prev.quantity,
    }));
  };

  const qty = Number(form.quantity) || 0;
  const rate = Number(form.labourRate) || 0;
  const other = Number(form.otherExpenses) || 0;
  const estLabour = qty * rate;
  const estTotal = estLabour + other;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/processing', {
        batchId: form.batchId,
        processingStage: form.processingStage,
        processingDate: form.processingDate,
        quantity: Number(form.quantity),
        maleWorkers: Number(form.maleWorkers || 0),
        femaleWorkers: Number(form.femaleWorkers || 0),
        labourRate: Number(form.labourRate || 0),
        otherExpenses: Number(form.otherExpenses || 0),
        notes: form.notes,
        updateBatchStatus: form.updateBatchStatus,
      });
      setSuccess(`Processing stage "${form.processingStage}" recorded successfully.`);
      setFormOpen(false);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const totalCostAll = records.reduce(
    (sum, r) => sum + (Number(r.totalLabourCost) || 0) + (Number(r.otherExpenses) || 0),
    0
  );
  const totalQtyAll = records.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

  return (
    <AppLayout pageTitle="Processing Operations">
      <PageHeader
        title="Tobacco Processing Management"
        description="Track stage-wise leaf processing (Urikkaradhu through Muttai Maathudhal), worker deployment, and labour costs."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            Add Processing Entry
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Processing Entries" value={records.length} icon={Factory} accent="green" />
        <StatCard title="Total Volume Processed" value={`${formatNumber(totalQtyAll)} Kg`} icon={Layers} accent="gold" />
        <StatCard title="Total Processing Cost" value={formatCurrency(totalCostAll)} icon={IndianRupee} accent="dark" />
      </div>

      {/* Stage-wise Expense Breakdown Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {PROCESSING_STAGES.map((stage) => {
          const info = stageSummary[stage] || { totalQuantity: 0, totalCost: 0, recordCount: 0 };
          return (
            <button
              key={stage}
              onClick={() => setStageFilter(stageFilter === stage ? '' : stage)}
              className={`text-left p-3.5 rounded-xl border transition-all ${
                stageFilter === stage
                  ? 'bg-[#245C3A] text-white border-[#173F2A] shadow-sm'
                  : 'bg-white text-[#202B24] border-[#E5E9E2] hover:border-[#245C3A]/40'
              }`}
            >
              <p className={`text-[11px] font-bold truncate ${stageFilter === stage ? 'text-[#D4A84B]' : 'text-[#245C3A]'}`}>
                {stage}
              </p>
              <p className="text-base font-bold mt-1">{formatCurrency(info.totalCost)}</p>
              <p className={`text-[11px] mt-0.5 ${stageFilter === stage ? 'text-white/80' : 'text-[#7A857D]'}`}>
                {formatNumber(info.totalQuantity)} Kg • {info.recordCount} runs
              </p>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading processing logs..." />
        ) : records.length === 0 ? (
          <EmptyState
            title="No processing records found"
            description="Log a processing stage against any active warehouse batch."
            action={<Button onClick={() => setFormOpen(true)}><Plus className="w-4 h-4" /> Add Processing Entry</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Batch #</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Processing Stage</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Quantity</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Workers (M / F)</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Rate</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Labour Cost</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Other Exp.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">{formatDate(r.processingDate)}</td>
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">{r.batchNumber}</td>
                    <td className="px-4 py-3.5"><Badge variant="green">{r.processingStage}</Badge></td>
                    <td className="px-4 py-3.5 text-right font-medium">{formatNumber(r.quantity)} Kg</td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#202B24]">
                        <Users className="w-3.5 h-3.5 text-[#7A857D]" /> {r.maleWorkers}M / {r.femaleWorkers}F
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">{formatCurrency(r.labourRate)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#202B24]">{formatCurrency(r.totalLabourCost)}</td>
                    <td className="px-4 py-3.5 text-right text-[#7A857D]">{formatCurrency(r.otherExpenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Processing Entry Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Add Processing Stage Record"
        subtitle="Rates auto-populate from configurable Settings and can be adjusted per batch"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Select Inventory Batch"
              required
              placeholder="-- Select Active Batch --"
              value={form.batchId}
              onChange={(e) => handleBatchChange(e.target.value)}
              options={batches.map((b) => ({
                value: b.id,
                label: `${b.batchNumber} — ${b.farmerName} (${b.currentQuantity} ${b.quantityUnit} avail)`,
              }))}
            />
            <Select
              label="Processing Stage"
              required
              value={form.processingStage}
              onChange={(e) => handleStageChange(e.target.value)}
              options={PROCESSING_STAGES.map((st) => ({ value: st, label: st }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Processing Date"
              type="date"
              required
              value={form.processingDate}
              onChange={(e) => setForm({ ...form, processingDate: e.target.value })}
            />
            <Input
              label="Quantity Processed (Kg)"
              type="number"
              step="0.01"
              min="0.1"
              required
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            />
            <Input
              label="Labour Rate / Unit (₹)"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.labourRate}
              onChange={(e) => setForm({ ...form, labourRate: e.target.value })}
              helperText="Editable from Settings default"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Male Workers Count"
              type="number"
              min="0"
              value={form.maleWorkers}
              onChange={(e) => setForm({ ...form, maleWorkers: e.target.value })}
            />
            <Input
              label="Female Workers Count"
              type="number"
              min="0"
              value={form.femaleWorkers}
              onChange={(e) => setForm({ ...form, femaleWorkers: e.target.value })}
            />
            <Input
              label="Other Expenses (₹)"
              type="number"
              min="0"
              value={form.otherExpenses}
              onChange={(e) => setForm({ ...form, otherExpenses: e.target.value })}
            />
          </div>

          <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#7A857D]">Calculated Labour Cost</p>
              <p className="text-lg font-bold text-[#202B24]">{formatCurrency(estLabour)}</p>
            </div>
            <div>
              <p className="text-xs text-[#245C3A] font-semibold">Total Stage Cost (Labour + Other)</p>
              <p className="text-xl font-bold text-[#245C3A]">{formatCurrency(estTotal)}</p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-[#202B24] cursor-pointer">
            <input
              type="checkbox"
              checked={form.updateBatchStatus}
              onChange={(e) => setForm({ ...form, updateBatchStatus: e.target.checked })}
              className="w-4 h-4 accent-[#245C3A]"
            />
            <span>Automatically advance batch inventory status to <strong>{form.processingStage}</strong></span>
          </label>

          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Shift supervisor notes, quality observations..."
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Save Processing Entry</Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
