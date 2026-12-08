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
import { Plus, Printer, Wallet, HandCoins, CheckCircle2, Calculator, AlertTriangle } from 'lucide-react';

export default function SalariesPage() {
  const [salaries, setSalaries] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Default week bounds (last 7 days)
  const defaultEnd = toInputDate();
  const dStart = new Date();
  dStart.setDate(dStart.getDate() - 6);
  const defaultStart = toInputDate(dStart);

  // Generate Salary Modal
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [form, setForm] = useState({
    workerId: '',
    weekStartDate: defaultStart,
    weekEndDate: defaultEnd,
    totalWork: '0',
    grossSalary: '0',
    previousOutstandingAdvance: 0,
    newAdvance: '0',
    amountPaid: '0',
    notes: '',
  });

  // Printable Payslip Modal
  const [payslip, setPayslip] = useState<any>(null);

  // Pay Remaining Salary Modal
  const [payModal, setPayModal] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (statusFilter) params.paymentStatus = statusFilter;
      const [salRes, wRes] = await Promise.all([
        api.get('/salaries', { params }),
        api.get('/workers'),
      ]);
      setSalaries(salRes.data.data || []);
      setWorkers(wRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  // Fetch live server preview when worker or week changes
  const fetchPreview = async (workerId: string, start: string, end: string) => {
    if (!workerId || !start || !end) return;
    setPreviewLoading(true);
    try {
      const res = await api.post('/salaries/preview', {
        workerId,
        weekStartDate: start,
        weekEndDate: end,
      });
      const data = res.data.data;
      setForm((prev) => ({
        ...prev,
        workerId,
        weekStartDate: start,
        weekEndDate: end,
        totalWork: String(data.totalWork || 0),
        grossSalary: String(data.grossSalary || 0),
        previousOutstandingAdvance: Number(data.previousOutstandingAdvance || 0),
        newAdvance: '0',
        amountPaid: String(data.netSalary || 0),
      }));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  const selectedWorker = workers.find((w) => w.id === form.workerId);

  // Real-time exact domain salary formulas
  const grossSalary = Number(form.grossSalary) || 0;
  const previousAdvance = Number(form.previousOutstandingAdvance) || 0;
  const newAdvance = Number(form.newAdvance) || 0;
  const totalAvailableAdvance = previousAdvance + newAdvance;
  const advanceDeduction = Math.min(grossSalary, totalAvailableAdvance);
  const netSalary = Math.max(0, grossSalary - advanceDeduction);
  const carryForwardAdvance = Math.max(0, totalAvailableAdvance - advanceDeduction);
  const amountPaid = Number(form.amountPaid) || 0;
  const remainingSalary = Math.max(0, netSalary - amountPaid);

  const handleWorkChange = (val: string) => {
    const units = Number(val) || 0;
    const rate = Number(selectedWorker?.defaultRate) || 0;
    const newGross = units * rate;
    const newDed = Math.min(newGross, previousAdvance + newAdvance);
    const newNet = Math.max(0, newGross - newDed);
    setForm((prev) => ({
      ...prev,
      totalWork: val,
      grossSalary: String(newGross),
      amountPaid: String(newNet),
    }));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/salaries/generate', {
        workerId: form.workerId,
        weekStartDate: form.weekStartDate,
        weekEndDate: form.weekEndDate,
        totalWork: Number(form.totalWork),
        grossSalary: Number(form.grossSalary),
        newAdvance: Number(form.newAdvance || 0),
        amountPaid: Number(form.amountPaid || 0),
        notes: form.notes,
      });
      setSuccess('Weekly salary generated! Advance deduction & carry-forward updated automatically.');
      setFormOpen(false);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayRemaining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    setSubmitting(true);
    try {
      await api.patch(`/salaries/${payModal.id}/pay`, {
        amountPaid: Number(payAmount),
      });
      setSuccess('Remaining salary payment recorded.');
      setPayModal(null);
      setPayAmount('');
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const totalPaid = salaries.reduce((s, x) => s + (Number(x.amountPaid) || 0), 0);
  const totalDeducted = salaries.reduce((s, x) => s + (Number(x.advanceDeduction) || 0), 0);
  const totalPending = salaries.reduce((s, x) => s + (Number(x.remainingSalary) || 0), 0);

  return (
    <AppLayout pageTitle="Weekly Salary Management">
      <PageHeader
        title="Weekly Payroll & Advance Settlement"
        description="Automated weekly salary calculation with advance offset, non-negative payable safeguard, and balance carry-forward."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            Generate Weekly Salary
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard title="Statements Generated" value={salaries.length} icon={Calculator} accent="dark" />
        <StatCard title="Total Salaries Paid" value={formatCurrency(totalPaid)} icon={Wallet} accent="green" />
        <StatCard title="Total Advances Recovered" value={formatCurrency(totalDeducted)} icon={HandCoins} accent="gold" />
        <StatCard title="Pending Salary Dues" value={formatCurrency(totalPending)} icon={AlertTriangle} accent="red" />
      </div>

      {/* Filter Bar */}
      <Card className="p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Payment Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PARTIAL">Partial</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>
        <p className="text-xs text-[#7A857D]">
          Duplicate generation for the same worker &amp; week is automatically blocked by the backend.
        </p>
      </Card>

      {/* Salaries Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading weekly salary statements..." />
        ) : salaries.length === 0 ? (
          <EmptyState
            title="No salary statements generated"
            description="Generate your first weekly worker salary statement with automatic advance deduction."
            action={<Button onClick={() => setFormOpen(true)}><Plus className="w-4 h-4" /> Generate Weekly Salary</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Slip #</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Worker &amp; Period</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Gross</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Adv. Deducted</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Net Payable</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Paid</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Carry-Fwd Adv.</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Status</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {salaries.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">{s.salaryNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#202B24]">{s.workerName}</p>
                      <p className="text-xs text-[#7A857D]">
                        {formatDate(s.weekStartDate)} – {formatDate(s.weekEndDate)} ({formatNumber(s.totalWork)} units)
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium">{formatCurrency(s.grossSalary)}</td>
                    <td className="px-4 py-3.5 text-right text-[#9B7523] font-medium">-{formatCurrency(s.advanceDeduction)}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#202B24]">{formatCurrency(s.netSalary)}</td>
                    <td className="px-4 py-3.5 text-right text-emerald-700 font-semibold">{formatCurrency(s.amountPaid)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-red-700">
                      {s.outstandingAdvance > 0 ? formatCurrency(s.outstandingAdvance) : '₹0'}
                    </td>
                    <td className="px-4 py-3.5 text-center"><PaymentStatusBadge status={s.paymentStatus} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button onClick={() => setPayslip(s)} className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10" title="Print Salary Statement">
                          <Printer className="w-4 h-4" />
                        </button>
                        {s.remainingSalary > 0 && (
                          <button
                            onClick={() => {
                              setPayModal(s);
                              setPayAmount(String(s.remainingSalary));
                            }}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                            title="Settle Remaining Salary"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Generate Weekly Salary Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Generate Weekly Worker Salary"
        subtitle="Automatically pulls outstanding advances and calculates deductions safely"
        size="lg"
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Select Worker"
              required
              placeholder="-- Choose Worker --"
              value={form.workerId}
              onChange={(e) => fetchPreview(e.target.value, form.weekStartDate, form.weekEndDate)}
              options={workers.map((w) => ({
                value: w.id,
                label: `${w.name} (${w.workerType} • Adv: ₹${w.outstandingAdvance})`,
              }))}
            />
            <Input
              label="Week Start Date"
              type="date"
              required
              value={form.weekStartDate}
              onChange={(e) => {
                setForm({ ...form, weekStartDate: e.target.value });
                if (form.workerId) fetchPreview(form.workerId, e.target.value, form.weekEndDate);
              }}
            />
            <Input
              label="Week End Date"
              type="date"
              required
              value={form.weekEndDate}
              onChange={(e) => {
                setForm({ ...form, weekEndDate: e.target.value });
                if (form.workerId) fetchPreview(form.workerId, form.weekStartDate, e.target.value);
              }}
            />
          </div>

          {previewLoading && <p className="text-xs text-[#245C3A]">Fetching worker logs &amp; advance ledger...</p>}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={
                selectedWorker?.wageCalculationType === 'PUDI_COUNT'
                  ? `Total Pudi (Rate ₹${selectedWorker.defaultRate})`
                  : selectedWorker?.wageCalculationType === 'DAILY_WAGE'
                  ? `Working Days (Rate ₹${selectedWorker.defaultRate})`
                  : 'Total Work Units'
              }
              type="number"
              step="0.5"
              min="0"
              required
              value={form.totalWork}
              onChange={(e) => handleWorkChange(e.target.value)}
            />
            <Input
              label="Gross Weekly Salary (₹)"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.grossSalary}
              onChange={(e) => setForm({ ...form, grossSalary: e.target.value })}
            />
            <Input
              label="New Advance This Week (₹)"
              type="number"
              min="0"
              value={form.newAdvance}
              onChange={(e) => setForm({ ...form, newAdvance: e.target.value })}
            />
          </div>

          {/* Live Automated Salary & Advance Deduction Breakdown */}
          <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] space-y-2.5 text-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
              Automated Salary &amp; Advance Deduction Breakdown
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <p className="text-xs text-[#7A857D]">Previous Outstanding Adv.</p>
                <p className="font-bold text-[#202B24]">{formatCurrency(previousAdvance)}</p>
              </div>
              <div>
                <p className="text-xs text-[#7A857D]">Total Available Advance</p>
                <p className="font-bold text-[#202B24]">{formatCurrency(totalAvailableAdvance)}</p>
              </div>
              <div>
                <p className="text-xs text-[#9B7523] font-semibold">Advance Deducted</p>
                <p className="font-bold text-[#9B7523]">-{formatCurrency(advanceDeduction)}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[#245C3A]/10 border border-[#245C3A]/20">
                <p className="text-xs text-[#173F2A] font-semibold">Net Payable Salary</p>
                <p className="text-lg font-bold text-[#173F2A]">{formatCurrency(netSalary)}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
                <p className="text-xs text-red-700 font-semibold">Carry-Forward Advance</p>
                <p className="text-lg font-bold text-red-700">{formatCurrency(carryForwardAdvance)}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-[#E5E9E2]">
                <p className="text-xs text-[#7A857D]">Remaining Salary Unpaid</p>
                <p className="text-lg font-bold text-[#202B24]">{formatCurrency(remainingSalary)}</p>
              </div>
            </div>
            {totalAvailableAdvance > grossSalary && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded-lg">
                Advance exceeds weekly earnings. Payable salary is floored at ₹0 and{' '}
                <strong>{formatCurrency(carryForwardAdvance)}</strong> will automatically carry forward.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Amount Paid Now (₹)"
              type="number"
              min="0"
              max={netSalary}
              required
              value={form.amountPaid}
              onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
            />
            <Input
              label="Remarks / Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Cash handover / UPI ref..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Confirm &amp; Issue Salary</Button>
          </div>
        </form>
      </Modal>

      {/* Printable Salary Statement Modal */}
      <Modal
        isOpen={!!payslip}
        onClose={() => setPayslip(null)}
        title="Weekly Salary Statement"
        subtitle={payslip?.salaryNumber}
        size="md"
      >
        {payslip && (
          <div className="space-y-5 print-container">
            <div className="text-center border-b border-[#E5E9E2] pb-4">
              <h2 className="text-xl font-bold text-[#173F2A]">J&V AGRO INDUSTRIES</h2>
              <p className="text-xs text-[#D4A84B] font-semibold uppercase tracking-widest">
                Rooted in Tradition. Built on Trust.
              </p>
              <p className="text-xs text-[#7A857D] mt-1">Weekly Worker Salary Statement</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-[#7A857D]">Statement #:</span> <strong className="ml-1 font-mono">{payslip.salaryNumber}</strong></div>
              <div className="text-right"><span className="text-[#7A857D]">Date Issued:</span> <strong className="ml-1">{formatDate(payslip.createdAt)}</strong></div>
              <div><span className="text-[#7A857D]">Worker Name:</span> <strong className="ml-1">{payslip.workerName}</strong></div>
              <div className="text-right"><span className="text-[#7A857D]">Week Period:</span> <strong className="ml-1">{formatDate(payslip.weekStartDate)} – {formatDate(payslip.weekEndDate)}</strong></div>
            </div>

            <div className="border border-[#E5E9E2] rounded-xl overflow-hidden text-sm">
              <div className="flex justify-between px-4 py-2.5 bg-[#F8F7F0] border-b border-[#E5E9E2]">
                <span>Total Work Completed</span>
                <strong>{formatNumber(payslip.totalWork)} units/days</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2]">
                <span>Gross Weekly Earnings</span>
                <strong>{formatCurrency(payslip.grossSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-[#7A857D]">
                <span>Previous Outstanding Advance + New Advance</span>
                <span>{formatCurrency(payslip.previousOutstandingAdvance)} + {formatCurrency(payslip.newAdvance)} = {formatCurrency(payslip.totalAdvance)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-[#9B7523]">
                <span>Less: Advance Deduction</span>
                <strong>-{formatCurrency(payslip.advanceDeduction)}</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#245C3A]/10 font-bold text-[#173F2A] border-b border-[#E5E9E2]">
                <span>Net Payable Salary</span>
                <span className="text-base">{formatCurrency(payslip.netSalary)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-emerald-700">
                <span>Amount Paid</span>
                <strong>{formatCurrency(payslip.amountPaid)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-red-700">
                <span>Outstanding Advance Carried Forward</span>
                <strong>{formatCurrency(payslip.outstandingAdvance)}</strong>
              </div>
            </div>

            <div className="flex justify-between pt-6 text-xs text-[#7A857D]">
              <div className="border-t border-[#7A857D] pt-1 w-36 text-center">Worker Signature</div>
              <div className="border-t border-[#7A857D] pt-1 w-36 text-center">Authorized Signatory</div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setPayslip(null)}>Close</Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Statement
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Settle Remaining Salary Modal */}
      <Modal
        isOpen={!!payModal}
        onClose={() => setPayModal(null)}
        title="Settle Pending Salary Balance"
        subtitle={`${payModal?.salaryNumber} — ${payModal?.workerName}`}
        size="sm"
      >
        {payModal && (
          <form onSubmit={handlePayRemaining} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F8F7F0] flex justify-between text-sm">
              <span className="text-[#7A857D]">Remaining Payable:</span>
              <strong className="text-red-700">{formatCurrency(payModal.remainingSalary)}</strong>
            </div>
            <Input
              label="Amount Being Paid (₹)"
              type="number"
              step="0.01"
              min="1"
              max={payModal.remainingSalary}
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

