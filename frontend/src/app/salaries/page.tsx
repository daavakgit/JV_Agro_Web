'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  PageHeader,
  Button,
  Input,
  Select,
  Modal,
  LoadingState,
  EmptyState,
  AlertBanner,
  Badge,
  PaymentStatusBadge,
  StatCard,
  TablePagination,
} from '@/components/ui';
import {
  Printer,
  Wallet,
  HandCoins,
  Users,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ShieldAlert,
  History,
  FileText,
  Lock,
  ArrowLeft,
  Eye,
} from 'lucide-react';

interface PayrollPeriodOption {
  weekStartDate: string;
  weekEndDate: string;
  startDayName: string;
  endDayName: string;
  label: string;
  isCurrentWeek: boolean;
}

interface SheetRow {
  workerId: string;
  workerName: string;
  workerType: string;
  wageCalculationType: string;
  defaultRate: number;
  status: string;
  weekStartDate: string;
  weekEndDate: string;
  periodLabel: string;
  rowState: 'SETTLED' | 'ALL_LOGS_SETTLED' | 'INVALID_PERIOD' | 'READY';
  settledSalary: any | null;
  priorSlipsInWeek?: any[];
  salaryNumber: string | null;
  totalWork: number;
  grossEarnedSalary: number;
  previousAdvanceBalance: number;
  advancesGivenDuringWeek: number;
  totalOutstandingAdvance: number;
  maxRecoverableAdvance: number;
  advanceRecovery: number;
  netSalaryPayable: number;
  salaryPaid: number;
  remainingSalary: number;
  remainingAdvanceBalance: number;
  paymentStatus: string;
  eligibleLogs: any[];
  advancesInPeriod: any[];
  conflictMessage: string | null;
}

type HistoryPreset = 'ALL' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM';

const QUICK_DEDUCTION_PRESETS = [0, 200, 500, 1000];
const SHEET_PAGE_SIZE = 10;

const formatPaymentMethod = (method?: string) => {
  if (!method) return 'Cash';
  const up = method.toUpperCase();
  if (up === 'UPI') return 'UPI';
  if (up === 'BANK_TRANSFER' || up === 'BANK') return 'Bank Transfer';
  return 'Cash';
};

const getWorkerWageLabel = (wageType?: string) =>
  wageType === 'PUDI_COUNT' ? 'Piece Rate' : 'Daily Wage';

const getCategoryLabel = (workerType?: string) =>
  workerType === 'MALE' ? 'Male' : workerType === 'FEMALE' ? 'Female' : 'Other';

