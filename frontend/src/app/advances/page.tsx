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
import {
  Plus,
  HandCoins,
  Users,
  AlertTriangle,
  History,
  Printer,
  CheckCircle2,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';

type HistoryPreset = 'ALL' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM';

const formatPaymentMethod = (method?: string) => {
  if (!method) return 'Cash';
  const up = method.toUpperCase();
  if (up === 'UPI') return 'UPI';
  if (up === 'BANK_TRANSFER' || up === 'BANK') return 'Bank Transfer';
  return 'Cash';
};

export default function AdvancesPage() {
  const [workers, setWorkers] = useState<any[]>([]);
  const [historyItems, setHistoryItems] = useState<any[]>([]);
  const [advancesList, setAdvancesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [workerFilter, setWorkerFilter] = useState('');
  const [historyPreset, setHistoryPreset] = useState<HistoryPreset>('THIS_MONTH');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Simple Give Advance Modal
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    workerId: '',
    amount: '',
    date: toInputDate(),
    paymentMethod: 'CASH',
    notes: '',
  });

  // Receipts & Worker Ledger Modal
  const [advanceReceipt, setAdvanceReceipt] = useState<any>(null);
  const [salaryReceipt, setSalaryReceipt] = useState<any>(null);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [selectedLedger, setSelectedLedger] = useState<any>(null);

  const fetchHistory = async (
    wId = workerFilter,
    preset: HistoryPreset = historyPreset,
    sDate = customStart,
    eDate = customEnd
  ) => {
    setHistoryLoading(true);
    try {
      const params: any = { datePreset: preset };
      if (wId) params.workerId = wId;
      if (preset === 'CUSTOM') {
        if (sDate) params.startDate = sDate;
        if (eDate) params.endDate = eDate;
      }
      const res = await api.get('/salaries/history', { params });
      setHistoryItems(res.data.data?.transactions || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [wRes, advRes] = await Promise.all([api.get('/workers'), api.get('/advances')]);
      setWorkers(wRes.data.data || []);
      setAdvancesList(advRes.data.data || []);
      await fetchHistory(workerFilter, historyPreset, customStart, customEnd);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (historyPreset !== 'CUSTOM') {
      fetchHistory(workerFilter, historyPreset, customStart, customEnd);
    }
  }, [workerFilter, historyPreset]);

  const openGiveAdvanceModal = (preselectedWorkerId = '') => {
    setFormError('');
    setForm({
      workerId: preselectedWorkerId,
      amount: '',
      date: toInputDate(),
      paymentMethod: 'CASH',
      notes: '',
    });
    setFormOpen(true);
  };

  const selectedWorker = workers.find((w) => w.id === form.workerId);

  const handleConfirmAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');
    setError('');
    try {
      const prevBal = Number(selectedWorker?.outstandingAdvance || 0);
      const amt = Number(form.amount);
      const res = await api.post('/advances', {
        workerId: form.workerId,
        amount: amt,
        date: form.date,
        paymentMethod: form.paymentMethod,
        reason: form.notes,
        notes: form.notes,
      });

      const created = res.data.data;
      setFormOpen(false);
      setAdvanceReceipt({
        ...created,
        previousBalance: prevBal,
        updatedBalance: prevBal + amt,
      });
      setSuccess(
        `Advance of ${formatCurrency(amt)} given to ${created.workerName}. New advance balance is ${formatCurrency(prevBal + amt)}.`
      );
      await fetchData();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openWorkerLedger = async (workerId: string) => {
    setLedgerModalOpen(true);
    setLedgerLoading(true);
    setSelectedLedger(null);
    try {
      const res = await api.get(`/advances/worker/${workerId}`);
      setSelectedLedger(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
      setLedgerModalOpen(false);
    } finally {
      setLedgerLoading(false);
    }
  };

  const openSalaryReceiptById = async (id: string) => {
    try {
      const res = await api.get(`/salaries/${id}`);
      setSalaryReceipt(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const totalAdvancesGivenAll = advancesList.reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const totalCurrentOutstanding = workers.reduce((s, w) => s + (Number(w.outstandingAdvance) || 0), 0);
  const workersWithBalanceCount = workers.filter((w) => Number(w.outstandingAdvance) > 0).length;

  return (
    <AppLayout pageTitle="Advances">
      <PageHeader
        title="Worker Advances"
        description="Give worker advances on any day of the week and check each worker's advance balance and payment history."
        actions={
          <Button onClick={() => openGiveAdvanceModal()}>
            <Plus className="w-4 h-4" />
            Give Advance
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Total Advances Given"
          value={formatCurrency(totalAdvancesGivenAll)}
          icon={HandCoins}
          accent="gold"
        />
        <StatCard
          title="Current Advance Balance"
          value={formatCurrency(totalCurrentOutstanding)}
          subtitle="Total across all workers"
          icon={AlertTriangle}
          accent="red"
        />
        <StatCard
          title="Workers With Advance"
          value={workersWithBalanceCount}
          icon={Users}
          accent="green"
        />
      </div>

      {/* Simple Worker-Wise Advance Balance Cards */}
      {workers.length > 0 && (
        <Card className="p-5 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#202B24]">Worker Advance Balances</h3>
              <p className="text-xs text-[#7A857D]">
                Click Give Advance to pay an advance to any worker, or view their complete advance ledger.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {workers.map((w) => (
              <div
                key={w.id}
                className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-[#202B24]">{w.name}</p>
                    <p className="text-xs text-[#7A857D]">
                      {w.workerType === 'MALE' ? 'Male' : w.workerType === 'FEMALE' ? 'Female' : 'Other'} •{' '}
                      {w.wageCalculationType === 'PUDI_COUNT' ? 'Piece Rate' : 'Daily Wage'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-lg font-extrabold ${
                        Number(w.outstandingAdvance) > 0 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(w.outstandingAdvance || 0)}
                    </span>
                    <span className="block text-[11px] text-[#7A857D]">Advance Balance</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#E5E9E2]">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => openGiveAdvanceModal(w.id)}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Give Advance
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openWorkerLedger(w.id)}
                  >
                    <History className="w-3.5 h-3.5" />
                    Ledger
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Simple Payment History (Salary + Advance) */}
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5 bg-[#F8F7F0] border-b border-[#E5E9E2] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#173F2A]">
                Payment History (Salaries &amp; Advances)
              </h3>
              <p className="text-xs text-[#7A857D]">
                All salary payouts and advance payments recorded separately for clear tracking.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['THIS_WEEK', 'THIS_MONTH', 'ALL', 'CUSTOM'] as HistoryPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setHistoryPreset(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    historyPreset === preset
                      ? 'bg-[#245C3A] text-white border-[#173F2A]'
                      : 'bg-white text-[#7A857D] border-[#E5E9E2] hover:text-[#202B24]'
                  }`}
                >
                  {preset === 'THIS_WEEK'
                    ? 'This Week'
                    : preset === 'THIS_MONTH'
                    ? 'This Month'
                    : preset === 'ALL'
                    ? 'All History'
                    : 'Custom Range'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px]">
              <Select
                label="Filter by Worker"
                value={workerFilter}
                onChange={(e) => setWorkerFilter(e.target.value)}
                options={[
                  { value: '', label: 'All Workers' },
                  ...workers.map((w) => ({
                    value: w.id,
                    label: `${w.name} (Advance: ₹${w.outstandingAdvance || 0})`,
                  })),
                ]}
              />
            </div>

            {historyPreset === 'CUSTOM' && (
              <>
                <Input
                  label="From Date"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-40"
                />
                <Input
                  label="To Date"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-40"
                />
                <Button
                  size="sm"
                  onClick={() => fetchHistory(workerFilter, 'CUSTOM', customStart, customEnd)}
                >
                  Apply Dates
                </Button>
              </>
            )}
          </div>
        </div>

        {loading || historyLoading ? (
          <LoadingState message="Loading payment history..." />
        ) : historyItems.length === 0 ? (
          <EmptyState
            title="No payments found"
            description="Click Give Advance to pay an advance, or switch to All History."
            action={
              <Button onClick={() => openGiveAdvanceModal()}>
                <Plus className="w-4 h-4" /> Give Advance
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-white text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Date</th>
                  <th className="text-left px-4 py-3 font-semibold">Worker</th>
                  <th className="text-left px-4 py-3 font-semibold">Transaction Type</th>
                  <th className="text-right px-4 py-3 font-semibold">Amount</th>
                  <th className="text-left px-4 py-3 font-semibold">Payment Method</th>
                  <th className="text-left px-4 py-3 font-semibold">Notes</th>
                  <th className="text-right px-4 py-3 font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {historyItems.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">
                      {formatDate(tx.date)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#202B24]">{tx.workerName}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={tx.transactionType === 'SALARY' ? 'green' : 'gold'}>
                        {tx.transactionType === 'SALARY' ? 'Salary' : 'Advance'}
                      </Badge>
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-bold ${
                        tx.transactionType === 'SALARY' ? 'text-[#173F2A]' : 'text-[#9B7523]'
                      }`}
                    >
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="neutral">{formatPaymentMethod(tx.paymentMethod)}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#7A857D] max-w-[240px] truncate">
                      {tx.notes || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          tx.transactionType === 'SALARY'
                            ? openSalaryReceiptById(tx.recordId)
                            : setAdvanceReceipt(tx.details)
                        }
                      >
                        <FileText className="w-3.5 h-3.5" />
                        View Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* SIMPLE GIVE ADVANCE MODAL */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Give Advance"
        subtitle="Give an advance on any day — balances carry forward without automatic salary deduction"
        size="sm"
      >
        <form onSubmit={handleConfirmAdvance} className="space-y-4">
          {formError && (
            <AlertBanner type="error" message={formError} onDismiss={() => setFormError('')} />
          )}

          <Select
            label="Select Worker"
            required
            placeholder="-- Choose Worker --"
            value={form.workerId}
            onChange={(e) => setForm({ ...form, workerId: e.target.value })}
            options={workers.map((w) => ({
              value: w.id,
              label: `${w.name} (${w.workerType === 'MALE' ? 'Male' : 'Female'})`,
            }))}
          />

          {selectedWorker && (
            <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#7A857D]">Worker Name</p>
                <p className="text-sm font-bold text-[#202B24]">{selectedWorker.name}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#7A857D]">Current Advance Balance</p>
                <p className="text-base font-bold text-red-700">
                  {formatCurrency(selectedWorker.outstandingAdvance || 0)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Amount to Give (₹)"
              type="number"
              min="1"
              step="1"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="e.g. 500"
            />
            <Input
              label="Payment Date"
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
              { value: 'UPI', label: 'UPI' },
              { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
            ]}
          />

          <Textarea
            label="Notes (Optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="e.g. Personal need, mid-week advance..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              <CheckCircle2 className="w-4 h-4" />
              Confirm Advance Payment
            </Button>
          </div>
        </form>
      </Modal>

      {/* SIMPLE ADVANCE CONFIRMATION RECEIPT */}
      <Modal
        isOpen={!!advanceReceipt}
        onClose={() => setAdvanceReceipt(null)}
        title="Advance Payment Receipt"
        subtitle={advanceReceipt?.advanceNumber}
        size="sm"
      >
        {advanceReceipt && (
          <div className="space-y-4 print-container">
            <div className="text-center border-b border-[#E5E9E2] pb-3">
              <h2 className="text-lg font-bold text-[#173F2A]">J&V AGRO INDUSTRIES</h2>
              <p className="text-xs text-[#7A857D] mt-0.5">Advance Payment Confirmation</p>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Receipt #:</span>
                <strong className="font-mono text-[#245C3A]">{advanceReceipt.advanceNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Worker Name:</span>
                <strong>{advanceReceipt.workerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Payment Date:</span>
                <strong>{formatDate(advanceReceipt.date)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Payment Method:</span>
                <strong>{formatPaymentMethod(advanceReceipt.paymentMethod)}</strong>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-[#D4A84B]/15 border border-[#D4A84B]/30">
                <span className="font-semibold text-[#202B24]">Advance Amount Given:</span>
                <strong className="text-[#9B7523] text-base">
                  {formatCurrency(advanceReceipt.amount)}
                </strong>
              </div>
              {advanceReceipt.updatedBalance !== undefined ? (
                <div className="flex justify-between p-2.5 rounded-lg bg-red-50 border border-red-200">
                  <span className="font-semibold text-red-700">New Advance Balance:</span>
                  <strong className="text-red-700">
                    {formatCurrency(advanceReceipt.updatedBalance)}
                  </strong>
                </div>
              ) : (
                <div className="flex justify-between">
                  <span className="text-[#7A857D]">Remaining on This Entry:</span>
                  <strong className="text-red-700">
                    {formatCurrency(advanceReceipt.remainingAmount ?? advanceReceipt.amount)}
                  </strong>
                </div>
              )}
              {(advanceReceipt.notes || advanceReceipt.reason) && (
                <p className="text-xs text-[#7A857D]">
                  <strong>Notes:</strong> {advanceReceipt.notes || advanceReceipt.reason}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setAdvanceReceipt(null)}>
                Done
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* SALARY RECEIPT MODAL (When viewing Salary from Payment History) */}
      <Modal
        isOpen={!!salaryReceipt}
        onClose={() => setSalaryReceipt(null)}
        title="Weekly Salary Receipt"
        subtitle={salaryReceipt?.salaryNumber}
        size="md"
      >
        {salaryReceipt && (
          <div className="space-y-4 print-container">
            <div className="text-center border-b border-[#E5E9E2] pb-3">
              <h2 className="text-lg font-bold text-[#173F2A]">J&V AGRO INDUSTRIES</h2>
              <p className="text-xs text-[#7A857D] mt-0.5">Salary Payment Receipt</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8F7F0] p-3.5 rounded-xl border border-[#E5E9E2]">
              <div>
                <span className="text-[#7A857D] block">Receipt #</span>
                <strong className="font-mono text-[#245C3A]">{salaryReceipt.salaryNumber}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Date</span>
                <strong>{formatDate(salaryReceipt.paymentDate || salaryReceipt.createdAt)}</strong>
              </div>
              <div>
                <span className="text-[#7A857D] block">Worker</span>
                <strong>{salaryReceipt.workerName}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Salary Week</span>
                <strong>
                  {formatDate(salaryReceipt.weekStartDate)} – {formatDate(salaryReceipt.weekEndDate)}
                </strong>
              </div>
            </div>
            <div className="border border-[#E5E9E2] rounded-xl overflow-hidden text-sm">
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2]">
                <span>Weekly Salary Amount</span>
                <strong>{formatCurrency(salaryReceipt.grossSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2]">
                <span>Total Advance</span>
                <strong>
                  {formatCurrency(
                    salaryReceipt.totalAdvance ??
                      (Number(salaryReceipt.previousOutstandingAdvance) || 0) +
                        (Number(salaryReceipt.newAdvance) || 0)
                  )}
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-[#9B7523]">
                <span>Advance Deduction</span>
                <strong>-{formatCurrency(salaryReceipt.advanceDeduction)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] font-semibold">
                <span>Net Salary Payable</span>
                <strong>{formatCurrency(salaryReceipt.netSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#245C3A]/10 font-bold text-[#173F2A] border-b border-[#E5E9E2]">
                <span>Salary Paid</span>
                <span>{formatCurrency(salaryReceipt.amountPaid)}</span>
              </div>
              {Number(salaryReceipt.remainingSalary) > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-amber-700">
                  <span>Pending Salary Balance</span>
                  <strong>{formatCurrency(salaryReceipt.remainingSalary)}</strong>
                </div>
              )}
              <div className="flex justify-between px-4 py-2.5 text-red-700">
                <span>Remaining Advance Balance</span>
                <strong>{formatCurrency(salaryReceipt.outstandingAdvance)}</strong>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setSalaryReceipt(null)}>Close</Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* WORKER ADVANCE LEDGER MODAL */}
      <Modal
        isOpen={ledgerModalOpen}
        onClose={() => setLedgerModalOpen(false)}
        title={selectedLedger?.worker ? `${selectedLedger.worker.name} — Advance Ledger` : 'Advance Ledger'}
        subtitle={
          selectedLedger?.worker
            ? `Current Advance Balance: ${formatCurrency(selectedLedger.summary?.currentOutstandingAdvance || 0)}`
            : ''
        }
        size="xl"
      >
        {ledgerLoading || !selectedLedger ? (
          <LoadingState message="Loading worker advance ledger..." />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-xs text-[#7A857D]">Total Advances Given</p>
                <p className="text-lg font-bold text-[#9B7523]">
                  {formatCurrency(selectedLedger.summary.totalAdvancesIssued)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-700">Deducted from Salaries</p>
                <p className="text-lg font-bold text-emerald-800">
                  {formatCurrency(selectedLedger.summary.totalRecoveredFromSalary)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                <p className="text-xs text-red-700">Remaining Advance Balance</p>
                <p className="text-lg font-bold text-red-800">
                  {formatCurrency(selectedLedger.summary.currentOutstandingAdvance)}
                </p>
              </div>
            </div>

            {selectedLedger.ledger?.length === 0 ? (
              <p className="text-xs text-[#7A857D] p-6 bg-[#F8F7F0] rounded-xl text-center border border-[#E5E9E2]">
                No advances recorded for this worker yet.
              </p>
            ) : (
              <div className="border border-[#E5E9E2] rounded-xl overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                    <tr>
                      <th className="text-left px-3.5 py-2.5">Date</th>
                      <th className="text-left px-3.5 py-2.5">Ref #</th>
                      <th className="text-left px-3.5 py-2.5">Type</th>
                      <th className="text-left px-3.5 py-2.5">Method</th>
                      <th className="text-right px-3.5 py-2.5">Amount</th>
                      <th className="text-right px-3.5 py-2.5">Balance After</th>
                      <th className="text-left px-3.5 py-2.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E9E2]">
                    {selectedLedger.ledger.map((ev: any) => (
                      <tr key={ev.id}>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">{formatDate(ev.date)}</td>
                        <td className="px-3.5 py-2.5 font-mono font-bold text-[#245C3A]">
                          {ev.referenceNumber}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {ev.entryType === 'ADVANCE_GIVEN' ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#9B7523]">
                              <ArrowUpRight className="w-3.5 h-3.5" /> Advance Given
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <ArrowDownLeft className="w-3.5 h-3.5" /> Deducted in Salary
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <Badge variant="neutral">{formatPaymentMethod(ev.paymentMethod)}</Badge>
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-bold ${
                            ev.amount > 0 ? 'text-[#9B7523]' : 'text-emerald-700'
                          }`}
                        >
                          {ev.amount > 0
                            ? `+${formatCurrency(ev.amount)}`
                            : `-${formatCurrency(Math.abs(ev.amount))}`}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold">
                          {formatCurrency(ev.runningBalance)}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#7A857D]">{ev.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-[#E5E9E2]">
              <Button
                size="sm"
                onClick={() => {
                  setLedgerModalOpen(false);
                  openGiveAdvanceModal(selectedLedger.worker.id);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Give Advance to {selectedLedger.worker.name}
              </Button>
              <Button variant="secondary" onClick={() => setLedgerModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
