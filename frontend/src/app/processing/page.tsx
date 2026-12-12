'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import {
  formatCurrency,
  formatNumber,
  formatDate,
  toInputDate,
  PROCESSING_STAGES,
} from '@/lib/utils';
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

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [workerTypeFilter, setWorkerTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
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
    notes: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (stageFilter) params.stage = stageFilter;
      if (workerTypeFilter) params.workerType = workerTypeFilter;
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [stageRes, workersRes] = await Promise.all([
        api.get('/processing/stage-workers', { params }),
        api.get('/workers'),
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
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchData();
  }, [stageFilter, workerTypeFilter, statusFilter, startDate, endDate]);

  const activeWorkers = workers.filter((w) => w.status === 'ACTIVE');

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
          notes: form.notes,
        });
        setSuccess(
          `Worker salary recorded under "${form.processingStage}" and synced to Workers & Weekly Salaries.`
        );
      }
      setModalOpen(false);
      await fetchData();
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
      await fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStageFilter('');
    setWorkerTypeFilter('');
    setStatusFilter('');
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

  return (
    <AppLayout pageTitle="Processing Management">
      <PageHeader
        title="Processing Stage Worker Salary"
        description="Calculate and log worker salaries directly across the 6 processing stages — no batch calculations required. Synced automatically with Workers & Weekly Salaries."
        actions={
          <Button onClick={() => openAddModal()}>
            <Plus className="w-4 h-4" />
            Log Stage Worker Salary
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Total Stage Worker Salary"
          value={formatCurrency(totals.totalWorkerSalary)}
          subtitle={`${totals.totalEntries} stage work log(s)`}
          icon={IndianRupee}
          accent="dark"
        />
        <StatCard
          title="Pending Weekly Payout"
          value={formatCurrency(totals.pendingWorkerSalary)}
          subtitle="Unsettled worker earnings"
          icon={Clock}
          accent="gold"
        />
        <StatCard
          title="Settled Worker Salary"
          value={formatCurrency(totals.settledWorkerSalary)}
          subtitle="Locked in salary statements"
          icon={CheckCircle2}
          accent="green"
        />
        <StatCard
          title="Workers in Processing"
          value={totals.uniqueWorkersCount}
          subtitle={`${formatNumber(totals.totalUnits)} total units/days`}
          icon={Users}
          accent="dark"
        />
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
        ).map((card) => {
          const active = stageFilter === card.stage;
          return (
            <button
              key={card.stage}
              type="button"
              onClick={() => setStageFilter(active ? '' : card.stage)}
              className={`text-left p-3.5 rounded-xl border transition-all duration-200 active:scale-[0.98] ${
                active
                  ? 'bg-[#245C3A] text-white border-[#173F2A] shadow-sm'
                  : 'bg-white text-[#202B24] border-[#E5E9E2] hover:border-[#245C3A]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`text-[11px] font-bold truncate ${
                    active ? 'text-[#D4A84B]' : 'text-[#245C3A]'
                  }`}
                >
                  {card.order}. {card.stage}
                </span>
              </div>
              <p className="text-lg font-bold mt-1">{formatCurrency(card.totalSalary)}</p>
              <p className={`text-[11px] mt-0.5 ${active ? 'text-white/80' : 'text-[#7A857D]'}`}>
                {card.workerCount} workers • {card.entryCount} logs
              </p>
              {card.pendingSalary > 0 && (
                <p
                  className={`text-[10px] font-semibold mt-1 ${
                    active ? 'text-[#D4A84B]' : 'text-amber-700'
                  }`}
                >
                  Pending: {formatCurrency(card.pendingSalary)}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              placeholder="Search worker name, stage, notes, or slip #..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>

          <select
            aria-label="Filter Stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All 6 Stages</option>
            {PROCESSING_STAGES.map((st, idx) => (
              <option key={st} value={st}>
                {idx + 1}. {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Worker Category"
            value={workerTypeFilter}
            onChange={(e) => setWorkerTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Workers</option>
            <option value="MALE">Male (Piece Rate)</option>
            <option value="FEMALE">Female (Daily Wage)</option>
          </select>

          <select
            aria-label="Filter Payout Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Statuses</option>
            <option value="UNSETTLED">Pending Payout</option>
            <option value="SETTLED">Settled</option>
          </select>

          <input
            type="date"
            aria-label="Start Date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          />
          <input
            type="date"
            aria-label="End Date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          />

          <Button
            variant="secondary"
            onClick={() => {
              setPage(1);
              fetchData();
            }}
          >
            Filter
          </Button>
          {(stageFilter || workerTypeFilter || statusFilter || search || startDate || endDate) && (
            <Button variant="ghost" onClick={handleResetFilters} title="Reset Filters">
              <RotateCcw className="w-4 h-4" />
            </Button>
          )}
        </div>
      </Card>

      {/* Stage-wise Worker Salary Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Calculating processing stage worker salaries..." />
        ) : entries.length === 0 ? (
          <EmptyState
            title="No stage worker salary records found"
            description="Log work for any of the 6 stages (1. Urikkaradhu to 6. Muttai Kattudhal) to calculate worker salaries automatically."
            action={
              <Button onClick={() => openAddModal()}>
                <Plus className="w-4 h-4" /> Log Stage Worker Salary
              </Button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                  <tr>
                    <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Processing Stage</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Worker</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Work / Units</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Rate</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Worker Salary</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Payout Status</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody
                  key={`proc-salary-page-${currentPage}`}
                  className={`divide-y divide-[#E5E9E2] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedEntries.map((entry, idx) => {
                    const stageOrder = STAGE_ORDER_MAP[entry.stage] || '';
                    return (
                      <tr
                        key={entry.id}
                        style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                        className="jv-stagger-row hover:bg-[#F8F7F0]/60 transition-colors"
                      >
                        <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">
                          {formatDate(entry.date)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant="green">
                            {stageOrder ? `${stageOrder}. ` : ''}
                            {entry.stage}
                          </Badge>
                          {entry.rawWorkType !== entry.stage && (
                            <p className="text-[11px] text-[#7A857D] mt-0.5">{entry.rawWorkType}</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#202B24]">{entry.workerName}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`text-[11px] font-medium ${
                                entry.workerType === 'MALE' ? 'text-[#245C3A]' : 'text-[#9B7523]'
                              }`}
                            >
                              {entry.workerType === 'MALE' ? 'Male' : 'Female'} •{' '}
                              {entry.wageCalculationType === 'PUDI_COUNT'
                                ? 'Piece Rate'
                                : 'Daily Wage'}
                            </span>
                          </div>
                          {entry.notes && (
                            <p className="text-[11px] text-[#7A857D] mt-0.5 truncate max-w-xs">
                              {entry.notes}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right text-[#202B24]">
                          {formatNumber(entry.unitsCount)}{' '}
                          <span className="text-xs text-[#7A857D]">
                            {entry.wageCalculationType === 'PUDI_COUNT' ? 'pudi' : 'day(s)'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right text-[#7A857D]">
                          {formatCurrency(entry.rateApplied)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-[#173F2A]">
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
                              className="inline-flex items-center gap-1 text-[11px] text-[#7A857D]"
                              title={`Locked in ${entry.salaryNumber || 'salary slip'}`}
                            >
                              <Lock className="w-3.5 h-3.5" />
                              Locked
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(entry)}
                                className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10 transition-colors"
                                title="Edit Entry"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(entry)}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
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

      {/* Log / Edit Stage Worker Salary Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEntry ? 'Edit Stage Worker Salary' : 'Log Processing Stage Worker Salary'}
        subtitle="Record worker work & salary directly for any of the 6 processing stages — automatically syncs with Workers & Weekly Salaries."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <AlertBanner type="error" message={formError} onDismiss={() => setFormError('')} />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Processing Stage"
              required
              value={form.processingStage}
              onChange={(e) => setForm({ ...form, processingStage: e.target.value })}
              options={PROCESSING_STAGES.map((st, idx) => ({
                value: st,
                label: `${idx + 1}. ${st}`,
              }))}
            />
            <Input
              label="Work Date"
              type="date"
              required
              value={form.processingDate}
              onChange={(e) => setForm({ ...form, processingDate: e.target.value })}
            />
          </div>

          <Select
            label="Worker"
            required
            disabled={!!editingEntry}
            value={form.workerId}
            onChange={(e) => handleWorkerChange(e.target.value)}
            options={
              workers.length === 0
                ? [{ value: '', label: 'No workers registered yet' }]
                : (editingEntry ? workers : activeWorkers).map((w) => ({
                    value: w.id,
                    label: `${w.name} (${w.workerType === 'MALE' ? 'Male — Piece Rate' : 'Female — Daily Wage'} • ₹${w.defaultRate})`,
                  }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={
                selectedFormWorker?.wageCalculationType === 'PUDI_COUNT'
                  ? 'Pudi / Units'
                  : 'Days / Units'
              }
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.unitsCount}
              onChange={(e) => handleUnitsOrRateChange('unitsCount', e.target.value)}
            />
            <Input
              label="Rate (₹)"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.rateApplied}
              onChange={(e) => handleUnitsOrRateChange('rateApplied', e.target.value)}
            />
            <Input
              label="Worker Salary (₹)"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.totalSalary}
              onChange={(e) => {
                setSalaryManuallyEdited(true);
                setForm({ ...form, totalSalary: e.target.value });
              }}
              helperText="Auto: Units × Rate (editable)"
            />
          </div>

          <Textarea
            label="Notes (Optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="e.g. Morning shift, 120 pudi tied..."
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingEntry ? 'Save Changes' : 'Save Worker Salary'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