export default function SalariesPage() {
  const [periods, setPeriods] = useState<PayrollPeriodOption[]>([]);
  const [selectedPeriodIdx, setSelectedPeriodIdx] = useState(0);
  const [sheetStartDate, setSheetStartDate] = useState('');
  const [sheetEndDate, setSheetEndDate] = useState('');
  const [sheetRows, setSheetRows] = useState<SheetRow[]>([]);
  const [sheetPage, setSheetPage] = useState(1);
  const [sheetPageDirection, setSheetPageDirection] = useState<'next' | 'prev'>('next');
  const [salaries, setSalaries] = useState<any[]>([]);
  const [audit, setAudit] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Tab & Admin Expandable Section
  const [activeTab, setActiveTab] = useState<'pay' | 'history'>('pay');
  const [showAdminSection, setShowAdminSection] = useState(false);

  // Payment History State
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyWorkerId, setHistoryWorkerId] = useState('');
  const [historyPreset, setHistoryPreset] = useState<HistoryPreset>('THIS_MONTH');
  const [historyStart, setHistoryStart] = useState('');
  const [historyEnd, setHistoryEnd] = useState('');
  const [historyItems, setHistoryItems] = useState<any[]>([]);

  // Worker-wise Salary Details & Settlement Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [workerDetail, setWorkerDetail] = useState<any>(null);
  const [entryStep, setEntryStep] = useState<'edit' | 'preview'>('edit');
  const [entryError, setEntryError] = useState('');
  const [entrySubmitting, setEntrySubmitting] = useState(false);
  const [paidManuallyEdited, setPaidManuallyEdited] = useState(false);
  const [entryForm, setEntryForm] = useState({
    workerId: '',
    weekStartDate: '',
    weekEndDate: '',
    weeklySalaryAmount: '',
    advanceDeduction: '0',
    salaryPaidAmount: '0',
    paymentMethod: 'CASH',
    notes: '',
  });

  // Pay Remaining Salary Modal (for PARTIAL/PENDING slips)
  const [payDueModal, setPayDueModal] = useState<any>(null);
  const [payDueAmount, setPayDueAmount] = useState('');
  const [payDueMethod, setPayDueMethod] = useState('CASH');
  const [payDueSubmitting, setPayDueSubmitting] = useState(false);

  // Receipt Modals (Salary & Advance)
  const [salaryReceipt, setSalaryReceipt] = useState<any>(null);
  const [advanceReceipt, setAdvanceReceipt] = useState<any>(null);

  const fetchSheet = async (start: string, end: string) => {
    if (!start || !end) return;
    setSheetLoading(true);
    try {
      const res = await api.get('/salaries/sheet', {
        params: { weekStartDate: start, weekEndDate: end },
      });
      setSheetRows(res.data.data?.rows || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSheetLoading(false);
    }
  };

  const fetchPaymentHistory = async (
    wId = historyWorkerId,
    preset: HistoryPreset = historyPreset,
    sDate = historyStart,
    eDate = historyEnd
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

  const fetchInitialData = async (keepStart?: string, keepEnd?: string) => {
    setLoading(true);
    try {
      const [periodRes, salRes] = await Promise.all([
        api.get('/salaries/periods'),
        api.get('/salaries'),
      ]);

      const cfg = periodRes.data.data;
      setSalaries(salRes.data.data || []);

      if (cfg) {
        const list: PayrollPeriodOption[] = cfg.periods || [];
        setPeriods(list);
        setAudit(cfg.audit || null);

        let targetIdx = list.findIndex((p) => p.isCurrentWeek);
        if (targetIdx === -1) targetIdx = 0;

        if (keepStart && keepEnd) {
          const foundIdx = list.findIndex(
            (p) => p.weekStartDate === keepStart && p.weekEndDate === keepEnd
          );
          if (foundIdx !== -1) targetIdx = foundIdx;
        }

        const chosen = list[targetIdx];
        const start = keepStart || chosen?.weekStartDate || '';
        const end = keepEnd || chosen?.weekEndDate || '';

        setSelectedPeriodIdx(targetIdx);
        setSheetStartDate(start);
        setSheetEndDate(end);
        if (start && end) {
          await fetchSheet(start, end);
        }
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (activeTab === 'history' && historyPreset !== 'CUSTOM') {
      fetchPaymentHistory(historyWorkerId, historyPreset, historyStart, historyEnd);
    }
  }, [activeTab, historyWorkerId, historyPreset]);

  const handleSelectPeriodIndex = async (idx: number) => {
    const p = periods[idx];
    if (!p) return;
    setSelectedPeriodIdx(idx);
    setSheetPage(1);
    setSheetStartDate(p.weekStartDate);
    setSheetEndDate(p.weekEndDate);
    await fetchSheet(p.weekStartDate, p.weekEndDate);
  };

  // Open Worker-wise Salary Details Modal (daily work logs, salary history, advance balance, manual salary entry)
  const openWorkerSalaryDetails = async (row: SheetRow, focusEntry = false) => {
    setEntryError('');
    setEntryStep('edit');
    setPaidManuallyEdited(false);
    setDetailModalOpen(true);
    setDetailLoading(true);
    setWorkerDetail(null);

    try {
      const res = await api.get('/salaries/worker-detail', {
        params: {
          workerId: row.workerId,
          weekStartDate: row.weekStartDate,
          weekEndDate: row.weekEndDate,
        },
      });
      const detail = res.data.data;
      setWorkerDetail(detail);

      const suggestedSalary =
        Number(detail?.earningsSummary?.unsettledEarnings || 0) > 0
          ? String(detail.earningsSummary.unsettledEarnings)
          : '';
      const initialPaid = suggestedSalary || '0';

      setEntryForm({
        workerId: row.workerId,
        weekStartDate: row.weekStartDate,
        weekEndDate: row.weekEndDate,
        weeklySalaryAmount: suggestedSalary,
        advanceDeduction: '0',
        salaryPaidAmount: initialPaid,
        paymentMethod: 'CASH',
        notes: '',
      });

      if (focusEntry) {
        setTimeout(() => {
          document.getElementById('worker-salary-entry-box')?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        }, 120);
      }
    } catch (err) {
      setEntryError(getErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  };

  // Live Weekly Salary & Advance Deduction Calculations
  const enteredSalary = Number(entryForm.weeklySalaryAmount);
  const validEnteredSalary =
    entryForm.weeklySalaryAmount !== '' && !Number.isNaN(enteredSalary) && enteredSalary > 0
      ? enteredSalary
      : 0;
  const outstandingAdv = Number(workerDetail?.advanceSummary?.totalOutstandingAdvance || 0);
  const maxDeductible = Math.min(validEnteredSalary, outstandingAdv);

  const deductionNum = Number(entryForm.advanceDeduction);
  let deductionError: string | null = null;
  if (entryForm.advanceDeduction === '' || Number.isNaN(deductionNum)) {
    deductionError = 'Enter a valid advance deduction amount (0 or higher).';
  } else if (deductionNum < 0) {
    deductionError = 'Advance deduction cannot be negative.';
  } else if (outstandingAdv === 0 && deductionNum > 0) {
    deductionError = 'Worker has ₹0 outstanding advance balance; deduction must be ₹0.';
  } else if (deductionNum > outstandingAdv) {
    deductionError = `Deduction cannot exceed Total Outstanding Advance (${formatCurrency(outstandingAdv)}).`;
  } else if (validEnteredSalary > 0 && deductionNum > validEnteredSalary) {
    deductionError = `Deduction cannot exceed Weekly Salary Amount (${formatCurrency(validEnteredSalary)}).`;
  }

  const safeDeduction = deductionError ? 0 : deductionNum;
  const netSalaryPayable = Math.max(0, validEnteredSalary - safeDeduction);
  const remainingAdvanceBalance = Math.max(0, outstandingAdv - safeDeduction);
  const effectiveSalaryPaid = paidManuallyEdited
    ? Number(entryForm.salaryPaidAmount) || 0
    : netSalaryPayable;

  let salaryAmountError: string | null = null;
  if (entryForm.weeklySalaryAmount === '' || Number.isNaN(enteredSalary) || enteredSalary <= 0) {
    salaryAmountError = 'Please enter Weekly Salary Amount greater than ₹0.';
  }

  let paidAmountError: string | null = null;
  if (effectiveSalaryPaid < 0) {
    paidAmountError = 'Salary paid amount cannot be negative.';
  } else if (effectiveSalaryPaid > netSalaryPayable) {
    paidAmountError = `Salary paid (${formatCurrency(effectiveSalaryPaid)}) cannot exceed Net Salary Payable (${formatCurrency(netSalaryPayable)}).`;
  }

  const handleSalaryAmountChange = (val: string) => {
    const sal = Math.max(0, Number(val) || 0);
    const ded = Math.max(0, Number(entryForm.advanceDeduction) || 0);
    const nextNet = Math.max(0, sal - (ded <= sal && ded <= outstandingAdv ? ded : 0));
    setEntryError('');
    setEntryForm((prev) => ({
      ...prev,
      weeklySalaryAmount: val,
      ...(paidManuallyEdited ? {} : { salaryPaidAmount: String(nextNet) }),
    }));
  };

  const handleDeductionChange = (val: string) => {
    const ded = Math.max(0, Number(val) || 0);
    const nextNet = Math.max(
      0,
      validEnteredSalary - (ded <= validEnteredSalary && ded <= outstandingAdv ? ded : 0)
    );
    setEntryError('');
    setEntryForm((prev) => ({
      ...prev,
      advanceDeduction: val,
      ...(paidManuallyEdited ? {} : { salaryPaidAmount: String(nextNet) }),
    }));
  };

  const handleProceedToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerDetail?.settlementState?.canPayNewSalary) {
      setEntryError(
        workerDetail?.settlementState?.blockingReason || 'This salary period cannot be settled.'
      );
      return;
    }
    if (salaryAmountError) {
      setEntryError(salaryAmountError);
      return;
    }
    if (deductionError) {
      setEntryError(deductionError);
      return;
    }
    if (paidAmountError) {
      setEntryError(paidAmountError);
      return;
    }
    setEntryError('');
    setEntryStep('preview');
  };

  const handleConfirmAndPaySalary = async () => {
    if (
      !workerDetail?.settlementState?.canPayNewSalary ||
      salaryAmountError ||
      deductionError ||
      paidAmountError
    ) {
      return;
    }

    setEntrySubmitting(true);
    setEntryError('');
    setError('');
    try {
      const res = await api.post('/salaries/generate', {
        workerId: entryForm.workerId,
        weekStartDate: entryForm.weekStartDate,
        weekEndDate: entryForm.weekEndDate,
        grossSalary: validEnteredSalary,
        advanceRecovery: safeDeduction,
        amountPaid: effectiveSalaryPaid,
        paymentMethod: entryForm.paymentMethod,
        notes: entryForm.notes,
        workLogIds: workerDetail?.eligibleWorkLogIds || [],
      });

      const createdSlip = res.data.data;
      setDetailModalOpen(false);
      setSalaryReceipt(createdSlip);
      setSuccess(
        `Salary recorded for ${createdSlip.workerName}: Weekly Salary ${formatCurrency(createdSlip.grossSalary)}, Advance Deducted ${formatCurrency(createdSlip.advanceDeduction)}, Paid ${formatCurrency(createdSlip.amountPaid)}.`
      );
      await fetchInitialData(entryForm.weekStartDate, entryForm.weekEndDate);
      if (activeTab === 'history') {
        await fetchPaymentHistory();
      }
    } catch (err) {
      setEntryError(getErrorMessage(err));
    } finally {
      setEntrySubmitting(false);
    }
  };

  const handlePayRemainingBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDueModal) return;
    setPayDueSubmitting(true);
    setError('');
    try {
      const res = await api.patch(`/salaries/${payDueModal.id}/pay`, {
        amountPaid: Number(payDueAmount),
        paymentMethod: payDueMethod,
      });
      setPayDueModal(null);
      setPayDueAmount('');
      setSuccess(`Salary balance paid to ${payDueModal.workerName}.`);
      await fetchInitialData(sheetStartDate, sheetEndDate);
      if (res.data.data?.id) {
        await openReceiptById(res.data.data.id);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPayDueSubmitting(false);
    }
  };

  const openReceiptById = async (salaryIdOrObj: any) => {
    const id = typeof salaryIdOrObj === 'string' ? salaryIdOrObj : salaryIdOrObj.id;
    try {
      const res = await api.get(`/salaries/${id}`);
      setSalaryReceipt(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openWorkerHistory = (workerId: string) => {
    setHistoryWorkerId(workerId);
    setHistoryPreset('ALL');
    setActiveTab('history');
    fetchPaymentHistory(workerId, 'ALL', '', '');
  };

  const handleOpenWeeklySheet = async () => {
    setError('');
    setActiveTab('pay');
    if (sheetStartDate && sheetEndDate) {
      await fetchSheet(sheetStartDate, sheetEndDate);
    } else {
      await fetchInitialData();
    }
    document.getElementById('weekly-salary-sheet-section')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleOpenPaymentHistory = async () => {
    setError('');
    setActiveTab('history');
    await fetchPaymentHistory(historyWorkerId, historyPreset, historyStart, historyEnd);
  };

  const readyWorkersCount = sheetRows.filter((r) => r.rowState === 'READY').length;
  const weekPaidTotal = sheetRows.reduce((s, r) => s + (Number(r.salaryPaid) || 0), 0);
  const totalOutstandingAcrossWorkers = sheetRows.reduce(
    (s, r) => s + (Number(r.remainingAdvanceBalance) || 0),
    0
  );
  const sheetTotalPages = Math.max(1, Math.ceil(sheetRows.length / SHEET_PAGE_SIZE));
  const currentSheetPage = Math.min(sheetPage, sheetTotalPages);
  const paginatedSheetRows = sheetRows.slice(
    (currentSheetPage - 1) * SHEET_PAGE_SIZE,
    currentSheetPage * SHEET_PAGE_SIZE
  );

  return (
    <AppLayout pageTitle="Weekly Salary Management">
      <PageHeader
        title="Weekly Salary Management"
        description="Click any worker to inspect daily work records, salary & advance history, enter weekly salary, and confirm payment."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={activeTab === 'pay' ? 'primary' : 'secondary'}
              loading={sheetLoading && activeTab === 'pay'}
              onClick={handleOpenWeeklySheet}
            >
              <Wallet className="w-4 h-4" />
              Weekly Salary Sheet
            </Button>
            <Button
              type="button"
              variant={activeTab === 'history' ? 'primary' : 'secondary'}
              loading={historyLoading && activeTab === 'history'}
              onClick={handleOpenPaymentHistory}
            >
              <History className="w-4 h-4" />
              Payment History
            </Button>
          </div>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* Simple Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Paid This Week"
          value={formatCurrency(weekPaidTotal)}
          subtitle={sheetStartDate && sheetEndDate ? `${formatDate(sheetStartDate)} – ${formatDate(sheetEndDate)}` : 'Selected Week'}
          icon={Wallet}
          accent="green"
        />
        <StatCard
          title="Outstanding Advance Balance"
          value={formatCurrency(totalOutstandingAcrossWorkers)}
          subtitle="Live total across workers"
          icon={HandCoins}
          accent="gold"
        />
        <StatCard
          title="Pending Salary Payouts"
          value={readyWorkersCount}
          subtitle={readyWorkersCount > 0 ? 'Click worker or Enter Salary' : 'All weekly work settled'}
          icon={Users}
          accent={readyWorkersCount > 0 ? 'red' : 'dark'}
        />
      </div>

      {/* TAB 1: WORKER SALARY LIST */}
      {activeTab === 'pay' && (
        <div id="weekly-salary-sheet-section" className="scroll-mt-4">
          {/* Simple Weekly Date Selector */}
          <Card className="p-4 mb-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#245C3A]/10 text-[#245C3A]">
                  <CalendarRange className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-[#7A857D] font-medium">Salary Week (Monday – Sunday)</p>
                  <p className="text-sm sm:text-base font-bold text-[#173F2A]">
                    {sheetStartDate && sheetEndDate
                      ? `${formatDate(sheetStartDate)} – ${formatDate(sheetEndDate)}`
                      : 'Loading week...'}
                    {periods[selectedPeriodIdx]?.isCurrentWeek && (
                      <span className="ml-2 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#245C3A] text-white">
                        Current Week
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={selectedPeriodIdx >= periods.length - 1}
                  onClick={() => handleSelectPeriodIndex(selectedPeriodIdx + 1)}
                  title="Previous Week"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev Week
                </Button>

                <select
                  aria-label="Select Salary Week"
                  value={selectedPeriodIdx}
                  onChange={(e) => handleSelectPeriodIndex(Number(e.target.value))}
                  className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24] font-medium"
                >
                  {periods.map((p, idx) => (
                    <option key={p.weekStartDate} value={idx}>
                      {p.isCurrentWeek ? 'Current Week: ' : ''}
                      {formatDate(p.weekStartDate)} – {formatDate(p.weekEndDate)}
                    </option>
                  ))}
                </select>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={selectedPeriodIdx <= 0}
                  onClick={() => handleSelectPeriodIndex(selectedPeriodIdx - 1)}
                  title="Next Week"
                >
                  Next Week
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>

          {/* Clean Active Workers List */}
          <Card className="overflow-hidden mb-6">
            {loading || sheetLoading ? (
              <LoadingState message="Loading active workers..." />
            ) : sheetRows.length === 0 ? (
              <EmptyState
                title="No active workers found"
                description="Enroll male or female workers in the Workers page to manage weekly salaries."
              />
            ) : (
              <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                    <tr>
                      <th className="text-left px-5 py-3.5 font-semibold">Worker Name</th>
                      <th className="text-left px-4 py-3.5 font-semibold">Category</th>
                      <th className="text-right px-4 py-3.5 font-semibold">Advance Balance</th>
                      <th className="text-center px-4 py-3.5 font-semibold">Salary Status</th>
                      <th className="text-right px-5 py-3.5 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody
                    key={`salary-sheet-page-${currentSheetPage}`}
                    className={`divide-y divide-[#E5E9E2] ${
                      sheetPageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                    }`}
                  >
                    {paginatedSheetRows.map((row, rowIdx) => {
                      const advBal = Number(row.remainingAdvanceBalance) || 0;
                      const latestSlip =
                        row.settledSalary ||
                        (row.priorSlipsInWeek && row.priorSlipsInWeek.length > 0
                          ? row.priorSlipsInWeek[row.priorSlipsInWeek.length - 1]
                          : null);

                      return (
                        <tr
                          key={row.workerId}
                          onClick={() => openWorkerSalaryDetails(row, false)}
                          style={{ '--row-delay': `${rowIdx * 22}ms` } as React.CSSProperties}
                          className="jv-stagger-row hover:bg-[#245C3A]/5 cursor-pointer transition-colors"
                        >
                          <td className="px-5 py-4">
                            <p className="font-bold text-[#202B24] text-base">{row.workerName}</p>
                            {row.rowState === 'READY' && row.grossEarnedSalary > 0 && (
                              <span className="text-xs font-semibold text-[#245C3A] block">
                                Unsettled work: {formatCurrency(row.grossEarnedSalary)} ({formatNumber(row.totalWork)}{' '}
                                {row.wageCalculationType === 'PUDI_COUNT' ? 'pudi' : 'days'})
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-4">
                            <div className="flex flex-col items-start gap-1">
                              <Badge variant={row.workerType === 'MALE' ? 'green' : 'gold'}>
                                {getCategoryLabel(row.workerType)}
                              </Badge>
                              <span className="text-xs text-[#7A857D]">
                                {getWorkerWageLabel(row.wageCalculationType)}
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-4 text-right">
                            <span
                              className={`font-bold text-base ${
                                advBal > 0 ? 'text-red-700' : 'text-[#7A857D]'
                              }`}
                            >
                              {formatCurrency(advBal)}
                            </span>
                            <span className="block text-xs text-[#7A857D]">Advance Balance</span>
                          </td>

                          <td className="px-4 py-4 text-center">
                            {row.rowState === 'SETTLED' ? (
                              <div className="inline-flex flex-col items-center gap-1">
                                <PaymentStatusBadge status={row.paymentStatus} />
                                <span className="text-xs font-semibold text-[#173F2A]">
                                  Paid {formatCurrency(row.salaryPaid)}
                                  {row.remainingSalary > 0 && ` (Due ${formatCurrency(row.remainingSalary)})`}
                                </span>
                              </div>
                            ) : row.rowState === 'ALL_LOGS_SETTLED' ? (
                              <Badge variant="green">Work Logs Settled</Badge>
                            ) : (
                              <div className="inline-flex flex-col items-center gap-1">
                                <Badge variant={row.grossEarnedSalary > 0 ? 'gold' : 'neutral'}>
                                  {row.grossEarnedSalary > 0 ? 'Unsettled Work' : 'Pending'}
                                </Badge>
                                {latestSlip && (
                                  <span className="text-[11px] text-[#7A857D]">
                                    Earlier slip: {latestSlip.salaryNumber} ({formatCurrency(latestSlip.amountPaid)})
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td
                            className="px-5 py-4 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => openWorkerSalaryDetails(row, false)}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View Salary Details
                              </Button>

                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openWorkerHistory(row.workerId)}
                              >
                                <History className="w-3.5 h-3.5" />
                                Payment History
                              </Button>

                              {row.rowState === 'READY' && (
                                <Button
                                  size="sm"
                                  onClick={() => openWorkerSalaryDetails(row, true)}
                                >
                                  <Wallet className="w-3.5 h-3.5" />
                                  Enter Salary
                                </Button>
                              )}

                              {latestSlip && Number(latestSlip.remainingSalary) > 0 && (
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setPayDueModal(latestSlip);
                                    setPayDueAmount(String(latestSlip.remainingSalary));
                                    setPayDueMethod(latestSlip.paymentMethod || 'CASH');
                                  }}
                                >
                                  Pay Salary
                                </Button>
                              )}

                              {latestSlip && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openReceiptById(latestSlip)}
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  View Receipt
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <TablePagination
                currentPage={currentSheetPage}
                totalItems={sheetRows.length}
                pageSize={SHEET_PAGE_SIZE}
                itemLabel="workers"
                onPageChange={(nextPage, direction) => {
                  setSheetPageDirection(direction);
                  setSheetPage(nextPage);
                }}
              />
            </>
            )}
          </Card>

          {/* Expandable Admin & Audit Section */}
          <Card className="overflow-hidden border-[#E5E9E2]">
            <button
              type="button"
              onClick={() => setShowAdminSection((v) => !v)}
              className="w-full px-5 py-3.5 bg-[#F8F7F0] flex items-center justify-between text-left hover:bg-[#F1EFE4] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert
                  className={`w-4 h-4 ${audit?.hasIssues ? 'text-amber-700' : 'text-[#245C3A]'}`}
                />
                <span className="text-sm font-bold text-[#202B24]">
                  Admin Details, Historical Statements &amp; Overlap Audit
                </span>
                {audit?.hasIssues && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    {audit.overlapCount} Historical Overlap Flagged
                  </span>
                )}
              </div>
              {showAdminSection ? (
                <ChevronUp className="w-4 h-4 text-[#7A857D]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#7A857D]" />
              )}
            </button>

            {showAdminSection && (
              <div className="p-5 space-y-5 border-t border-[#E5E9E2]">
                {audit?.hasIssues && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    <p className="text-xs font-bold text-amber-950">
                      Historical Salary Overlap Audit ({audit.overlapCount} case • Est. Duplicate Exposure:{' '}
                      {formatCurrency(audit.totalDuplicateExposure)})
                    </p>
                    <p className="text-xs text-amber-900">
                      Existing paid salary slips are preserved intact for audit review (never auto-deleted or modified). Duplicate payouts for already-settled work logs remain blocked.
                    </p>
                    {audit.cases.map((c: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-white border border-amber-200 text-xs flex flex-wrap justify-between gap-2"
                      >
                        <span>
                          <strong>{c.workerName}</strong>: {c.salaryNumberA} ({c.periodA}) overlaps{' '}
                          {c.salaryNumberB} ({c.periodB}) across <strong>{c.overlapPeriod}</strong>
                        </span>
                        <span className="font-bold text-red-700">
                          Est. Duplicate: {formatCurrency(c.estimatedDuplicateExposure)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#245C3A] mb-2">
                    All Historical Salary Statements ({salaries.length})
                  </h4>
                  <div className="border border-[#E5E9E2] rounded-xl overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                        <tr>
                          <th className="text-left px-3.5 py-2.5">Slip #</th>
                          <th className="text-left px-3.5 py-2.5">Worker &amp; Week</th>
                          <th className="text-right px-3.5 py-2.5">Salary Amount</th>
                          <th className="text-right px-3.5 py-2.5">Deducted</th>
                          <th className="text-right px-3.5 py-2.5">Paid</th>
                          <th className="text-right px-3.5 py-2.5">Rem. Adv.</th>
                          <th className="text-center px-3.5 py-2.5">Status</th>
                          <th className="text-center px-3.5 py-2.5">Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9E2]">
                        {salaries.map((s) => (
                          <tr key={s.id} className={s.hasOverlapFlag ? 'bg-amber-50/50' : ''}>
                            <td className="px-3.5 py-2.5 font-mono font-bold text-[#245C3A]">
                              {s.salaryNumber}
                              {s.workLogs?.length > 0 && (
                                <span className="block text-[10px] font-sans text-emerald-700">
                                  <Lock className="w-2.5 h-2.5 inline mr-0.5" />
                                  {s.workLogs.length} logs locked
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span className="font-semibold text-[#202B24]">{s.workerName}</span>
                              {s.hasOverlapFlag && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                  OVERLAP
                                </span>
                              )}
                              <span className="block text-[#7A857D]">
                                {formatDate(s.weekStartDate)} – {formatDate(s.weekEndDate)}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-right">{formatCurrency(s.grossSalary)}</td>
                            <td className="px-3.5 py-2.5 text-right text-[#9B7523]">
                              -{formatCurrency(s.advanceDeduction)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-emerald-700">
                              {formatCurrency(s.amountPaid)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-red-700 font-semibold">
                              {formatCurrency(s.outstandingAdvance)}
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <PaymentStatusBadge status={s.paymentStatus} />
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => openReceiptById(s)}
                                className="p-1.5 rounded text-[#245C3A] hover:bg-[#245C3A]/10"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: SIMPLE PAYMENT HISTORY VIEW */}
      {activeTab === 'history' && (
        <Card className="overflow-hidden">
          <div className="p-4 sm:p-5 bg-[#F8F7F0] border-b border-[#E5E9E2] space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#173F2A]">
                  Worker Salary &amp; Advance Payment History
                </h2>
                <p className="text-xs text-[#7A857D]">
                  View all salary payments and advances given for each worker.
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
                  value={historyWorkerId}
                  onChange={(e) => setHistoryWorkerId(e.target.value)}
                  options={[
                    { value: '', label: 'All Workers' },
                    ...sheetRows.map((r) => ({
                      value: r.workerId,
                      label: `${r.workerName} (${getCategoryLabel(r.workerType)})`,
                    })),
                  ]}
                />
              </div>

              {historyPreset === 'CUSTOM' && (
                <>
                  <Input
                    label="From Date"
                    type="date"
                    value={historyStart}
                    onChange={(e) => setHistoryStart(e.target.value)}
                    className="w-40"
                  />
                  <Input
                    label="To Date"
                    type="date"
                    value={historyEnd}
                    onChange={(e) => setHistoryEnd(e.target.value)}
                    className="w-40"
                  />
                  <Button
                    size="sm"
                    onClick={() =>
                      fetchPaymentHistory(historyWorkerId, 'CUSTOM', historyStart, historyEnd)
                    }
                  >
                    Apply Dates
                  </Button>
                </>
              )}
            </div>
          </div>

          {historyLoading ? (
            <LoadingState message="Loading payment history..." />
          ) : historyItems.length === 0 ? (
            <EmptyState
              title="No payment transactions found"
              description="Try selecting All History or choosing another date range."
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
                              ? openReceiptById(tx.recordId)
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
      )}

      {/* WORKER-WISE SALARY DETAILS, DAILY WORK BREAKDOWN & WEEKLY SALARY ENTRY MODAL */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={
          workerDetail?.worker
            ? `${workerDetail.worker.name} — Weekly Salary Details`
            : 'Worker Salary Details'
        }
        subtitle={
          workerDetail
            ? `${getCategoryLabel(workerDetail.worker.workerType)} • ${getWorkerWageLabel(
                workerDetail.worker.wageCalculationType
              )} • Week: ${workerDetail.period.periodLabel}`
            : 'Loading daily work records, salary history, and advance ledger...'
        }
        size="xl"
      >
        {detailLoading || !workerDetail ? (
          <LoadingState message="Loading worker daily work logs, previous salary & advance history..." />
        ) : (
          <div className="space-y-6">
            {entryError && (
              <AlertBanner type="error" message={entryError} onDismiss={() => setEntryError('')} />
            )}

            {/* 1. WORKER PROFILE & WEEKLY SUMMARY CARDS */}
            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-[#7A857D] block">Worker &amp; Category</span>
                <strong className="text-sm text-[#202B24] block mt-0.5">
                  {workerDetail.worker.name}
                </strong>
                <span className="text-[#245C3A] font-medium">
                  {getCategoryLabel(workerDetail.worker.workerType)} •{' '}
                  {getWorkerWageLabel(workerDetail.worker.wageCalculationType)} (
                  {formatCurrency(workerDetail.worker.defaultRate)}
                  {workerDetail.worker.wageCalculationType === 'PUDI_COUNT' ? '/pudi' : '/day'})
                </span>
              </div>
              <div>
                <span className="text-[#7A857D] block">Selected Salary Week (Mon–Sun)</span>
                <strong className="text-sm text-[#173F2A] block mt-0.5">
                  {workerDetail.period.periodLabel}
                </strong>
                <span className="text-[#7A857D]">
                  {workerDetail.earningsSummary.totalLogsInWeek} work record(s) logged
                </span>
              </div>
              <div>
                <span className="text-[#7A857D] block">Total Salary Earned (Unsettled)</span>
                <strong className="text-base text-[#173F2A] block mt-0.5">
                  {formatCurrency(workerDetail.earningsSummary.unsettledEarnings)}
                </strong>
                <span className="text-[#7A857D]">
                  {formatNumber(workerDetail.earningsSummary.unsettledUnits)}{' '}
                  {workerDetail.worker.wageCalculationType === 'PUDI_COUNT' ? 'pudi' : 'days'}
                  {workerDetail.earningsSummary.settledLogsCount > 0 &&
                    ` (+${formatCurrency(workerDetail.earningsSummary.settledEarnings)} settled earlier)`}
                </span>
              </div>
              <div>
                <span className="text-[#7A857D] block">Total Outstanding Advance</span>
                <strong className="text-base text-red-700 block mt-0.5">
                  {formatCurrency(workerDetail.advanceSummary.totalOutstandingAdvance)}
                </strong>
                <span className="text-[#7A857D]">
                  Prev {formatCurrency(workerDetail.advanceSummary.previousOutstandingAdvance)} + Week{' '}
                  {formatCurrency(workerDetail.advanceSummary.advancesGivenThisWeek)}
                </span>
              </div>
            </div>

            {/* 2. DAILY SALARY BREAKDOWN FOR SELECTED WEEK */}
            <div className="border border-[#E5E9E2] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F8F7F0] border-b border-[#E5E9E2] flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
                  Daily Work &amp; Salary Breakdown ({workerDetail.period.periodLabel})
                </h3>
                <span className="text-xs text-[#7A857D]">
                  Unsettled Earned:{' '}
                  <strong className="text-[#173F2A]">
                    {formatCurrency(workerDetail.earningsSummary.unsettledEarnings)}
                  </strong>
                </span>
              </div>

              {workerDetail.dailyWorkRecords.length === 0 ? (
                <p className="p-4 text-xs text-[#7A857D] text-center">
                  No daily work logs recorded for {workerDetail.worker.name} in this week. You can still enter a manual weekly salary amount below.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-xs">
                    <thead className="bg-white text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                      <tr>
                        <th className="text-left px-3.5 py-2.5">Date</th>
                        <th className="text-left px-3.5 py-2.5">Work Type</th>
                        <th className="text-right px-3.5 py-2.5">
                          {workerDetail.worker.wageCalculationType === 'PUDI_COUNT'
                            ? 'Work Qty (Pudi)'
                            : 'Attendance (Days)'}
                        </th>
                        <th className="text-right px-3.5 py-2.5">
                          {workerDetail.worker.wageCalculationType === 'PUDI_COUNT'
                            ? 'Piece Rate'
                            : 'Daily Wage'}
                        </th>
                        <th className="text-right px-3.5 py-2.5">Daily Earned Salary</th>
                        <th className="text-center px-3.5 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {workerDetail.dailyWorkRecords.map((log: any) => (
                        <tr key={log.id} className={log.isSettled ? 'bg-[#F8F7F0]/70 text-[#7A857D]' : ''}>
                          <td className="px-3.5 py-2 whitespace-nowrap font-medium text-[#202B24]">
                            {log.dayName} {formatDate(log.date)}
                          </td>
                          <td className="px-3.5 py-2">{log.workType}</td>
                          <td className="px-3.5 py-2 text-right font-medium">
                            {formatNumber(log.unitsCount)}
                          </td>
                          <td className="px-3.5 py-2 text-right">
                            {formatCurrency(log.rateApplied)}
                          </td>
                          <td className="px-3.5 py-2 text-right font-bold text-[#173F2A]">
                            {formatCurrency(log.totalEarnings)}
                          </td>
                          <td className="px-3.5 py-2 text-center">
                            {log.isSettled ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                <Lock className="w-2.5 h-2.5" />
                                Paid ({log.settledBySalaryNumber})
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-900">
                                Unsettled
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Advances Taken During Selected Week (if any) */}
            {workerDetail.advanceSummary.advancesInPeriod.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                <p className="font-bold text-amber-950">
                  Advances Given During Selected Week ({formatCurrency(workerDetail.advanceSummary.advancesGivenThisWeek)})
                </p>
                {workerDetail.advanceSummary.advancesInPeriod.map((a: any) => (
                  <p key={a.id} className="text-amber-900">
                    • {formatDate(a.date)} — <strong className="font-mono">{a.advanceNumber}</strong> ({formatPaymentMethod(a.paymentMethod)}):{' '}
                    <strong>{formatCurrency(a.amount)}</strong> {a.notes ? `— ${a.notes}` : ''}
                  </p>
                ))}
              </div>
            )}

            {/* 3. WEEKLY SALARY ENTRY & PAYMENT WORKFLOW */}
            <div id="worker-salary-entry-box" className="border-2 border-[#245C3A]/25 rounded-xl p-4 bg-white">
              {!workerDetail.settlementState.canPayNewSalary ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#173F2A]">
                        Salary Status for Selected Week
                      </h3>
                      <p className="text-xs text-[#7A857D] mt-0.5">
                        {workerDetail.settlementState.blockingReason}
                      </p>
                    </div>
                    {workerDetail.settlementState.settledSlipsInWeek?.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const s = workerDetail.settlementState.settledSlipsInWeek[0];
                          setDetailModalOpen(false);
                          openReceiptById(s);
                        }}
                      >
                        <Printer className="w-4 h-4" />
                        View Receipt
                      </Button>
                    )}
                  </div>
                </div>
              ) : entryStep === 'edit' ? (
                <form onSubmit={handleProceedToPreview} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#173F2A]">
                      Weekly Salary Entry — {workerDetail.worker.name}
                    </h3>
                    <span className="text-xs text-[#7A857D]">
                      Pre-filled from daily work logs; edit freely before paying
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Weekly Salary Amount (₹)"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={entryForm.weeklySalaryAmount}
                      onChange={(e) => handleSalaryAmountChange(e.target.value)}
                      placeholder="Enter weekly salary amount"
                    />

                    <div>
                      <Input
                        label={`Advance Deduction (₹) — Max ${formatCurrency(maxDeductible)}`}
                        type="number"
                        min="0"
                        max={maxDeductible}
                        step="1"
                        disabled={outstandingAdv === 0 || validEnteredSalary === 0}
                        value={entryForm.advanceDeduction}
                        onChange={(e) => handleDeductionChange(e.target.value)}
                      />
                      {outstandingAdv > 0 && validEnteredSalary > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {QUICK_DEDUCTION_PRESETS.filter((p) => p <= maxDeductible).map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => handleDeductionChange(String(amt))}
                              className={`px-2 py-0.5 rounded text-xs font-semibold border ${
                                Number(entryForm.advanceDeduction) === amt
                                  ? 'bg-[#245C3A] text-white border-[#173F2A]'
                                  : 'bg-[#F8F7F0] text-[#202B24] border-[#E5E9E2]'
                              }`}
                            >
                              {formatCurrency(amt)}
                            </button>
                          ))}
                        </div>
                      )}
                      {deductionError && (
                        <p className="text-xs font-semibold text-red-600 mt-1">{deductionError}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg bg-[#F8F7F0] border border-[#E5E9E2]">
                      <p className="text-[11px] text-[#7A857D]">Weekly Salary</p>
                      <p className="text-base font-bold text-[#202B24]">
                        {formatCurrency(validEnteredSalary)}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <p className="text-[11px] text-amber-800">Advance Deduction</p>
                      <p className="text-base font-bold text-[#9B7523]">
                        -{formatCurrency(safeDeduction)}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#245C3A]/10 border border-[#245C3A]">
                      <p className="text-[11px] text-[#173F2A] font-bold">Net Salary Payable</p>
                      <p className="text-lg font-extrabold text-[#173F2A]">
                        {formatCurrency(netSalaryPayable)}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                      <p className="text-[11px] text-red-700">Remaining Advance</p>
                      <p className="text-base font-bold text-red-700">
                        {formatCurrency(remainingAdvanceBalance)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <Input
                        label="Salary Paid Amount (₹)"
                        type="number"
                        min="0"
                        max={netSalaryPayable}
                        step="0.01"
                        required
                        value={
                          paidManuallyEdited ? entryForm.salaryPaidAmount : String(netSalaryPayable)
                        }
                        onChange={(e) => {
                          setPaidManuallyEdited(true);
                          setEntryForm((prev) => ({ ...prev, salaryPaidAmount: e.target.value }));
                        }}
                      />
                      {paidAmountError && (
                        <p className="text-xs font-semibold text-red-600 mt-1">{paidAmountError}</p>
                      )}
                    </div>
                    <Select
                      label="Payment Method"
                      value={entryForm.paymentMethod}
                      onChange={(e) => setEntryForm({ ...entryForm, paymentMethod: e.target.value })}
                      options={[
                        { value: 'CASH', label: 'Cash' },
                        { value: 'UPI', label: 'UPI / GPay' },
                        { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
                      ]}
                    />
                    <Input
                      label="Notes (Optional)"
                      value={entryForm.notes}
                      onChange={(e) => setEntryForm({ ...entryForm, notes: e.target.value })}
                      placeholder="Optional note..."
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E2]">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setDetailModalOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="submit"
                      disabled={!!salaryAmountError || !!deductionError || !!paidAmountError}
                    >
                      Pay Salary
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-[#173F2A]">
                    Final Payment Preview — {workerDetail.worker.name} ({workerDetail.period.periodLabel})
                  </h3>
                  <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#7A857D]">Weekly Salary Amount</span>
                      <strong>{formatCurrency(validEnteredSalary)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7A857D]">Total Outstanding Advance</span>
                      <strong>{formatCurrency(outstandingAdv)}</strong>
                    </div>
                    <div className="flex justify-between text-[#9B7523]">
                      <span>Advance Deduction</span>
                      <strong>-{formatCurrency(safeDeduction)}</strong>
                    </div>
                    <div className="flex justify-between p-2.5 rounded-lg bg-[#245C3A]/10 font-bold text-[#173F2A]">
                      <span>Net Salary Payable</span>
                      <span>{formatCurrency(netSalaryPayable)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Salary Paid ({formatPaymentMethod(entryForm.paymentMethod)})</span>
                      <strong>{formatCurrency(effectiveSalaryPaid)}</strong>
                    </div>
                    <div className="flex justify-between text-red-700 font-semibold">
                      <span>Remaining Advance Balance</span>
                      <strong>{formatCurrency(remainingAdvanceBalance)}</strong>
                    </div>
                  </div>
                  {entryError && (
                    <AlertBanner type="error" message={entryError} onDismiss={() => setEntryError('')} />
                  )}
                  <div className="flex justify-between gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setEntryStep('edit')}
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back &amp; Edit
                    </Button>
                    <Button
                      type="button"
                      loading={entrySubmitting}
                      onClick={handleConfirmAndPaySalary}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Confirm &amp; Pay Salary
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* 4. PREVIOUS SALARY & ADVANCE HISTORY TABLE (ACTUAL STORED RECORDS) */}
            <div className="border border-[#E5E9E2] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F8F7F0] border-b border-[#E5E9E2] flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
                  Previous Salary &amp; Advance History ({workerDetail.historyRows.length})
                </h3>
                <span className="text-xs text-[#7A857D]">Actual saved records</span>
              </div>

              {workerDetail.historyRows.length === 0 ? (
                <p className="p-4 text-xs text-[#7A857D] text-center">
                  No previous salary or advance history for {workerDetail.worker.name}.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-xs">
                    <thead className="bg-white text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                      <tr>
                        <th className="text-left px-3.5 py-2.5">Date / Week</th>
                        <th className="text-right px-3.5 py-2.5">Salary Earned</th>
                        <th className="text-right px-3.5 py-2.5">Salary Paid</th>
                        <th className="text-right px-3.5 py-2.5">Advance Given</th>
                        <th className="text-right px-3.5 py-2.5">Advance Deducted</th>
                        <th className="text-right px-3.5 py-2.5">Remaining Advance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {workerDetail.historyRows.map((h: any) => (
                        <tr key={h.id} className="hover:bg-[#F8F7F0]/50">
                          <td className="px-3.5 py-2">
                            <span className="font-medium text-[#202B24] block">
                              {h.dateOrWeek}
                            </span>
                            <span className="font-mono text-[10px] text-[#245C3A]">
                              {h.referenceNumber}
                              {h.hasOverlapFlag && (
                                <span className="ml-1.5 font-sans text-amber-800 font-bold">
                                  (Overlap Flagged)
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-3.5 py-2 text-right font-medium">
                            {h.salaryEarned !== null ? formatCurrency(h.salaryEarned) : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-right font-semibold text-emerald-700">
                            {h.salaryPaid !== null ? formatCurrency(h.salaryPaid) : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-right font-semibold text-[#9B7523]">
                            {h.advanceGiven > 0 ? formatCurrency(h.advanceGiven) : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-right text-[#9B7523]">
                            {h.advanceDeducted !== null && h.advanceDeducted > 0
                              ? `-${formatCurrency(h.advanceDeducted)}`
                              : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-right font-bold text-red-700">
                            {formatCurrency(h.remainingAdvance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* PAY REMAINING SALARY BALANCE MODAL */}
      <Modal
        isOpen={!!payDueModal}
        onClose={() => setPayDueModal(null)}
        title="Pay Remaining Salary Balance"
        subtitle={payDueModal ? `${payDueModal.salaryNumber} — ${payDueModal.workerName}` : ''}
        size="sm"
      >
        {payDueModal && (
          <form onSubmit={handlePayRemainingBalance} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F8F7F0] flex justify-between text-sm">
              <span className="text-[#7A857D]">Remaining Salary Due:</span>
              <strong className="text-red-700">{formatCurrency(payDueModal.remainingSalary)}</strong>
            </div>
            <Input
              label="Amount Being Paid (₹)"
              type="number"
              step="0.01"
              min="1"
              max={payDueModal.remainingSalary}
              required
              value={payDueAmount}
              onChange={(e) => setPayDueAmount(e.target.value)}
            />
            <Select
              label="Payment Method"
              value={payDueMethod}
              onChange={(e) => setPayDueMethod(e.target.value)}
              options={[
                { value: 'CASH', label: 'Cash' },
                { value: 'UPI', label: 'UPI / GPay' },
                { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPayDueModal(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={payDueSubmitting}>
                Confirm &amp; Pay Salary
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* SIMPLE SALARY RECEIPT MODAL */}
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
              <p className="text-[11px] text-[#D4A84B] font-semibold uppercase tracking-widest">
                Rooted in Tradition. Built on Trust.
              </p>
              <p className="text-xs text-[#7A857D] mt-1">Weekly Salary Payment Receipt</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8F7F0] p-3.5 rounded-xl border border-[#E5E9E2]">
              <div>
                <span className="text-[#7A857D] block">Receipt #</span>
                <strong className="font-mono text-[#245C3A]">{salaryReceipt.salaryNumber}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Payment Date</span>
                <strong>{formatDate(salaryReceipt.paymentDate || salaryReceipt.createdAt)}</strong>
              </div>
              <div>
                <span className="text-[#7A857D] block">Worker Name</span>
                <strong>{salaryReceipt.workerName}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Salary Week</span>
                <strong>
                  {formatDate(salaryReceipt.weekStartDate)} – {formatDate(salaryReceipt.weekEndDate)}
                </strong>
              </div>
              <div>
                <span className="text-[#7A857D] block">Payment Method</span>
                <strong>{formatPaymentMethod(salaryReceipt.paymentMethod)}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Status</span>
                <strong className="text-emerald-700">{salaryReceipt.paymentStatus}</strong>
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
                <span className="text-base">{formatCurrency(salaryReceipt.amountPaid)}</span>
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

            {salaryReceipt.notes && (
              <p className="text-xs text-[#7A857D]">
                <strong>Notes:</strong> {salaryReceipt.notes}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setSalaryReceipt(null)}>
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

      {/* ADVANCE RECEIPT MODAL */}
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
              <p className="text-xs text-[#7A857D] mt-0.5">Worker Advance Receipt</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Receipt #:</span>
                <strong className="font-mono text-[#245C3A]">{advanceReceipt.advanceNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Worker:</span>
                <strong>{advanceReceipt.workerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Date:</span>
                <strong>{formatDate(advanceReceipt.date)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Payment Method:</span>
                <strong>{formatPaymentMethod(advanceReceipt.paymentMethod)}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E5E9E2]">
                <span className="font-semibold">Amount Given:</span>
                <strong className="text-[#9B7523] text-base">
                  {formatCurrency(advanceReceipt.amount)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Unrecovered Amount:</span>
                <strong className="text-red-700">
                  {formatCurrency(advanceReceipt.remainingAmount ?? advanceReceipt.amount)}
                </strong>
              </div>
              {(advanceReceipt.notes || advanceReceipt.reason) && (
                <p className="text-xs text-[#7A857D] pt-1">
                  <strong>Notes:</strong> {advanceReceipt.notes || advanceReceipt.reason}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setAdvanceReceipt(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
