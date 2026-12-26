'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import { useLanguage } from '@/context/LanguageContext';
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
  IndianRupee,
  Calendar,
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
  const prefersReduced = useReducedMotion();
  const { t, tMethod, tCategory, tWageType } = useLanguage();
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

  const sectionAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle={t('advances.pageTitle')}>
      <motion.div {...sectionAnim(0)}>
        <PageHeader
          title={t('advances.title')}
          description={t('advances.description')}
          actions={
            <Button
              onClick={() => openGiveAdvanceModal()}
              className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] hover:from-[#125537] hover:to-[#081F17] shadow-[0_8px_20px_-6px_rgba(23,107,69,0.5)] hover:-translate-y-0.5 px-4 py-2.5"
            >
              <Plus className="w-4 h-4 text-[#F6E6C6]" />
              {t('advances.giveAdvance')}
            </Button>
          }
        />
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <motion.div {...sectionAnim(0.05)} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title={t('advances.totalAdvancesGiven')}
          value={formatCurrency(totalAdvancesGivenAll)}
          numericValue={totalAdvancesGivenAll}
          formatter={formatCurrency}
          icon={HandCoins}
          accent="gold"
          variant="gold"
          showSparkline
        />
        <StatCard
          title={t('advances.currentAdvanceBalance')}
          value={formatCurrency(totalCurrentOutstanding)}
          numericValue={totalCurrentOutstanding}
          formatter={formatCurrency}
          subtitle={t('advances.totalAcrossAllWorkers')}
          icon={AlertTriangle}
          accent="green"
          variant="deep-emerald"
          showSparkline
        />
        <StatCard
          title={t('advances.workersWithAdvance')}
          value={workersWithBalanceCount}
          numericValue={workersWithBalanceCount}
          formatter={(v) => formatNumber(Math.round(v))}
          icon={Users}
          accent="gold"
          variant="emerald"
          showSparkline
        />
      </motion.div>

      {/* Colored & 3D-Animated Worker-Wise Advance Balance Cards */}
      {workers.length > 0 && (
        <motion.div {...sectionAnim(0.1)}>
          <Card className="p-5 sm:p-6 mb-6 border-[#DFDCD0] shadow-[0_12px_32px_-14px_rgba(11,43,32,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0B2B20] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#C5A46D]" />
                  {t('advances.workerAdvanceBalances')}
                </h3>
                <p className="text-xs text-[#6A7870] mt-0.5">
                  {t('advances.workerAdvanceBalancesDesc')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {workers.map((w, idx) => {
                const balance = Number(w.outstandingAdvance) || 0;
                const hasBalance = balance > 0;
                const isMale = w.workerType === 'MALE';
                const cardTheme = hasBalance
                  ? {
                      surface:
                        'bg-gradient-to-br from-[#FFF9EB] via-[#FDF4DF] to-[#FAF0D4] border-[#C5A46D]/60 shadow-[0_12px_26px_-12px_rgba(155,117,35,0.28)]',
                      topBar: 'from-[#B91C1C] via-[#C5A46D] to-[#9D7B43]',
                      avatar:
                        'bg-gradient-to-br from-[#9D7B43] to-[#6B4F21] text-white ring-2 ring-[#C5A46D]/45',
                      pill: 'bg-white/80 text-[#7B5B21] border-[#C5A46D]/40',
                      balanceColor: 'text-red-700',
                      balanceBg: 'bg-red-50/90 border-red-200/80',
                    }
                  : isMale
                  ? {
                      surface:
                        'bg-gradient-to-br from-[#EFF8F3] via-[#E8EFE9]/85 to-white border-[#176B45]/25 shadow-[0_12px_26px_-12px_rgba(23,107,69,0.22)]',
                      topBar: 'from-[#0B2B20] via-[#176B45] to-[#2C885C]',
                      avatar:
                        'bg-gradient-to-br from-[#176B45] to-[#0B2B20] text-white ring-2 ring-[#C5A46D]/40',
                      pill: 'bg-white/85 text-[#176B45] border-[#176B45]/20',
                      balanceColor: 'text-[#176B45]',
                      balanceBg: 'bg-[#E8EFE9]/80 border-[#176B45]/20',
                    }
                  : {
                      surface:
                        'bg-gradient-to-br from-[#FCF9F0] via-[#F7F0DE] to-white border-[#C5A46D]/40 shadow-[0_12px_26px_-12px_rgba(142,108,50,0.22)]',
                      topBar: 'from-[#C5A46D] via-[#B49158] to-[#176B45]',
                      avatar:
                        'bg-gradient-to-br from-[#B49158] to-[#7A5E2C] text-white ring-2 ring-[#F6E6C6]/60',
                      pill: 'bg-white/85 text-[#8E6C32] border-[#C5A46D]/35',
                      balanceColor: 'text-[#176B45]',
                      balanceBg: 'bg-white/85 border-[#C5A46D]/35',
                    };

                return (
                  <motion.div
                    key={w.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.28,
                      delay: prefersReduced ? 0 : Math.min(idx * 0.045, 0.35),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    whileHover={prefersReduced ? undefined : { y: -4, scale: 1.015 }}
                    className={`relative overflow-hidden rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-shadow duration-200 hover:shadow-[0_18px_36px_-12px_rgba(11,43,32,0.24)] ${cardTheme.surface}`}
                  >
                    {/* Top colored accent hairline */}
                    <div
                      aria-hidden="true"
                      className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${cardTheme.topBar}`}
                    />

                    {/* Subtle ambient sheen */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-8 -top-8 w-24 h-24 rounded-full bg-white/40 blur-2xl"
                    />

                    <div className="relative z-10 flex items-start justify-between gap-3 pt-0.5">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full font-bold text-sm flex items-center justify-center shrink-0 shadow-sm ${cardTheme.avatar}`}
                        >
                          {w.name?.charAt(0)?.toUpperCase() || 'W'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-base font-bold text-[#0B2B20] truncate">{w.name}</p>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 mt-1 rounded-full text-[11px] font-semibold border ${cardTheme.pill}`}
                          >
                            {tCategory(w.workerType)} • {tWageType(w.wageCalculationType)}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`text-right px-2.5 py-1.5 rounded-xl border shrink-0 ${cardTheme.balanceBg}`}
                      >
                        <span className={`text-base sm:text-lg font-extrabold tabular-nums block leading-tight ${cardTheme.balanceColor}`}>
                          {formatCurrency(balance)}
                        </span>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6A7870] mt-0.5">
                          Balance
                        </span>
                      </div>
                    </div>

                    <div className="relative z-10 flex items-center gap-2.5 pt-3 border-t border-black/[0.06]">
                      <Button
                        size="sm"
                        className="flex-1 bg-gradient-to-r from-[#176B45] to-[#0B2B20] hover:from-[#125537] hover:to-[#081F17] border border-[#C5A46D]/35 shadow-sm hover:shadow-md hover:-translate-y-0.5 py-2"
                        onClick={() => openGiveAdvanceModal(w.id)}
                      >
                        <Plus className="w-3.5 h-3.5 text-[#F6E6C6]" />
                        {t('advances.giveAdvance')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-white/90 text-[#0B2B20] border-[#C5A46D]/45 hover:bg-[#F7F5EE] hover:border-[#176B45]/45 hover:-translate-y-0.5 py-2"
                        onClick={() => openWorkerLedger(w.id)}
                      >
                        <History className="w-3.5 h-3.5 text-[#176B45]" />
                        {t('advances.ledger')}
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </Card>
        </motion.div>
      )}

      {/* Simple Payment History (Salary + Advance) */}
      <motion.div {...sectionAnim(0.15)}>
        <Card className="overflow-hidden rounded-2xl border-[#DFDCD0] shadow-[0_14px_38px_-14px_rgba(11,43,32,0.14)]">
          <div className="p-4 sm:p-5 bg-[#FAF9F5] border-b border-[#E4E7DF] space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0B2B20]">
                  {t('advances.paymentHistoryTitle')}
                </h3>
                <p className="text-xs text-[#6A7870] mt-0.5">
                  {t('advances.paymentHistoryDesc')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['THIS_WEEK', 'THIS_MONTH', 'ALL', 'CUSTOM'] as HistoryPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setHistoryPreset(preset)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                      historyPreset === preset
                        ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] text-white border-[#C5A46D]/45 shadow-sm'
                        : 'bg-white text-[#5C6B62] border-[#E2E4DC] hover:text-[#0B2B20] hover:border-[#176B45]/35'
                    }`}
                  >
                    {preset === 'THIS_WEEK'
                      ? t('common.thisWeek')
                      : preset === 'THIS_MONTH'
                      ? t('common.thisMonth')
                      : preset === 'ALL'
                      ? t('common.allTime')
                      : t('common.customDates')}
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
              <table className="w-full text-sm border-collapse">
                <thead className="bg-[#0B2B20] text-[11px] uppercase tracking-[0.09em] text-[#F7F5EE] border-b-2 border-[#C5A46D]">
                  <tr>
                    <th className="text-left px-5 py-3.5 font-semibold">{t('common.date')}</th>
                    <th className="text-left px-5 py-3.5 font-semibold">{t('workers.workerName')}</th>
                    <th className="text-left px-5 py-3.5 font-semibold">{t('workerPortal.transactionType')}</th>
                    <th className="text-right px-5 py-3.5 font-semibold">{t('common.amount')}</th>
                    <th className="text-left px-5 py-3.5 font-semibold">{t('salaries.paymentMethod')}</th>
                    <th className="text-left px-5 py-3.5 font-semibold">{t('common.notes')}</th>
                    <th className="text-right px-5 py-3.5 font-semibold">{t('common.receipt')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE6] bg-white">
                  {historyItems.map((tx, idx) => (
                    <motion.tr
                      key={tx.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.2,
                        delay: prefersReduced ? 0 : Math.min(idx * 0.025, 0.2),
                      }}
                      className="bg-white even:bg-[#F7F5EE]/55 hover:bg-[#E8EFE9]/60 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-[#6A7870] whitespace-nowrap">
                        {formatDate(tx.date)}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-[#0B2B20]">{tx.workerName}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant={tx.transactionType === 'SALARY' ? 'green' : 'gold'}>
                          {tx.transactionType === 'SALARY' ? 'Salary' : 'Advance'}
                        </Badge>
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-bold tabular-nums ${
                          tx.transactionType === 'SALARY' ? 'text-[#176B45]' : 'text-[#8E6C32]'
                        }`}
                      >
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="neutral">{tMethod(tx.paymentMethod)}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#6A7870] max-w-[240px] truncate">
                        {tx.notes || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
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
                          {t('common.details')}
                        </Button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </motion.div>

      {/* SIMPLE GIVE ADVANCE MODAL */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={t('advances.giveAdvance')}
        subtitle={t('advances.description')}
        size="sm"
        headerIcon={<HandCoins className="w-5 h-5" />}
      >
        <form onSubmit={handleConfirmAdvance} className="space-y-4">
          {formError && (
            <AlertBanner type="error" message={formError} onDismiss={() => setFormError('')} />
          )}

          <Select
            label={t('advances.selectWorker')}
            required
            placeholder={t('common.selectPlaceholder')}
            value={form.workerId}
            onChange={(e) => setForm({ ...form, workerId: e.target.value })}
            options={workers.map((w) => ({
              value: w.id,
              label: `${w.name} (${tCategory(w.workerType)})`,
            }))}
          />

          {selectedWorker && (
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white border border-[#C5A46D]/45 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#E8EFE9]/75">{t('workers.workerName')}</p>
                <p className="text-sm font-bold text-white">{selectedWorker.name}</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-wider text-[#E8EFE9]/75">{t('advances.currentAdvanceBalance')}</p>
                <p className="text-base font-extrabold text-[#F6E6C6] tabular-nums">
                  {formatCurrency(selectedWorker.outstandingAdvance || 0)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('advances.amountToGive')}
              leftIcon={IndianRupee}
              type="number"
              min="1"
              step="1"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="e.g. 500"
            />
            <Input
              label={t('advances.paymentDate')}
              leftIcon={Calendar}
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>

          <Select
            label={t('salaries.paymentMethod')}
            value={form.paymentMethod}
            onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            options={[
              { value: 'CASH', label: t('common.cash') },
              { value: 'UPI', label: t('common.upi') },
              { value: 'BANK_TRANSFER', label: t('common.bankTransfer') },
            ]}
          />

          <Textarea
            label={t('common.notes')}
            leftIcon={FileText}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder={t('common.notes')}
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#C5A46D]/25">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              loading={submitting}
              className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/45 shadow-md"
            >
              <CheckCircle2 className="w-4 h-4 text-[#F6E6C6]" />
              {t('advances.confirmAdvance')}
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
