'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import {
  formatCurrency,
  formatNumber,
  formatDate,
  toInputDate,
  PROCESSING_STAGES,
} from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import { useActiveBatch } from '@/context/BatchContext';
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
  TablePagination,
} from '@/components/ui';
import {
  Plus,
  IndianRupee,
  Users,
  CheckCircle2,
  Clock,
  Search,
  Edit2,
  Trash2,
  Lock,
  RotateCcw,
  Layers,
} from 'lucide-react';

const PROCESSING_PAGE_SIZE = 10;

const STAGE_ORDER_MAP: Record<string, number> = {
  Urikkaradhu: 1,
  Perikkaradhu: 2,
  'Pudi Katra': 3,
  Karupatti: 4,
  Ambram: 5,
  'Muttai Kattudhal': 6,
};

export default function ProcessingPage() {
  const prefersReduced = useReducedMotion();
  const { selectedBatchId, batchVersion, refreshBatches } = useActiveBatch();
  const { t, tStage, tCategory, tWageType } = useLanguage();
  const [stageCards, setStageCards] = useState<any[]>([]);
  const [totals, setTotals] = useState({
    totalWorkerSalary: 0,
    settledWorkerSalary: 0,
    pendingWorkerSalary: 0,
    totalUnits: 0,
    totalEntries: 0,
    uniqueWorkersCount: 0,
  });
  const [entries, setEntries] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [workerTypeFilter, setWorkerTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState(() => selectedBatchId || '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Log / Edit Stage Worker Salary Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<any>(null);
  const [salaryManuallyEdited, setSalaryManuallyEdited] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    processingStage: PROCESSING_STAGES[0],
    processingDate: toInputDate(),
    workerId: '',
    unitsCount: '1',
    rateApplied: '',
    totalSalary: '',
    batchId: '',
    notes: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (stageFilter) params.stage = stageFilter;
      if (workerTypeFilter) params.workerType = workerTypeFilter;
      if (statusFilter) params.status = statusFilter;
      if (batchFilter) params.batchId = batchFilter;
      if (search.trim()) params.search = search.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [stageRes, workersRes, batchRes] = await Promise.all([
        api.get('/processing/stage-workers', { params }),
        api.get('/workers'),
        api.get('/inventory').catch(() => ({ data: { data: [] } })),
      ]);

      const payload = stageRes.data.data || {};
      setStageCards(payload.stageCards || []);
      setTotals(
        payload.totals || {
          totalWorkerSalary: 0,
          settledWorkerSalary: 0,
          pendingWorkerSalary: 0,
          totalUnits: 0,
          totalEntries: 0,
          uniqueWorkersCount: 0,
        }
      );
      setEntries(payload.entries || []);
      setWorkers(workersRes.data.data || []);
      setBatches(batchRes.data?.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setBatchFilter(selectedBatchId || '');
  }, [selectedBatchId, batchVersion]);

  useEffect(() => {
    if (selectedBatchId && batchFilter !== selectedBatchId) return;
    setPage(1);
    fetchData();
  }, [stageFilter, workerTypeFilter, statusFilter, batchFilter, startDate, endDate, selectedBatchId, batchVersion]);

  const activeWorkers = workers.filter((w) => w.status === 'ACTIVE');
  const openBatches = batches.filter((b) => !b.isArchived && !b.isCompleted);

  const openAddModal = (defaultStage?: string) => {
    const firstWorker = activeWorkers[0] || workers[0] || null;
    const rate = firstWorker ? Number(firstWorker.defaultRate) || 0 : 0;
    const units = 1;
    setEditingEntry(null);
    setSalaryManuallyEdited(false);
    setFormError('');
    setForm({
      processingStage: defaultStage || stageFilter || PROCESSING_STAGES[0],
      processingDate: toInputDate(),
      workerId: firstWorker?.id || '',
      unitsCount: String(units),
      rateApplied: firstWorker ? String(rate) : '0',
      totalSalary: firstWorker ? String(units * rate) : '0',
      batchId: selectedBatchId || batchFilter || '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (entry: any) => {
    if (entry.isSettled) {
      setError(
        `This entry is already settled in salary slip ${entry.salaryNumber || ''} and cannot be edited.`
      );
      return;
    }
    setEditingEntry(entry);
    setSalaryManuallyEdited(
      Math.abs(Number(entry.totalEarnings) - Number(entry.unitsCount) * Number(entry.rateApplied)) >
        0.01
    );
    setFormError('');
    setForm({
      processingStage: entry.stage,
      processingDate: entry.dateYmd || toInputDate(entry.date),
      workerId: entry.workerId,
      unitsCount: String(entry.unitsCount),
      rateApplied: String(entry.rateApplied),
      totalSalary: String(entry.totalEarnings),
      batchId: entry.batchId || '',
      notes: entry.notes || '',
    });
    setModalOpen(true);
  };

  const handleWorkerChange = (workerId: string) => {
    const w = workers.find((item) => item.id === workerId);
    const nextRate = w ? Number(w.defaultRate) || 0 : 0;
    const units = Number(form.unitsCount) || 1;
    setForm((prev) => ({
      ...prev,
      workerId,
      rateApplied: String(nextRate),
      ...(salaryManuallyEdited ? {} : { totalSalary: String(units * nextRate) }),
    }));
  };

  const handleUnitsOrRateChange = (field: 'unitsCount' | 'rateApplied', val: string) => {
    setForm((prev) => {
      const nextUnits = field === 'unitsCount' ? Number(val) || 0 : Number(prev.unitsCount) || 0;
      const nextRate = field === 'rateApplied' ? Number(val) || 0 : Number(prev.rateApplied) || 0;
      return {
        ...prev,
        [field]: val,
        ...(salaryManuallyEdited ? {} : { totalSalary: String(nextUnits * nextRate) }),
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const units = Number(form.unitsCount);
    const rate = Number(form.rateApplied || 0);
    const totalSal = Number(form.totalSalary || 0);

    if (!form.workerId) {
      setFormError('Please select a worker.');
      return;
    }
    if (isNaN(units) || units <= 0) {
      setFormError('Quantity / Units must be greater than zero.');
      return;
    }
    if (isNaN(totalSal) || totalSal < 0) {
      setFormError('Worker salary amount cannot be negative.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingEntry) {
        await api.put(`/processing/stage-workers/${editingEntry.id}`, {
          processingStage: form.processingStage,
          processingDate: form.processingDate,
          unitsCount: units,
          rateApplied: rate,
          totalSalary: totalSal,
          batchId: form.batchId || '',
          notes: form.notes,
        });
        setSuccess(`Updated worker salary entry under stage "${form.processingStage}".`);
      } else {
        await api.post('/processing/stage-workers', {
          processingStage: form.processingStage,
          processingDate: form.processingDate,
          workerId: form.workerId,
          unitsCount: units,
          rateApplied: rate,
          totalSalary: totalSal,
          batchId: form.batchId || undefined,
          notes: form.notes,
        });
        setSuccess(
          `Worker salary recorded under "${form.processingStage}" and synced to Workers & Weekly Salaries.`
        );
      }
      setModalOpen(false);
      await Promise.all([fetchData(), refreshBatches()]);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entry: any) => {
    if (entry.isSettled) {
      setError(
        `This entry is already settled in salary slip ${entry.salaryNumber || ''} and cannot be deleted.`
      );
      return;
    }
    if (!confirm(`Delete ${entry.workerName}'s ${entry.stage} salary log (${formatCurrency(entry.totalEarnings)})?`)) {
      return;
    }
    try {
      await api.delete(`/processing/stage-workers/${entry.id}`);
      setSuccess('Stage worker salary entry deleted.');
      await Promise.all([fetchData(), refreshBatches()]);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStageFilter('');
    setWorkerTypeFilter('');
    setStatusFilter('');
    setBatchFilter(selectedBatchId || '');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const selectedFormWorker = workers.find((w) => w.id === form.workerId);
  const totalPages = Math.max(1, Math.ceil(entries.length / PROCESSING_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedEntries = entries.slice(
    (currentPage - 1) * PROCESSING_PAGE_SIZE,
    currentPage * PROCESSING_PAGE_SIZE
  );

  const kpiAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          whileHover: { y: -4, scale: 1.015 },
          transition: { duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle={t('processing.pageTitle')} backdrop="luxury-ivory">
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <PageHeader
          title={t('processing.title')}
          description={t('processing.description')}
          actions={
            <Button
              onClick={() => openAddModal()}
              className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] hover:from-[#125537] hover:to-[#081F17] text-white shadow-[0_8px_20px_-6px_rgba(23,107,69,0.5)] hover:-translate-y-0.5 transition-all"
            >
              <Plus className="w-4 h-4 text-[#F6E6C6]" />
              {t('processing.logStageSalary')}
            </Button>
          }
        />
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <motion.div {...kpiAnim(0.03)}>
          <StatCard
            title={t('processing.totalStageWorkerSalary')}
            value={formatCurrency(totals.totalWorkerSalary)}
            numericValue={Number(totals.totalWorkerSalary) || 0}
            formatter={(v) => formatCurrency(Math.round(v))}
            subtitle={`${totals.totalEntries}`}
            icon={IndianRupee}
            accent="dark"
            variant="deep-emerald"
            showSparkline
          />
        </motion.div>
        <motion.div {...kpiAnim(0.08)}>
          <StatCard
            title={t('processing.pendingWeeklyPayout')}
            value={formatCurrency(totals.pendingWorkerSalary)}
            numericValue={Number(totals.pendingWorkerSalary) || 0}
            formatter={(v) => formatCurrency(Math.round(v))}
            subtitle={t('common.pending')}
            icon={Clock}
            accent="gold"
            variant="gold"
            showSparkline
          />
        </motion.div>
        <motion.div {...kpiAnim(0.13)}>
          <StatCard
            title={t('processing.settledWorkerSalary')}
            value={formatCurrency(totals.settledWorkerSalary)}
            numericValue={Number(totals.settledWorkerSalary) || 0}
            formatter={(v) => formatCurrency(Math.round(v))}
            subtitle={t('common.settled')}
            icon={CheckCircle2}
            accent="green"
            variant="emerald"
            showSparkline
          />
        </motion.div>
        <motion.div {...kpiAnim(0.18)}>
          <StatCard
            title={t('processing.workersInProcessing')}
            value={totals.uniqueWorkersCount}
            numericValue={Number(totals.uniqueWorkersCount) || 0}
            formatter={(v) => formatNumber(Math.round(v))}
            subtitle={`${formatNumber(totals.totalUnits)}`}
            icon={Users}
            accent="dark"
            showSparkline
            glass
          />
        </motion.div>
      </div>

      {/* 6 Ordered Processing Stage Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {(stageCards.length > 0
          ? stageCards
          : PROCESSING_STAGES.map((stage, idx) => ({
              order: idx + 1,
              stage,
              totalSalary: 0,
              pendingSalary: 0,
              settledSalary: 0,
              workerCount: 0,
              entryCount: 0,
            }))
        ).map((card, idx) => {
          const active = stageFilter === card.stage;
          return (
            <motion.button
              key={card.stage}
              type="button"
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={prefersReduced ? undefined : { y: -3, scale: 1.015 }}
              whileTap={prefersReduced ? undefined : { scale: 0.985 }}
              transition={{ duration: 0.28, delay: 0.05 + idx * 0.035 }}
              onClick={() => setStageFilter(active ? '' : card.stage)}
              className={`relative overflow-hidden text-left p-3.5 rounded-2xl border transition-all duration-200 ${
                active
                  ? 'bg-gradient-to-br from-[#0B2B20] via-[#124A35] to-[#176B45] text-white border-[#C5A46D] shadow-[0_12px_24px_-8px_rgba(11,43,32,0.45)]'
                  : 'bg-white text-[#0B2B20] border-[#DFDCD0] shadow-[0_4px_14px_-6px_rgba(11,43,32,0.12)] hover:border-[#C5A46D]/80 hover:shadow-[0_10px_22px_-8px_rgba(197,164,109,0.28)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`text-[11px] font-bold truncate ${
                    active ? 'text-[#F6E6C6]' : 'text-[#176B45]'
                  }`}
                >
                  {card.order}. {tStage(card.stage)}
                </span>
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[10px] font-bold shrink-0 ${
                    active
                      ? 'bg-[#C5A46D]/25 text-[#F6E6C6] border border-[#C5A46D]/45'
                      : 'bg-[#E8EFE9] text-[#176B45]'
                  }`}
                >
                  {card.order}
                </span>
              </div>
              <p className="text-lg font-bold mt-1.5 tabular-nums">{formatCurrency(card.totalSalary)}</p>
              <p className={`text-[11px] mt-0.5 ${active ? 'text-white/80' : 'text-[#6A7870]'}`}>
                {card.workerCount} • {card.entryCount}
              </p>
              {card.pendingSalary > 0 && (
                <p
                  className={`text-[10px] font-semibold mt-1 tabular-nums ${
                    active ? 'text-[#F6E6C6]' : 'text-amber-700'
                  }`}
                >
                  {t('common.pending')}: {formatCurrency(card.pendingSalary)}
                </p>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Filters */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.14 }}
      >
        <Card className="p-4 mb-6 border-[#DFDCD0] bg-white/95 shadow-[0_10px_26px_-14px_rgba(11,43,32,0.16)]">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6A7870] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setPage(1);
                    fetchData();
                  }
                }}
                placeholder={t('processing.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all"
              />
            </div>

            <select
              aria-label={t('processing.processingStage')}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-white text-[#0B2B20] font-medium focus:outline-none focus:border-[#176B45] transition-colors"
            >
              <option value="">{t('processing.allStages')}</option>
              {PROCESSING_STAGES.map((st, idx) => (
                <option key={st} value={st}>
                  {idx + 1}. {tStage(st)}
                </option>
              ))}
            </select>

            <select
              aria-label={t('workers.category')}
              value={workerTypeFilter}
              onChange={(e) => setWorkerTypeFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-white text-[#0B2B20] font-medium focus:outline-none focus:border-[#176B45] transition-colors"
            >
              <option value="">{t('workers.allCategories')}</option>
              <option value="MALE">{t('common.male')} ({t('common.pieceRate')})</option>
              <option value="FEMALE">{t('common.female')} ({t('common.dailyWage')})</option>
            </select>

            <select
              aria-label={t('common.status')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-white text-[#0B2B20] font-medium focus:outline-none focus:border-[#176B45] transition-colors"
            >
              <option value="">{t('processing.allStatus')}</option>
              <option value="UNSETTLED">{t('processing.unsettled')}</option>
              <option value="SETTLED">{t('common.settled')}</option>
            </select>

            <select
              aria-label={t('processing.linkedBatch')}
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-white text-[#0B2B20] font-medium focus:outline-none focus:border-[#176B45] transition-colors"
            >
              <option value="">{t('common.allBatches')}</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchNumber} ({b.farmerName})
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label={t('common.startDate')}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-white text-[#0B2B20] focus:outline-none focus:border-[#176B45] transition-colors"
            />
            <input
              type="date"
              aria-label={t('common.endDate')}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-white text-[#0B2B20] focus:outline-none focus:border-[#176B45] transition-colors"
            />

            <Button
              variant="secondary"
              onClick={() => {
                setPage(1);
                fetchData();
              }}
            >
              {t('common.filter')}
            </Button>
            {(stageFilter || workerTypeFilter || statusFilter || search || startDate || endDate) && (
              <Button variant="ghost" onClick={handleResetFilters} title="Reset Filters">
                <RotateCcw className="w-4 h-4" />
              </Button>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Stage-wise Worker Salary Table */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.18 }}
      >
        <Card className="overflow-hidden border-[#DFDCD0] shadow-[0_14px_34px_-14px_rgba(11,43,32,0.18)]">
          {loading ? (
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[0, 1, 2].map((s) => (
                  <div
                    key={s}
                    className="h-12 rounded-xl bg-gradient-to-r from-[#F7F5EE] via-[#ECE8DA] to-[#F7F5EE] animate-pulse"
                  />
                ))}
              </div>
              <LoadingState message={t('processing.loadingProcessing')} />
            </div>
          ) : entries.length === 0 ? (
            <EmptyState
              title={t('processing.noLogs')}
              description={t('processing.noLogsDesc')}
              action={
                <Button onClick={() => openAddModal()}>
                  <Plus className="w-4 h-4" /> {t('processing.logStageSalary')}
                </Button>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gradient-to-r from-[#0B2B20] to-[#124A35] text-xs uppercase tracking-wider text-[#F7F5EE] border-b-2 border-[#C5A46D]">
                    <tr>
                      <th className="text-left px-4 py-3.5 font-semibold">{t('common.date')}</th>
                      <th className="text-left px-4 py-3.5 font-semibold">{t('processing.processingStage')}</th>
                      <th className="text-left px-4 py-3.5 font-semibold">{t('workers.workerName')}</th>
                      <th className="text-right px-4 py-3.5 font-semibold">{t('processing.unitsCount')}</th>
                      <th className="text-right px-4 py-3.5 font-semibold">{t('processing.rateApplied')}</th>
                      <th className="text-right px-4 py-3.5 font-semibold">{t('processing.totalSalary')}</th>
                      <th className="text-center px-4 py-3.5 font-semibold">{t('common.status')}</th>
                      <th className="text-center px-4 py-3.5 font-semibold">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody
                    key={`proc-salary-page-${currentPage}`}
                    className={`divide-y divide-[#EAECE6] bg-white ${
                      pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                    }`}
                  >
                    {paginatedEntries.map((entry, idx) => {
                      const stageOrder = STAGE_ORDER_MAP[entry.stage] || '';
                      return (
                        <tr
                          key={entry.id}
                          style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                          className="jv-stagger-row even:bg-[#F7F5EE]/45 hover:bg-[#E8EFE9]/55 transition-colors"
                        >
                          <td className="px-4 py-3.5 text-[#5C6B62] whitespace-nowrap">
                            {formatDate(entry.date)}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge variant="green">
                              {stageOrder ? `${stageOrder}. ` : ''}
                              {tStage(entry.stage)}
                            </Badge>
                            {entry.batchNumber && (
                              <span className="ml-1.5 inline-flex px-2 py-0.5 rounded-md bg-[#E8EFE9] text-[#176B45] border border-[#176B45]/15 font-mono text-[10px] font-bold">
                                {entry.batchNumber}
                              </span>
                            )}
                            {entry.rawWorkType !== entry.stage && (
                              <p className="text-[11px] text-[#6A7870] mt-0.5">{entry.rawWorkType}</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-[#0B2B20]">{entry.workerName}</p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span
                                className={`text-[11px] font-semibold ${
                                  entry.workerType === 'MALE' ? 'text-[#176B45]' : 'text-[#8E6C32]'
                                }`}
                              >
                                {tCategory(entry.workerType)} • {tWageType(entry.wageCalculationType)}
                              </span>
                            </div>
                            {entry.notes && (
                              <p className="text-[11px] text-[#6A7870] mt-0.5 truncate max-w-xs">
                                {entry.notes}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-[#0B2B20] font-medium">
                            {formatNumber(entry.unitsCount)}{' '}
                            <span className="text-xs text-[#6A7870] font-normal">
                              {entry.wageCalculationType === 'PUDI_COUNT' ? 'pudi' : 'day(s)'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-[#5C6B62]">
                            {formatCurrency(entry.rateApplied)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-bold tabular-nums text-[#0B2B20]">
                            {formatCurrency(entry.totalEarnings)}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {entry.isSettled ? (
                              <Badge variant="success">
                                Paid {entry.salaryNumber ? `(${entry.salaryNumber})` : ''}
                              </Badge>
                            ) : (
                              <Badge variant="gold">Pending Payout</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {entry.isSettled ? (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] text-[#6A7870] px-2 py-1 rounded-lg bg-[#F7F5EE] border border-[#E4E7DF]"
                                title={`Locked in ${entry.salaryNumber || 'salary slip'}`}
                              >
                                <Lock className="w-3.5 h-3.5 text-[#C5A46D]" />
                                Locked
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(entry)}
                                  className="p-2 rounded-xl bg-[#F7F5EE] text-[#176B45] border border-[#C5A46D]/35 hover:bg-[#176B45] hover:text-white hover:scale-105 active:scale-95 transition-all duration-150"
                                  title="Edit Entry"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(entry)}
                                  className="p-2 rounded-xl bg-red-50 text-red-600 border border-red-200/80 hover:bg-red-600 hover:text-white hover:scale-105 active:scale-95 transition-all duration-150"
                                  title="Delete Entry"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <TablePagination
                currentPage={currentPage}
                totalItems={entries.length}
                pageSize={PROCESSING_PAGE_SIZE}
                itemLabel="entries"
                onPageChange={(nextPage, direction) => {
                  setPageDirection(direction);
                  setPage(nextPage);
                }}
              />
            </>
          )}
        </Card>
      </motion.div>

      {/* Log / Edit Stage Worker Salary Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEntry ? t('processing.editStageSalary') : t('processing.logStageSalary')}
        subtitle={t('processing.description')}
        variant="luxury3d"
        headerIcon={<Layers className="w-5 h-5" />}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <AlertBanner type="error" message={formError} onDismiss={() => setFormError('')} />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={t('processing.processingStage')}
              required
              value={form.processingStage}
              onChange={(e) => setForm({ ...form, processingStage: e.target.value })}
              options={PROCESSING_STAGES.map((st, idx) => ({
                value: st,
                label: `${idx + 1}. ${tStage(st)}`,
              }))}
            />
            <Input
              label={t('processing.processingDate')}
              type="date"
              required
              value={form.processingDate}
              onChange={(e) => setForm({ ...form, processingDate: e.target.value })}
            />
          </div>

          <Select
            label={t('processing.selectWorker')}
            required
            disabled={!!editingEntry}
            value={form.workerId}
            onChange={(e) => handleWorkerChange(e.target.value)}
            options={
              workers.length === 0
                ? [{ value: '', label: t('workers.noWorkers') }]
                : (editingEntry ? workers : activeWorkers).map((w) => ({
                    value: w.id,
                    label: `${w.name} (${tCategory(w.workerType)} — ${tWageType(w.wageCalculationType)} • ₹${w.defaultRate})`,
                  }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={t('processing.unitsCount')}
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.unitsCount}
              onChange={(e) => handleUnitsOrRateChange('unitsCount', e.target.value)}
            />
            <Input
              label={t('processing.rateApplied')}
              type="number"
              step="0.01"
              min="0"
              required
              value={form.rateApplied}
              onChange={(e) => handleUnitsOrRateChange('rateApplied', e.target.value)}
            />
            <Input
              label={t('processing.totalSalary')}
              type="number"
              step="0.01"
              min="0"
              required
              value={form.totalSalary}
              onChange={(e) => {
                setSalaryManuallyEdited(true);
                setForm({ ...form, totalSalary: e.target.value });
              }}
            />
          </div>

          <Select
            label={t('processing.linkedBatch')}
            value={form.batchId}
            onChange={(e) => setForm({ ...form, batchId: e.target.value })}
            options={[
              { value: '', label: `-- ${t('common.optional')} --` },
              ...openBatches.map((b) => ({
                value: b.id,
                label: `${b.batchNumber} • ${b.farmerName} (${formatNumber(b.currentQuantity)} ${b.quantityUnit})`,
              })),
            ]}
          />

          <Textarea
            label={t('common.notes')}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder={t('common.notes')}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={submitting}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
