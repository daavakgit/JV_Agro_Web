'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import { useLanguage } from '@/context/LanguageContext';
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
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ShieldAlert,
  History,
  FileText,
  Lock,
  ArrowLeft,
  Eye,
  IndianRupee,
  Sparkles,
  Search,
  Layers,
} from 'lucide-react';

interface UnsettledWorkLogItem {
  id: string;
  date: string;
  dayName: string;
  workType: string;
  unitsCount: number;
  rateApplied: number;
  totalEarnings: number;
  notes: string;
}

interface UnsettledWeekBucket {
  weekStartDate: string;
  weekEndDate: string;
  periodLabel: string;
  isCurrentWeek: boolean;
  unitsCount: number;
  earnedAmount: number;
  logsCount: number;
  workLogs: UnsettledWorkLogItem[];
  advancesInWeek: Array<{
    id: string;
    advanceNumber: string;
    date: string;
    amount: number;
    remainingAmount: number;
    paymentMethod: string;
    notes: string;
  }>;
  existingSlipsInWeek: Array<{
    id: string;
    salaryNumber: string;
    weekStartDate: string;
    weekEndDate: string;
    periodLabel: string;
    grossSalary: number;
    amountPaid: number;
    remainingSalary: number;
    paymentStatus: string;
  }>;
}

interface ConsolidatedWorkerRow {
  workerId: string;
  workerName: string;
  phone: string;
  workerType: string;
  wageCalculationType: string;
  defaultRate: number;
  status: string;
  unsettledLogsCount: number;
  settledLogsCount: number;
  unsettledWeeksCount: number;
  unsettledWorkUnits: number;
  unsettledWorkEarnings: number;
  unpaidSlipsCount: number;
  unpaidSlipsBalance: number;
  totalUnsettledSalary: number;
  outstandingAdvance: number;
  hasUnsettledSalary: boolean;
  salaryStatus:
    | 'UNSETTLED_AND_PARTIAL'
    | 'UNSETTLED'
    | 'PARTIAL_DUE'
    | 'SETTLED'
    | 'NO_PENDING';
  unsettledWeeks: UnsettledWeekBucket[];
  unpaidSlips: any[];
  latestSlip: any | null;
  historyRows: any[];
  totalSlipsCount: number;
}

interface ConsolidatedSummary {
  totalWorkersWithUnsettledSalary: number;
  totalUnsettledWorkDays: number;
  totalUnsettledPieceUnits: number;
  totalUnsettledWorkEarnings: number;
  totalUnpaidSlipsBalance: number;
  totalPendingSalary: number;
  totalOutstandingAdvance: number;
}

type HistoryPreset = 'ALL' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM';
type SettleMode = 'ALL_WEEKS' | 'SINGLE_WEEK';

const QUICK_DEDUCTION_PRESETS = [0, 200, 500, 1000];
const TABLE_PAGE_SIZE = 10;

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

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

const formatUnitsLabel = (units: number, wageType?: string) =>
  `${formatNumber(units)} ${wageType === 'PUDI_COUNT' ? 'pudi' : units === 1 ? 'day' : 'days'}`;

export default function SalariesPage() {
  const prefersReduced = useReducedMotion();
  const { t, tCategory, tWageType, tMethod } = useLanguage();

  const [rows, setRows] = useState<ConsolidatedWorkerRow[]>([]);
  const [summary, setSummary] = useState<ConsolidatedSummary>({
    totalWorkersWithUnsettledSalary: 0,
    totalUnsettledWorkDays: 0,
    totalUnsettledPieceUnits: 0,
    totalUnsettledWorkEarnings: 0,
    totalUnpaidSlipsBalance: 0,
    totalPendingSalary: 0,
    totalOutstandingAdvance: 0,
  });
  const [currentWeekPeriod, setCurrentWeekPeriod] = useState<{
    weekStartDate: string;
    weekEndDate: string;
    periodLabel: string;
  } | null>(null);
  const [salaries, setSalaries] = useState<any[]>([]);
  const [audit, setAudit] = useState<any>(null);

  // Filters & Pagination
  const [showAllWorkers, setShowAllWorkers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'MALE' | 'FEMALE'>('ALL');
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Tab & Admin Expandable Section
  const [activeTab, setActiveTab] = useState<'consolidated' | 'history'>('consolidated');
  const [showAdminSection, setShowAdminSection] = useState(false);

  // Payment History State
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyWorkerId, setHistoryWorkerId] = useState('');
  const [historyPreset, setHistoryPreset] = useState<HistoryPreset>('THIS_MONTH');
  const [historyStart, setHistoryStart] = useState('');
  const [historyEnd, setHistoryEnd] = useState('');
  const [historyItems, setHistoryItems] = useState<any[]>([]);

  // Worker Consolidated Details & Settlement Modal
  const [selectedWorker, setSelectedWorker] = useState<ConsolidatedWorkerRow | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [settleMode, setSettleMode] = useState<SettleMode>('ALL_WEEKS');
  const [selectedWeekStart, setSelectedWeekStart] = useState('');
  const [expandedWeekKey, setExpandedWeekKey] = useState<string | null>(null);
  const [entryStep, setEntryStep] = useState<'edit' | 'preview'>('edit');
  const [entryError, setEntryError] = useState('');
  const [entrySubmitting, setEntrySubmitting] = useState(false);
  const [paidManuallyEdited, setPaidManuallyEdited] = useState(false);
  const [entryForm, setEntryForm] = useState({
    salaryAmount: '',
    advanceDeduction: '0',
    salaryPaidAmount: '0',
    paymentMethod: 'CASH',
    notes: '',
  });

  // Multi-week settlement completion summary
  const [multiReceiptSlips, setMultiReceiptSlips] = useState<any[] | null>(null);

  // Pay Remaining Salary Modal (for PARTIAL/PENDING slips)
  const [payDueModal, setPayDueModal] = useState<any>(null);
  const [payDueAmount, setPayDueAmount] = useState('');
  const [payDueMethod, setPayDueMethod] = useState('CASH');
  const [payDueSubmitting, setPayDueSubmitting] = useState(false);

  // Receipt Modals (Salary & Advance)
  const [salaryReceipt, setSalaryReceipt] = useState<any>(null);
  const [advanceReceipt, setAdvanceReceipt] = useState<any>(null);

  const fetchConsolidatedData = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);

    try {
      const [consRes, salRes] = await Promise.all([
        api.get('/salaries/consolidated'),
        api.get('/salaries'),
      ]);

      const payload = consRes.data.data;
      if (payload) {
        setRows(payload.rows || []);
        setSummary(
          payload.summary || {
            totalWorkersWithUnsettledSalary: 0,
            totalUnsettledWorkDays: 0,
            totalUnsettledPieceUnits: 0,
            totalUnsettledWorkEarnings: 0,
            totalUnpaidSlipsBalance: 0,
            totalPendingSalary: 0,
            totalOutstandingAdvance: 0,
          }
        );
        setCurrentWeekPeriod(payload.currentWeekPeriod || null);
        setAudit(payload.audit || null);
      }
      setSalaries(salRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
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

  useEffect(() => {
    fetchConsolidatedData(true);
  }, []);

  useEffect(() => {
    if (activeTab === 'history' && historyPreset !== 'CUSTOM') {
      fetchPaymentHistory(historyWorkerId, historyPreset, historyStart, historyEnd);
    }
  }, [activeTab, historyWorkerId, historyPreset]);

  // Filtered consolidated table rows
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (!showAllWorkers && !r.hasUnsettledSalary) return false;
      if (categoryFilter !== 'ALL' && r.workerType !== categoryFilter) return false;
      if (q && !r.workerName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, showAllWorkers, categoryFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / TABLE_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice(
    (currentPage - 1) * TABLE_PAGE_SIZE,
    currentPage * TABLE_PAGE_SIZE
  );

  // Open Worker Consolidated Salary Details Modal
  const openWorkerDetails = (worker: ConsolidatedWorkerRow, focusEntry = false) => {
    setEntryError('');
    setEntryStep('edit');
    setPaidManuallyEdited(false);
    setSelectedWorker(worker);

    const weekCount = worker.unsettledWeeks.length;
    const defaultMode: SettleMode = weekCount > 1 ? 'ALL_WEEKS' : 'SINGLE_WEEK';
    const defaultWeek =
      worker.unsettledWeeks[0] ||
      (currentWeekPeriod
        ? {
            weekStartDate: currentWeekPeriod.weekStartDate,
            weekEndDate: currentWeekPeriod.weekEndDate,
            periodLabel: currentWeekPeriod.periodLabel,
            earnedAmount: 0,
          }
        : null);

    setSettleMode(defaultMode);
    setSelectedWeekStart(defaultWeek?.weekStartDate || '');
    setExpandedWeekKey(worker.unsettledWeeks[0]?.weekStartDate || null);

    const initialGross =
      defaultMode === 'ALL_WEEKS'
        ? worker.unsettledWorkEarnings
        : defaultWeek?.earnedAmount || 0;
    const initialGrossStr = initialGross > 0 ? String(initialGross) : '';

    setEntryForm({
      salaryAmount: initialGrossStr,
      advanceDeduction: '0',
      salaryPaidAmount: initialGrossStr || '0',
      paymentMethod: 'CASH',
      notes: '',
    });

    setDetailModalOpen(true);

    if (focusEntry) {
      setTimeout(() => {
        document.getElementById('consolidated-salary-entry-box')?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      }, 150);
    }
  };

  // Switch between Settle All Unsettled Weeks vs Settle Week-by-Week
  const handleSwitchSettleMode = (mode: SettleMode, targetWeekStart?: string) => {
    if (!selectedWorker) return;
    setSettleMode(mode);
    setEntryStep('edit');
    setEntryError('');
    setPaidManuallyEdited(false);

    if (mode === 'ALL_WEEKS') {
      const total = selectedWorker.unsettledWorkEarnings;
      setEntryForm((prev) => ({
        ...prev,
        salaryAmount: total > 0 ? String(total) : '',
        advanceDeduction: '0',
        salaryPaidAmount: total > 0 ? String(total) : '0',
      }));
      return;
    }

    const weekStart = targetWeekStart || selectedWeekStart || selectedWorker.unsettledWeeks[0]?.weekStartDate || '';
    setSelectedWeekStart(weekStart);
    const weekObj = selectedWorker.unsettledWeeks.find((w) => w.weekStartDate === weekStart);
    const gross = weekObj?.earnedAmount || 0;
    setEntryForm((prev) => ({
      ...prev,
      salaryAmount: gross > 0 ? String(gross) : '',
      advanceDeduction: '0',
      salaryPaidAmount: gross > 0 ? String(gross) : '0',
    }));
  };

  // Active target week object (for single-week settlement mode)
  const activeSingleWeek: UnsettledWeekBucket | null = useMemo(() => {
    if (!selectedWorker) return null;
    const found = selectedWorker.unsettledWeeks.find((w) => w.weekStartDate === selectedWeekStart);
    return found || selectedWorker.unsettledWeeks[0] || null;
  }, [selectedWorker, selectedWeekStart]);

  const isMultiWeekMode =
    !!selectedWorker && settleMode === 'ALL_WEEKS' && selectedWorker.unsettledWeeks.length > 1;

  // Live Salary & Advance Calculations
  const enteredSalary = Number(entryForm.salaryAmount);
  const validEnteredSalary = isMultiWeekMode
    ? round2(selectedWorker?.unsettledWorkEarnings || 0)
    : entryForm.salaryAmount !== '' && !Number.isNaN(enteredSalary) && enteredSalary > 0
    ? round2(enteredSalary)
    : 0;

  const outstandingAdv = round2(Number(selectedWorker?.outstandingAdvance || 0));
  const maxDeductible = round2(Math.min(validEnteredSalary, outstandingAdv));

  const deductionNum = Number(entryForm.advanceDeduction);
  let deductionError: string | null = null;
  if (entryForm.advanceDeduction === '' || Number.isNaN(deductionNum)) {
    deductionError = 'Enter a valid advance deduction amount (0 or higher).';
  } else if (deductionNum < 0) {
    deductionError = 'Advance deduction cannot be negative.';
  } else if (outstandingAdv === 0 && deductionNum > 0) {
    deductionError = 'Worker has ₹0 outstanding advance balance; deduction must be ₹0.';
  } else if (deductionNum > outstandingAdv) {
    deductionError = `Deduction cannot exceed Outstanding Advance Balance (${formatCurrency(outstandingAdv)}).`;
  } else if (validEnteredSalary > 0 && deductionNum > validEnteredSalary) {
    deductionError = `Deduction cannot exceed Salary Amount (${formatCurrency(validEnteredSalary)}).`;
  }

  const safeDeduction = deductionError ? 0 : round2(deductionNum);
  const netSalaryPayable = round2(Math.max(0, validEnteredSalary - safeDeduction));
  const remainingAdvanceBalance = round2(Math.max(0, outstandingAdv - safeDeduction));
  const effectiveSalaryPaid = paidManuallyEdited
    ? round2(Number(entryForm.salaryPaidAmount) || 0)
    : netSalaryPayable;

  let salaryAmountError: string | null = null;
  if (validEnteredSalary <= 0) {
    salaryAmountError = isMultiWeekMode
      ? 'No unsettled work earnings available to settle.'
      : 'Please enter Salary Amount greater than ₹0.';
  }

  let paidAmountError: string | null = null;
  if (effectiveSalaryPaid < 0) {
    paidAmountError = 'Salary paid amount cannot be negative.';
  } else if (effectiveSalaryPaid > netSalaryPayable) {
    paidAmountError = `Salary paid (${formatCurrency(effectiveSalaryPaid)}) cannot exceed Net Salary Payable (${formatCurrency(netSalaryPayable)}).`;
  }

  // Per-week sequential allocation preview for multi-week settlement
  const multiWeekPlan = useMemo(() => {
    if (!isMultiWeekMode || !selectedWorker) return [];
    let advLeft = safeDeduction;
    let paidLeft = effectiveSalaryPaid;
    return selectedWorker.unsettledWeeks.map((w) => {
      const gross = round2(w.earnedAmount);
      const dedHere = round2(Math.min(gross, advLeft));
      advLeft = round2(Math.max(0, advLeft - dedHere));
      const netHere = round2(Math.max(0, gross - dedHere));
      const paidHere = round2(Math.min(netHere, paidLeft));
      paidLeft = round2(Math.max(0, paidLeft - paidHere));
      return {
        weekStartDate: w.weekStartDate,
        weekEndDate: w.weekEndDate,
        periodLabel: w.periodLabel,
        unitsCount: w.unitsCount,
        workLogIds: w.workLogs.map((l) => l.id),
        grossSalary: gross,
        advanceRecovery: dedHere,
        netSalary: netHere,
        amountPaid: paidHere,
        remainingSalary: round2(Math.max(0, netHere - paidHere)),
      };
    });
  }, [isMultiWeekMode, selectedWorker, safeDeduction, effectiveSalaryPaid]);

  const handleSalaryAmountChange = (val: string) => {
    const sal = Math.max(0, Number(val) || 0);
    const ded = Math.max(0, Number(entryForm.advanceDeduction) || 0);
    const nextNet = round2(Math.max(0, sal - (ded <= sal && ded <= outstandingAdv ? ded : 0)));
    setEntryError('');
    setEntryForm((prev) => ({
      ...prev,
      salaryAmount: val,
      ...(paidManuallyEdited ? {} : { salaryPaidAmount: String(nextNet) }),
    }));
  };

  const handleDeductionChange = (val: string) => {
    const ded = Math.max(0, Number(val) || 0);
    const nextNet = round2(
      Math.max(0, validEnteredSalary - (ded <= validEnteredSalary && ded <= outstandingAdv ? ded : 0))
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
    if (!selectedWorker || salaryAmountError || deductionError || paidAmountError) return;

    setEntrySubmitting(true);
    setEntryError('');
    setError('');

    try {
      if (isMultiWeekMode) {
        const createdSlips: any[] = [];
        for (const item of multiWeekPlan) {
          const res = await api.post('/salaries/generate', {
            workerId: selectedWorker.workerId,
            weekStartDate: item.weekStartDate,
            weekEndDate: item.weekEndDate,
            grossSalary: item.grossSalary,
            advanceRecovery: item.advanceRecovery,
            amountPaid: item.amountPaid,
            paymentMethod: entryForm.paymentMethod,
            notes: entryForm.notes
              ? `${entryForm.notes} (Consolidated settlement)`
              : `Consolidated settlement (${item.periodLabel})`,
            workLogIds: item.workLogIds,
          });
          createdSlips.push(res.data.data);
        }

        setDetailModalOpen(false);
        setMultiReceiptSlips(createdSlips);
        const totalPaidNow = createdSlips.reduce((s, x) => s + (Number(x.amountPaid) || 0), 0);
        const totalDeducted = createdSlips.reduce((s, x) => s + (Number(x.advanceDeduction) || 0), 0);
        setSuccess(
          `Settled ${createdSlips.length} original weekly statements for ${selectedWorker.workerName}: Gross ${formatCurrency(validEnteredSalary)}, Advance Deducted ${formatCurrency(totalDeducted)}, Paid ${formatCurrency(totalPaidNow)}.`
        );
      } else {
        const startDate = activeSingleWeek?.weekStartDate || currentWeekPeriod?.weekStartDate || '';
        const endDate = activeSingleWeek?.weekEndDate || currentWeekPeriod?.weekEndDate || '';
        const logIds = activeSingleWeek ? activeSingleWeek.workLogs.map((l) => l.id) : [];

        const res = await api.post('/salaries/generate', {
          workerId: selectedWorker.workerId,
          weekStartDate: startDate,
          weekEndDate: endDate,
          grossSalary: validEnteredSalary,
          advanceRecovery: safeDeduction,
          amountPaid: effectiveSalaryPaid,
          paymentMethod: entryForm.paymentMethod,
          notes: entryForm.notes,
          workLogIds: logIds,
        });

        const createdSlip = res.data.data;
        setDetailModalOpen(false);
        setSalaryReceipt(createdSlip);
        setSuccess(
          `Salary recorded for ${createdSlip.workerName}: Salary ${formatCurrency(createdSlip.grossSalary)}, Advance Deducted ${formatCurrency(createdSlip.advanceDeduction)}, Paid ${formatCurrency(createdSlip.amountPaid)}.`
        );
      }

      await fetchConsolidatedData(false);
      if (activeTab === 'history') {
        await fetchPaymentHistory();
      }
    } catch (err) {
      setEntryError(getErrorMessage(err));
      // Refresh in case earlier weeks in a multi-week batch succeeded before an error
      await fetchConsolidatedData(false);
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
      setDetailModalOpen(false);
      setSuccess(`Salary balance paid to ${payDueModal.workerName}.`);
      await fetchConsolidatedData(false);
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

  const sectionAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle={t('salaries.consolidatedTitle')}>
      <motion.div {...sectionAnim(0)}>
        <PageHeader
          title={t('salaries.consolidatedTitle')}
          description={t('salaries.consolidatedDesc')}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant={activeTab === 'consolidated' ? 'primary' : 'secondary'}
                loading={refreshing && activeTab === 'consolidated'}
                onClick={async () => {
                  setError('');
                  setActiveTab('consolidated');
                  await fetchConsolidatedData(false);
                }}
                className={
                  activeTab === 'consolidated'
                    ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/40 shadow-[0_8px_20px_-6px_rgba(23,107,69,0.5)] hover:-translate-y-0.5'
                    : 'border-[#DFDCD0] hover:border-[#176B45]/40'
                }
              >
                <Wallet className="w-4 h-4" />
                {t('salaries.consolidatedTitle')}
              </Button>
              <Button
                type="button"
                variant={activeTab === 'history' ? 'primary' : 'secondary'}
                loading={historyLoading && activeTab === 'history'}
                onClick={async () => {
                  setError('');
                  setActiveTab('history');
                  await fetchPaymentHistory(historyWorkerId, historyPreset, historyStart, historyEnd);
                }}
                className={
                  activeTab === 'history'
                    ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/40 shadow-[0_8px_20px_-6px_rgba(23,107,69,0.5)] hover:-translate-y-0.5'
                    : 'border-[#DFDCD0] hover:border-[#176B45]/40'
                }
              >
                <History className="w-4 h-4" />
                {t('advances.paymentHistoryTitle')}
              </Button>
            </div>
          }
        />
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* Compact Consolidated Summary Cards */}
      <motion.div {...sectionAnim(0.05)} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title={t('salaries.workersWithUnsettled')}
          value={summary.totalWorkersWithUnsettledSalary}
          numericValue={summary.totalWorkersWithUnsettledSalary}
          formatter={(v) => formatNumber(Math.round(v))}
          subtitle={`${t('salaries.totalOutstandingAdvance')}: ${formatCurrency(summary.totalOutstandingAdvance)}`}
          icon={Users}
          accent="green"
          variant="deep-emerald"
          showSparkline
        />
        <StatCard
          title={t('salaries.totalUnsettledDays')}
          value={`${formatNumber(summary.totalUnsettledWorkDays)} days`}
          numericValue={summary.totalUnsettledWorkDays}
          formatter={(v) => `${formatNumber(round2(v))} days`}
          subtitle={
            summary.totalUnsettledPieceUnits > 0
              ? `+ ${formatNumber(summary.totalUnsettledPieceUnits)} pudi (piece rate)`
              : 'Across all unsettled weeks'
          }
          icon={CalendarDays}
          accent="gold"
          variant="gold"
          showSparkline
        />
        <StatCard
          title={t('salaries.totalPendingSalary')}
          value={formatCurrency(summary.totalPendingSalary)}
          numericValue={summary.totalPendingSalary}
          formatter={formatCurrency}
          subtitle={
            summary.totalUnpaidSlipsBalance > 0
              ? `Work: ${formatCurrency(summary.totalUnsettledWorkEarnings)} + Slip Due: ${formatCurrency(summary.totalUnpaidSlipsBalance)}`
              : 'Unsettled earnings across all weeks'
          }
          icon={Wallet}
          accent="gold"
          variant="emerald"
          showSparkline
        />
      </motion.div>

      {/* TAB 1: CONSOLIDATED UNSETTLED WORKER SALARY TABLE */}
      {activeTab === 'consolidated' && (
        <div className="space-y-6">
          {/* Compact Search & Filter Bar (NO week navigation / NO week dropdown) */}
          <motion.div {...sectionAnim(0.1)}>
            <Card className="p-4 border-[#DFDCD0] shadow-[0_10px_28px_-12px_rgba(11,43,32,0.12)]">
              <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllWorkers(false);
                      setPage(1);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      !showAllWorkers
                        ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] text-[#F6E6C6] border-[#C5A46D]/45 shadow-sm'
                        : 'bg-[#FAF9F5] text-[#5C6B62] border-[#DFDCD0] hover:text-[#0B2B20]'
                    }`}
                  >
                    {t('salaries.unsettledOnly')} ({summary.totalWorkersWithUnsettledSalary})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllWorkers(true);
                      setPage(1);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      showAllWorkers
                        ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] text-[#F6E6C6] border-[#C5A46D]/45 shadow-sm'
                        : 'bg-[#FAF9F5] text-[#5C6B62] border-[#DFDCD0] hover:text-[#0B2B20]'
                    }`}
                  >
                    {t('salaries.allWorkers')} ({rows.length})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 flex-1 md:justify-end">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 text-[#6A7870] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPage(1);
                      }}
                      placeholder={t('salaries.searchWorkersPlaceholder')}
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-[#FAF9F5] text-[#0B2B20] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15"
                    />
                  </div>
                  <select
                    aria-label={t('salaries.category')}
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value as 'ALL' | 'MALE' | 'FEMALE');
                      setPage(1);
                    }}
                    className="px-3 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-[#FAF9F5] text-[#0B2B20] font-medium focus:outline-none focus:bg-white focus:border-[#176B45]"
                  >
                    <option value="ALL">{t('salaries.allCategories')}</option>
                    <option value="MALE">{tCategory('MALE')}</option>
                    <option value="FEMALE">{tCategory('FEMALE')}</option>
                  </select>
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Consolidated Worker Salary Table */}
          <motion.div {...sectionAnim(0.14)}>
            <Card className="overflow-hidden rounded-2xl border-[#DFDCD0] bg-white shadow-[0_14px_38px_-14px_rgba(11,43,32,0.14)]">
              {loading ? (
                <LoadingState message={t('salaries.loadingSalaries')} />
              ) : filteredRows.length === 0 ? (
                <EmptyState
                  title={showAllWorkers ? t('workers.noWorkers') : t('salaries.noUnsettledTitle')}
                  description={
                    showAllWorkers
                      ? t('workers.noWorkersDesc')
                      : t('salaries.noUnsettledDesc')
                  }
                  action={
                    !showAllWorkers && rows.length > 0 ? (
                      <Button variant="secondary" size="sm" onClick={() => setShowAllWorkers(true)}>
                        {t('salaries.allWorkers')} ({rows.length})
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead className="bg-[#0B2B20] text-[11px] uppercase tracking-[0.09em] text-[#F7F5EE] border-b-2 border-[#C5A46D]">
                        <tr>
                          <th className="text-left px-5 py-4 font-semibold">{t('salaries.workerName')}</th>
                          <th className="text-left px-4 py-4 font-semibold">{t('salaries.category')}</th>
                          <th className="text-right px-4 py-4 font-semibold">{t('salaries.unsettledWorkCol')}</th>
                          <th className="text-right px-4 py-4 font-semibold">{t('salaries.totalUnsettledSalaryCol')}</th>
                          <th className="text-right px-4 py-4 font-semibold">{t('salaries.advanceBalance')}</th>
                          <th className="text-center px-4 py-4 font-semibold">{t('salaries.salaryStatus')}</th>
                          <th className="text-right px-5 py-4 font-semibold">{t('common.actions')}</th>
                        </tr>
                      </thead>
                      <tbody
                        key={`consolidated-page-${currentPage}-${showAllWorkers}-${categoryFilter}`}
                        className={`divide-y divide-[#EAECE6] bg-white ${
                          pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                        }`}
                      >
                        {paginatedRows.map((row, rowIdx) => {
                          const isMale = row.workerType === 'MALE';
                          const firstUnpaidSlip = row.unpaidSlips[0] || null;

                          return (
                            <tr
                              key={row.workerId}
                              onClick={() => openWorkerDetails(row, false)}
                              style={{ '--row-delay': `${rowIdx * 24}ms` } as React.CSSProperties}
                              className="jv-stagger-row bg-white even:bg-[#F7F5EE]/55 hover:bg-[#E8EFE9]/60 hover:shadow-[inset_3px_0_0_0_#C5A46D,0_2px_10px_rgba(11,43,32,0.05)] cursor-pointer transition-all duration-200 group"
                            >
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div
                                    className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center shrink-0 shadow-sm ${
                                      isMale
                                        ? 'bg-gradient-to-br from-[#176B45] to-[#0B2B20] text-white ring-2 ring-[#176B45]/20'
                                        : 'bg-gradient-to-br from-[#C5A46D] to-[#8E6C32] text-white ring-2 ring-[#C5A46D]/30'
                                    }`}
                                  >
                                    {row.workerName?.charAt(0)?.toUpperCase() || 'W'}
                                  </div>
                                  <div>
                                    <p className="font-bold text-[#0B2B20] group-hover:text-[#176B45] text-base transition-colors">
                                      {row.workerName}
                                    </p>
                                    {row.unsettledWeeksCount > 0 ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#176B45] mt-0.5">
                                        <Layers className="w-3 h-3" />
                                        {row.unsettledWeeksCount} {t('salaries.weeksCount')}
                                      </span>
                                    ) : row.unpaidSlipsCount > 0 ? (
                                      <span className="text-[11px] font-semibold text-amber-800 mt-0.5 block">
                                        {row.unpaidSlipsCount} partial slip(s)
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-4">
                                <div className="flex flex-col items-start gap-1">
                                  <Badge variant={isMale ? 'green' : 'gold'}>
                                    {tCategory(row.workerType)}
                                  </Badge>
                                  <span className="text-xs text-[#6A7870]">
                                    {tWageType(row.wageCalculationType)}
                                  </span>
                                </div>
                              </td>

                              <td className="px-4 py-4 text-right tabular-nums">
                                {row.unsettledLogsCount > 0 ? (
                                  <>
                                    <span className="font-bold text-[#0B2B20] text-sm">
                                      {formatUnitsLabel(row.unsettledWorkUnits, row.wageCalculationType)}
                                    </span>
                                    <span className="block text-[11px] text-[#6A7870] mt-0.5">
                                      {row.unsettledLogsCount} log(s)
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[#6A7870] text-xs">—</span>
                                )}
                              </td>

                              <td className="px-4 py-4 text-right tabular-nums">
                                <span
                                  className={`font-extrabold text-base ${
                                    row.totalUnsettledSalary > 0 ? 'text-[#176B45]' : 'text-[#6A7870]'
                                  }`}
                                >
                                  {formatCurrency(row.totalUnsettledSalary)}
                                </span>
                                {row.unsettledWorkEarnings > 0 && row.unpaidSlipsBalance > 0 && (
                                  <span className="block text-[10.5px] text-[#6A7870] mt-0.5">
                                    Work {formatCurrency(row.unsettledWorkEarnings)} + Due{' '}
                                    {formatCurrency(row.unpaidSlipsBalance)}
                                  </span>
                                )}
                              </td>

                              <td className="px-4 py-4 text-right tabular-nums">
                                {row.outstandingAdvance > 0 ? (
                                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-red-50/90 text-red-700 border border-red-200/80">
                                    {formatCurrency(row.outstandingAdvance)}
                                  </span>
                                ) : (
                                  <span className="font-semibold text-[#6A7870]">
                                    {formatCurrency(0)}
                                  </span>
                                )}
                              </td>

                              <td className="px-4 py-4 text-center">
                                {row.salaryStatus === 'UNSETTLED_AND_PARTIAL' ? (
                                  <Badge variant="warning">{t('salaries.unsettledAndPartial')}</Badge>
                                ) : row.salaryStatus === 'UNSETTLED' ? (
                                  <Badge variant="gold">{t('salaries.unsettledWork')}</Badge>
                                ) : row.salaryStatus === 'PARTIAL_DUE' ? (
                                  <Badge variant="warning">{t('salaries.partialDue')}</Badge>
                                ) : row.salaryStatus === 'SETTLED' ? (
                                  <Badge variant="green">{t('salaries.allSettled')}</Badge>
                                ) : (
                                  <Badge variant="neutral">{t('salaries.noWorkLogged')}</Badge>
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
                                    onClick={() => openWorkerDetails(row, false)}
                                    className="hover:border-[#176B45]/35"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-[#176B45]" />
                                    {t('salaries.viewSalaryDetails')}
                                  </Button>

                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => openWorkerHistory(row.workerId)}
                                  >
                                    <History className="w-3.5 h-3.5" />
                                    {t('advances.ledger')}
                                  </Button>

                                  <Button
                                    size="sm"
                                    onClick={() => openWorkerDetails(row, true)}
                                    className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/40 shadow-sm hover:shadow-md hover:-translate-y-0.5"
                                  >
                                    <Wallet className="w-3.5 h-3.5 text-[#F6E6C6]" />
                                    {t('salaries.enterSalary')}
                                  </Button>

                                  {firstUnpaidSlip && (
                                    <Button
                                      size="sm"
                                      variant="gold"
                                      onClick={() => {
                                        setPayDueModal(firstUnpaidSlip);
                                        setPayDueAmount(String(firstUnpaidSlip.remainingSalary));
                                        setPayDueMethod(firstUnpaidSlip.paymentMethod || 'CASH');
                                      }}
                                      className="hover:-translate-y-0.5"
                                    >
                                      {t('salaries.payBalance')}
                                    </Button>
                                  )}

                                  {row.latestSlip && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => openReceiptById(row.latestSlip)}
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      {t('salaries.viewReceipt')}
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
                    currentPage={currentPage}
                    totalItems={filteredRows.length}
                    pageSize={TABLE_PAGE_SIZE}
                    itemLabel="workers"
                    onPageChange={(nextPage, direction) => {
                      setPageDirection(direction);
                      setPage(nextPage);
                    }}
                  />
                </>
              )}
            </Card>
          </motion.div>

          {/* Expandable Admin & Audit Section */}
          <Card className="overflow-hidden border-[#DFDCD0] shadow-[0_8px_24px_-12px_rgba(11,43,32,0.1)]">
            <button
              type="button"
              onClick={() => setShowAdminSection((v) => !v)}
              className="w-full px-5 py-4 bg-[#FAF9F5] flex items-center justify-between text-left hover:bg-[#F3EFE2] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert
                  className={`w-4 h-4 ${audit?.hasIssues ? 'text-amber-700' : 'text-[#176B45]'}`}
                />
                <span className="text-sm font-bold text-[#0B2B20]">
                  Admin Details, Historical Statements &amp; Overlap Audit
                </span>
                {audit?.hasIssues && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    {audit.overlapCount} Historical Overlap Flagged
                  </span>
                )}
              </div>
              {showAdminSection ? (
                <ChevronUp className="w-4 h-4 text-[#6A7870]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#6A7870]" />
              )}
            </button>

            {showAdminSection && (
              <div className="p-5 space-y-5 border-t border-[#E4E7DF]">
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
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#176B45] mb-2">
                    All Historical Salary Statements ({salaries.length})
                  </h4>
                  <div className="border border-[#DFDCD0] rounded-xl overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#0B2B20] text-[#F7F5EE] uppercase border-b-2 border-[#C5A46D]">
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
                      <tbody className="divide-y divide-[#EAECE6] bg-white">
                        {salaries.map((s) => (
                          <tr
                            key={s.id}
                            className={s.hasOverlapFlag ? 'bg-amber-50/50' : 'even:bg-[#F7F5EE]/50'}
                          >
                            <td className="px-3.5 py-2.5 font-mono font-bold text-[#176B45]">
                              {s.salaryNumber}
                              {s.workLogs?.length > 0 && (
                                <span className="block text-[10px] font-sans text-emerald-700">
                                  <Lock className="w-2.5 h-2.5 inline mr-0.5" />
                                  {s.workLogs.length} logs locked
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span className="font-semibold text-[#0B2B20]">{s.workerName}</span>
                              {s.hasOverlapFlag && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                  OVERLAP
                                </span>
                              )}
                              <span className="block text-[#6A7870]">
                                {formatDate(s.weekStartDate)} – {formatDate(s.weekEndDate)}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums">
                              {formatCurrency(s.grossSalary)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-[#8E6C32] tabular-nums">
                              -{formatCurrency(s.advanceDeduction)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-[#176B45] tabular-nums">
                              {formatCurrency(s.amountPaid)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-red-700 font-semibold tabular-nums">
                              {formatCurrency(s.outstandingAdvance)}
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <PaymentStatusBadge status={s.paymentStatus} />
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => openReceiptById(s)}
                                className="p-1.5 rounded-lg text-[#176B45] hover:bg-[#E8EFE9]"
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

      {/* TAB 2: PAYMENT HISTORY VIEW */}
      {activeTab === 'history' && (
        <motion.div {...sectionAnim(0.1)}>
          <Card className="overflow-hidden rounded-2xl border-[#DFDCD0] shadow-[0_14px_38px_-14px_rgba(11,43,32,0.14)]">
            <div className="p-4 sm:p-5 bg-[#FAF9F5] border-b border-[#E4E7DF] space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0B2B20]">
                    Worker Salary &amp; Advance Payment History
                  </h2>
                  <p className="text-xs text-[#6A7870] mt-0.5">
                    View all salary payments and advances given for each worker.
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
                          : 'bg-white text-[#5C6B62] border-[#E2E4DC] hover:text-[#0B2B20]'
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
                      ...rows.map((r) => ({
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
                    {historyItems.map((tx) => (
                      <tr key={tx.id} className="even:bg-[#F7F5EE]/55 hover:bg-[#E8EFE9]/60 transition-colors">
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
        </motion.div>
      )}

      {/* CONSOLIDATED WORKER SALARY DETAILS & SETTLEMENT MODAL */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => {
          if (!entrySubmitting) setDetailModalOpen(false);
        }}
        title={
          selectedWorker
            ? `${selectedWorker.workerName} — Consolidated Salary Details`
            : 'Worker Salary Details'
        }
        subtitle={
          selectedWorker
            ? `${getCategoryLabel(selectedWorker.workerType)} • ${getWorkerWageLabel(
                selectedWorker.wageCalculationType
              )} • ${selectedWorker.unsettledWeeksCount} unsettled week(s)`
            : ''
        }
        size="xl"
        headerIcon={<Wallet className="w-5 h-5" />}
      >
        {selectedWorker && (
          <div className="space-y-6">
            {entryError && (
              <AlertBanner type="error" message={entryError} onDismiss={() => setEntryError('')} />
            )}

            {/* 1. WORKER CONSOLIDATED SUMMARY CARDS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#DFDCD0] shadow-sm">
                <span className="text-[10px] uppercase tracking-wider text-[#6A7870] font-semibold block">
                  Worker &amp; Rate
                </span>
                <strong className="text-sm text-[#0B2B20] block mt-1">
                  {selectedWorker.workerName}
                </strong>
                <span className="text-[#176B45] font-semibold">
                  {getCategoryLabel(selectedWorker.workerType)} •{' '}
                  {formatCurrency(selectedWorker.defaultRate)}
                  {selectedWorker.wageCalculationType === 'PUDI_COUNT' ? '/pudi' : '/day'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#F2FAF5] to-white border border-[#176B45]/25 shadow-sm">
                <span className="text-[10px] uppercase tracking-wider text-[#176B45] font-semibold block">
                  Unsettled Work Total
                </span>
                <strong className="text-sm text-[#0B2B20] block mt-1 tabular-nums">
                  {formatUnitsLabel(
                    selectedWorker.unsettledWorkUnits,
                    selectedWorker.wageCalculationType
                  )}
                </strong>
                <span className="text-[#6A7870]">
                  Across {selectedWorker.unsettledWeeksCount} week(s)
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#0B2B20] to-[#176B45] text-white border border-[#C5A46D]/40 shadow-sm">
                <span className="text-[10px] uppercase tracking-wider text-[#E8EFE9]/80 font-semibold block">
                  Total Unsettled Salary
                </span>
                <strong className="text-base font-extrabold text-[#F6E6C6] block mt-1 tabular-nums">
                  {formatCurrency(selectedWorker.totalUnsettledSalary)}
                </strong>
                <span className="text-[#E8EFE9]/80">
                  {selectedWorker.unpaidSlipsBalance > 0
                    ? `Work ${formatCurrency(selectedWorker.unsettledWorkEarnings)} + Due ${formatCurrency(selectedWorker.unpaidSlipsBalance)}`
                    : 'All unsettled logs'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#FFF9EB] to-white border border-[#C5A46D]/50 shadow-sm">
                <span className="text-[10px] uppercase tracking-wider text-[#8E6C32] font-semibold block">
                  Advance Balance
                </span>
                <strong className="text-base font-extrabold text-red-700 block mt-1 tabular-nums">
                  {formatCurrency(selectedWorker.outstandingAdvance)}
                </strong>
                <span className="text-[#6A7870]">Available to recover</span>
              </div>
            </div>

            {/* 2. ORIGINAL WEEK-WISE UNSETTLED BREAKDOWN */}
            <div className="border border-[#DFDCD0] rounded-2xl overflow-hidden shadow-sm bg-white">
              <div className="px-4 py-3 bg-[#FAF9F5] border-b border-[#E4E7DF] flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B2B20] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#176B45]" />
                  {t('salaries.weekBreakdown')} ({selectedWorker.unsettledWeeks.length})
                </h3>
                <span className="text-xs text-[#6A7870]">
                  Original Monday–Sunday records preserved separately
                </span>
              </div>

              {selectedWorker.unsettledWeeks.length === 0 ? (
                <p className="p-5 text-xs text-[#6A7870] text-center">
                  No unsettled daily work logs across any week for {selectedWorker.workerName}.
                </p>
              ) : (
                <div className="divide-y divide-[#EAECE6]">
                  {selectedWorker.unsettledWeeks.map((week, idx) => {
                    const isExpanded = expandedWeekKey === week.weekStartDate;
                    return (
                      <div key={week.weekStartDate} className="bg-white">
                        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F7F5EE]/60 transition-colors">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedWeekKey(isExpanded ? null : week.weekStartDate)
                            }
                            className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#176B45] shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#6A7870] shrink-0" />
                            )}
                            <div>
                              <p className="text-xs font-bold text-[#0B2B20] flex flex-wrap items-center gap-2">
                                <span>
                                  Week {idx + 1}: {week.periodLabel}
                                </span>
                                {week.isCurrentWeek && (
                                  <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-[#E8EFE9] text-[#176B45]">
                                    Current Week
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[#6A7870] mt-0.5">
                                {formatUnitsLabel(
                                  week.unitsCount,
                                  selectedWorker.wageCalculationType
                                )}{' '}
                                • {week.logsCount} log(s)
                                {week.advancesInWeek.length > 0 &&
                                  ` • Advances in week: ${formatCurrency(
                                    week.advancesInWeek.reduce((s, a) => s + a.amount, 0)
                                  )}`}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-2.5">
                            <span className="text-sm font-extrabold text-[#176B45] tabular-nums">
                              {formatCurrency(week.earnedAmount)}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                handleSwitchSettleMode('SINGLE_WEEK', week.weekStartDate);
                                document
                                  .getElementById('consolidated-salary-entry-box')
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                              }}
                            >
                              Settle This Week
                            </Button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-4 pb-3">
                            <div className="border border-[#E4E7DF] rounded-xl overflow-x-auto">
                              <table className="w-full text-xs">
                                <thead className="bg-[#0B2B20] text-[#F7F5EE] uppercase border-b border-[#C5A46D]">
                                  <tr>
                                    <th className="text-left px-3 py-2">Date</th>
                                    <th className="text-left px-3 py-2">Work Type</th>
                                    <th className="text-right px-3 py-2">
                                      {selectedWorker.wageCalculationType === 'PUDI_COUNT'
                                        ? 'Qty (Pudi)'
                                        : 'Days'}
                                    </th>
                                    <th className="text-right px-3 py-2">Rate</th>
                                    <th className="text-right px-3 py-2">Earned</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#EAECE6] bg-[#FAF9F5]/60">
                                  {week.workLogs.map((log) => (
                                    <tr key={log.id}>
                                      <td className="px-3 py-2 whitespace-nowrap font-medium text-[#0B2B20]">
                                        {log.dayName} {formatDate(log.date)}
                                      </td>
                                      <td className="px-3 py-2 text-[#176B45] font-medium">
                                        {log.workType}
                                      </td>
                                      <td className="px-3 py-2 text-right tabular-nums">
                                        {formatNumber(log.unitsCount)}
                                      </td>
                                      <td className="px-3 py-2 text-right tabular-nums">
                                        {formatCurrency(log.rateApplied)}
                                      </td>
                                      <td className="px-3 py-2 text-right font-bold text-[#0B2B20] tabular-nums">
                                        {formatCurrency(log.totalEarnings)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2B. EXISTING UNPAID / PARTIAL SALARY STATEMENTS (SEPARATE BALANCE PAYMENT) */}
            {selectedWorker.unpaidSlips.length > 0 && (
              <div className="border border-amber-300 rounded-2xl overflow-hidden bg-amber-50/50 shadow-sm">
                <div className="px-4 py-3 bg-amber-100/70 border-b border-amber-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                    Unpaid / Partial Salary Statements ({selectedWorker.unpaidSlips.length})
                  </h3>
                  <span className="text-xs font-bold text-amber-900 tabular-nums">
                    Due: {formatCurrency(selectedWorker.unpaidSlipsBalance)}
                  </span>
                </div>
                <div className="divide-y divide-amber-200/70">
                  {selectedWorker.unpaidSlips.map((slip) => (
                    <div
                      key={slip.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#176B45]">
                          {slip.salaryNumber}
                        </span>{' '}
                        <span className="text-[#6A7870]">({slip.periodLabel})</span>
                        <p className="text-[11px] text-[#5C4924] mt-0.5">
                          Net {formatCurrency(slip.netSalary)} • Paid{' '}
                          {formatCurrency(slip.amountPaid)} • Remaining{' '}
                          <strong className="text-red-700">
                            {formatCurrency(slip.remainingSalary)}
                          </strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="gold"
                          onClick={() => {
                            setPayDueModal(slip);
                            setPayDueAmount(String(slip.remainingSalary));
                            setPayDueMethod(slip.paymentMethod || 'CASH');
                          }}
                        >
                          {t('salaries.payBalance')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openReceiptById(slip)}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          {t('salaries.viewReceipt')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. SALARY SETTLEMENT ENTRY */}
            <div
              id="consolidated-salary-entry-box"
              className="border-2 border-[#176B45]/25 rounded-2xl p-4 sm:p-5 bg-gradient-to-b from-white to-[#FAF9F5]/80 shadow-[0_12px_28px_-12px_rgba(11,43,32,0.14)] space-y-4"
            >
              {selectedWorker.unsettledWeeks.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[#E4E7DF]">
                  <button
                    type="button"
                    onClick={() => handleSwitchSettleMode('ALL_WEEKS')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      settleMode === 'ALL_WEEKS'
                        ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] text-[#F6E6C6] border-[#C5A46D]/45 shadow-sm'
                        : 'bg-white text-[#5C6B62] border-[#DFDCD0] hover:text-[#0B2B20]'
                    }`}
                  >
                    {t('salaries.settleAllWeeks')} ({formatCurrency(selectedWorker.unsettledWorkEarnings)})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleSwitchSettleMode(
                        'SINGLE_WEEK',
                        selectedWeekStart || selectedWorker.unsettledWeeks[0]?.weekStartDate
                      )
                    }
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      settleMode === 'SINGLE_WEEK'
                        ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] text-[#F6E6C6] border-[#C5A46D]/45 shadow-sm'
                        : 'bg-white text-[#5C6B62] border-[#DFDCD0] hover:text-[#0B2B20]'
                    }`}
                  >
                    {t('salaries.settleSingleWeek')}
                  </button>
                </div>
              )}

              <AnimatePresence mode="wait">
                {entryStep === 'edit' ? (
                  <motion.form
                    key="salary-entry-edit"
                    initial={prefersReduced ? false : { opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -10 }}
                    transition={{ duration: 0.22 }}
                    onSubmit={handleProceedToPreview}
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0B2B20] flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#C5A46D]" />
                        {isMultiWeekMode
                          ? `Settle All ${selectedWorker.unsettledWeeks.length} Unsettled Weeks — ${selectedWorker.workerName}`
                          : `Settle Week — ${
                              activeSingleWeek?.periodLabel || currentWeekPeriod?.periodLabel || ''
                            }`}
                      </h3>
                      <span className="text-xs text-[#6A7870]">
                        {isMultiWeekMode
                          ? 'Generates separate original weekly statements & locks all logs'
                          : 'Pre-filled from daily work logs; edit freely before paying'}
                      </span>
                    </div>

                    {!isMultiWeekMode && selectedWorker.unsettledWeeks.length > 1 && (
                      <div className="max-w-sm">
                        <Select
                          label="Select Unsettled Week"
                          value={selectedWeekStart}
                          onChange={(e) => handleSwitchSettleMode('SINGLE_WEEK', e.target.value)}
                          options={selectedWorker.unsettledWeeks.map((w, i) => ({
                            value: w.weekStartDate,
                            label: `Week ${i + 1}: ${w.periodLabel} (${formatCurrency(w.earnedAmount)})`,
                          }))}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {isMultiWeekMode ? (
                        <Input
                          label="Total Unsettled Salary Amount (₹)"
                          leftIcon={IndianRupee}
                          type="text"
                          disabled
                          value={String(validEnteredSalary)}
                        />
                      ) : (
                        <Input
                          label="Weekly Salary Amount (₹)"
                          leftIcon={IndianRupee}
                          type="number"
                          min="1"
                          step="0.01"
                          required
                          value={entryForm.salaryAmount}
                          onChange={(e) => handleSalaryAmountChange(e.target.value)}
                          placeholder="Enter weekly salary amount"
                        />
                      )}

                      <div>
                        <Input
                          label={`Advance Deduction (₹) — Max ${formatCurrency(maxDeductible)}`}
                          leftIcon={HandCoins}
                          type="number"
                          min="0"
                          max={maxDeductible}
                          step="1"
                          disabled={outstandingAdv === 0 || validEnteredSalary === 0}
                          value={entryForm.advanceDeduction}
                          onChange={(e) => handleDeductionChange(e.target.value)}
                        />
                        {outstandingAdv > 0 && validEnteredSalary > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {QUICK_DEDUCTION_PRESETS.filter((p) => p <= maxDeductible).map((amt) => (
                              <button
                                key={amt}
                                type="button"
                                onClick={() => handleDeductionChange(String(amt))}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all duration-150 hover:-translate-y-0.5 ${
                                  Number(entryForm.advanceDeduction) === amt
                                    ? 'bg-gradient-to-r from-[#176B45] to-[#0B2B20] text-white border-[#C5A46D]/45 shadow-sm'
                                    : 'bg-[#F7F5EE] text-[#0B2B20] border-[#DFDCD0] hover:border-[#176B45]/40'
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

                    {/* 4 Live Calculation Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#DFDCD0]">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-[#6A7870]">
                          Salary Amount
                        </p>
                        <p className="text-base font-bold text-[#0B2B20] mt-1 tabular-nums">
                          {formatCurrency(validEnteredSalary)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#FFF9EB] border border-[#C5A46D]/50">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8E6C32]">
                          Advance Deduction
                        </p>
                        <p className="text-base font-bold text-[#8E6C32] mt-1 tabular-nums">
                          -{formatCurrency(safeDeduction)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white border border-[#C5A46D]/45 shadow-md">
                        <p className="text-[10px] uppercase tracking-wider font-bold text-[#F6E6C6] flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-[#C5A46D]" />
                          Net Salary Payable
                        </p>
                        <p className="text-lg font-extrabold text-white mt-0.5 tabular-nums">
                          {formatCurrency(netSalaryPayable)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-red-50/90 border border-red-200/80">
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-red-700">
                          Remaining Advance
                        </p>
                        <p className="text-base font-bold text-red-700 mt-1 tabular-nums">
                          {formatCurrency(remainingAdvanceBalance)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <Input
                          label="Salary Paid Amount (₹)"
                          leftIcon={Wallet}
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
                        leftIcon={FileText}
                        value={entryForm.notes}
                        onChange={(e) => setEntryForm({ ...entryForm, notes: e.target.value })}
                        placeholder="Optional note..."
                      />
                    </div>

                    <div className="flex justify-end gap-2.5 pt-3 border-t border-[#C5A46D]/25">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setDetailModalOpen(false)}
                        className="bg-[#F7F5EE] border border-[#C5A46D]/45"
                      >
                        Close
                      </Button>
                      <Button
                        type="submit"
                        disabled={!!salaryAmountError || !!deductionError || !!paidAmountError}
                        className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/45 shadow-md hover:-translate-y-0.5 px-5"
                      >
                        {t('salaries.paySalary')}
                      </Button>
                    </div>
                  </motion.form>
                ) : (
                  <motion.div
                    key="salary-entry-preview"
                    initial={prefersReduced ? false : { opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 10 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-4"
                  >
                    <h3 className="text-sm font-bold text-[#0B2B20]">
                      Final Payment Preview — {selectedWorker.workerName}
                      {isMultiWeekMode
                        ? ` (${multiWeekPlan.length} Separate Weekly Statements)`
                        : ` (${activeSingleWeek?.periodLabel || currentWeekPeriod?.periodLabel || ''})`}
                    </h3>

                    {isMultiWeekMode && (
                      <div className="border border-[#DFDCD0] rounded-xl overflow-x-auto bg-white">
                        <table className="w-full text-xs">
                          <thead className="bg-[#0B2B20] text-[#F7F5EE] uppercase">
                            <tr>
                              <th className="text-left px-3 py-2">Original Week</th>
                              <th className="text-right px-3 py-2">Gross</th>
                              <th className="text-right px-3 py-2">Adv. Ded.</th>
                              <th className="text-right px-3 py-2">Net</th>
                              <th className="text-right px-3 py-2">Paid Now</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EAECE6]">
                            {multiWeekPlan.map((p) => (
                              <tr key={p.weekStartDate}>
                                <td className="px-3 py-2 font-medium text-[#0B2B20]">
                                  {p.periodLabel}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {formatCurrency(p.grossSalary)}
                                </td>
                                <td className="px-3 py-2 text-right text-[#8E6C32] tabular-nums">
                                  -{formatCurrency(p.advanceRecovery)}
                                </td>
                                <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                  {formatCurrency(p.netSalary)}
                                </td>
                                <td className="px-3 py-2 text-right font-bold text-[#176B45] tabular-nums">
                                  {formatCurrency(p.amountPaid)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DFDCD0] space-y-2.5 text-sm shadow-inner">
                      <div className="flex justify-between">
                        <span className="text-[#6A7870]">Total Salary Amount</span>
                        <strong className="tabular-nums text-[#0B2B20]">
                          {formatCurrency(validEnteredSalary)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6A7870]">Total Outstanding Advance</span>
                        <strong className="tabular-nums">{formatCurrency(outstandingAdv)}</strong>
                      </div>
                      <div className="flex justify-between text-[#8E6C32]">
                        <span>Advance Deduction</span>
                        <strong className="tabular-nums">-{formatCurrency(safeDeduction)}</strong>
                      </div>
                      <div className="flex justify-between p-3 rounded-xl bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white font-bold shadow-sm">
                        <span>Net Salary Payable</span>
                        <span className="tabular-nums text-[#F6E6C6]">
                          {formatCurrency(netSalaryPayable)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#176B45] font-semibold">
                        <span>Salary Paid ({formatPaymentMethod(entryForm.paymentMethod)})</span>
                        <strong className="tabular-nums">{formatCurrency(effectiveSalaryPaid)}</strong>
                      </div>
                      <div className="flex justify-between text-red-700 font-semibold">
                        <span>Remaining Advance Balance</span>
                        <strong className="tabular-nums">
                          {formatCurrency(remainingAdvanceBalance)}
                        </strong>
                      </div>
                    </div>

                    <div className="flex justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={entrySubmitting}
                        onClick={() => setEntryStep('edit')}
                        className="bg-[#F7F5EE] border border-[#C5A46D]/45"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Back &amp; Edit
                      </Button>
                      <Button
                        type="button"
                        loading={entrySubmitting}
                        onClick={handleConfirmAndPaySalary}
                        className="bg-gradient-to-r from-[#176B45] via-[#135A39] to-[#0B2B20] border border-[#C5A46D]/45 shadow-[0_10px_24px_-6px_rgba(23,107,69,0.5)] hover:-translate-y-0.5 px-6"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#F6E6C6]" />
                        {t('salaries.confirmAndPay')}
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 4. PREVIOUS SALARY & ADVANCE HISTORY TABLE */}
            <div className="border border-[#DFDCD0] rounded-2xl overflow-hidden bg-white shadow-sm">
              <div className="px-4 py-3 bg-[#FAF9F5] border-b border-[#E4E7DF] flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B2B20]">
                  Previous Salary &amp; Advance History ({selectedWorker.historyRows.length})
                </h3>
                <span className="text-xs text-[#6A7870]">Actual saved records</span>
              </div>

              {selectedWorker.historyRows.length === 0 ? (
                <p className="p-5 text-xs text-[#6A7870] text-center">
                  No previous salary or advance history for {selectedWorker.workerName}.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-xs">
                    <thead className="bg-[#0B2B20] text-[#F7F5EE] uppercase border-b-2 border-[#C5A46D]">
                      <tr>
                        <th className="text-left px-3.5 py-2.5">Date / Week</th>
                        <th className="text-right px-3.5 py-2.5">Salary Earned</th>
                        <th className="text-right px-3.5 py-2.5">Salary Paid</th>
                        <th className="text-right px-3.5 py-2.5">Advance Given</th>
                        <th className="text-right px-3.5 py-2.5">Advance Deducted</th>
                        <th className="text-right px-3.5 py-2.5">Remaining Advance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE6] bg-white">
                      {selectedWorker.historyRows.map((h: any) => (
                        <tr
                          key={h.id}
                          className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/50 transition-colors"
                        >
                          <td className="px-3.5 py-2.5">
                            <span className="font-medium text-[#0B2B20] block">
                              {h.dateOrWeek}
                            </span>
                            <span className="font-mono text-[10px] text-[#176B45]">
                              {h.referenceNumber}
                              {h.hasOverlapFlag && (
                                <span className="ml-1.5 font-sans text-amber-800 font-bold">
                                  (Overlap Flagged)
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-medium tabular-nums">
                            {h.salaryEarned !== null ? formatCurrency(h.salaryEarned) : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-[#176B45] tabular-nums">
                            {h.salaryPaid !== null ? formatCurrency(h.salaryPaid) : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-[#8E6C32] tabular-nums">
                            {h.advanceGiven > 0 ? formatCurrency(h.advanceGiven) : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-[#8E6C32] tabular-nums">
                            {h.advanceDeducted !== null && h.advanceDeducted > 0
                              ? `-${formatCurrency(h.advanceDeducted)}`
                              : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-bold text-red-700 tabular-nums">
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

      {/* MULTI-WEEK SETTLEMENT RECEIPT SUMMARY MODAL */}
      <Modal
        isOpen={!!multiReceiptSlips}
        onClose={() => setMultiReceiptSlips(null)}
        title="Consolidated Salary Settlement Complete"
        subtitle={
          multiReceiptSlips?.length
            ? `${multiReceiptSlips[0].workerName} — ${multiReceiptSlips.length} separate weekly statements generated`
            : ''
        }
        size="md"
        headerIcon={<CheckCircle2 className="w-5 h-5" />}
      >
        {multiReceiptSlips && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
              Each original Monday–Sunday week has its own locked salary statement and receipt below.
            </div>
            <div className="border border-[#DFDCD0] rounded-xl overflow-hidden divide-y divide-[#EAECE6]">
              {multiReceiptSlips.map((slip) => (
                <div
                  key={slip.id}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                >
                  <div>
                    <p className="font-mono font-bold text-[#176B45]">{slip.salaryNumber}</p>
                    <p className="text-[#6A7870]">
                      {formatDate(slip.weekStartDate)} – {formatDate(slip.weekEndDate)}
                    </p>
                    <p className="mt-0.5 text-[#0B2B20]">
                      Gross {formatCurrency(slip.grossSalary)} • Deducted{' '}
                      {formatCurrency(slip.advanceDeduction)} • Paid{' '}
                      <strong className="text-[#176B45]">{formatCurrency(slip.amountPaid)}</strong>
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openReceiptById(slip)}>
                    <Printer className="w-3.5 h-3.5" />
                    {t('salaries.viewReceipt')}
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2 border-t border-[#E4E7DF]">
              <Button onClick={() => setMultiReceiptSlips(null)}>Done</Button>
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
        headerIcon={<Wallet className="w-5 h-5" />}
      >
        {payDueModal && (
          <form onSubmit={handlePayRemainingBalance} className="space-y-4">
            <div className="p-4 rounded-xl bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white border border-[#C5A46D]/45 flex justify-between text-sm shadow-sm">
              <span className="text-[#E8EFE9]/85">Remaining Salary Due:</span>
              <strong className="text-[#F6E6C6] tabular-nums">
                {formatCurrency(payDueModal.remainingSalary)}
              </strong>
            </div>
            <Input
              label="Amount Being Paid (₹)"
              leftIcon={IndianRupee}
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
            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#C5A46D]/25">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPayDueModal(null)}
                className="bg-[#F7F5EE] border border-[#C5A46D]/45"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={payDueSubmitting}
                className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/45 shadow-md"
              >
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
        headerIcon={<Printer className="w-5 h-5" />}
      >
        {salaryReceipt && (
          <div className="space-y-4 print-container">
            <div className="text-center border-b border-[#DFDCD0] pb-3">
              <h2 className="text-lg font-bold text-[#0B2B20]">J&amp;V AGRO INDUSTRIES</h2>
              <p className="text-[11px] text-[#C5A46D] font-semibold uppercase tracking-widest">
                Rooted in Tradition. Built on Trust.
              </p>
              <p className="text-xs text-[#6A7870] mt-1">Weekly Salary Payment Receipt</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F7F5EE] p-4 rounded-xl border border-[#DFDCD0]">
              <div>
                <span className="text-[#6A7870] block">Receipt #</span>
                <strong className="font-mono text-[#176B45]">{salaryReceipt.salaryNumber}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#6A7870] block">Payment Date</span>
                <strong>{formatDate(salaryReceipt.paymentDate || salaryReceipt.createdAt)}</strong>
              </div>
              <div>
                <span className="text-[#6A7870] block">Worker Name</span>
                <strong>{salaryReceipt.workerName}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#6A7870] block">Salary Week</span>
                <strong>
                  {formatDate(salaryReceipt.weekStartDate)} – {formatDate(salaryReceipt.weekEndDate)}
                </strong>
              </div>
              <div>
                <span className="text-[#6A7870] block">Payment Method</span>
                <strong>{formatPaymentMethod(salaryReceipt.paymentMethod)}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#6A7870] block">Status</span>
                <strong className="text-[#176B45]">{salaryReceipt.paymentStatus}</strong>
              </div>
            </div>

            <div className="border border-[#DFDCD0] rounded-xl overflow-hidden text-sm bg-white">
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6]">
                <span>Weekly Salary Amount</span>
                <strong className="tabular-nums">{formatCurrency(salaryReceipt.grossSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6]">
                <span>Total Advance</span>
                <strong className="tabular-nums">
                  {formatCurrency(
                    salaryReceipt.totalAdvance ??
                      (Number(salaryReceipt.previousOutstandingAdvance) || 0) +
                        (Number(salaryReceipt.newAdvance) || 0)
                  )}
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6] text-[#8E6C32]">
                <span>Advance Deduction</span>
                <strong className="tabular-nums">-{formatCurrency(salaryReceipt.advanceDeduction)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6] font-semibold">
                <span>Net Salary Payable</span>
                <strong className="tabular-nums">{formatCurrency(salaryReceipt.netSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#E8EFE9] font-bold text-[#0B2B20] border-b border-[#EAECE6]">
                <span>Salary Paid</span>
                <span className="text-base tabular-nums">{formatCurrency(salaryReceipt.amountPaid)}</span>
              </div>
              {Number(salaryReceipt.remainingSalary) > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#EAECE6] text-amber-700">
                  <span>Pending Salary Balance</span>
                  <strong className="tabular-nums">{formatCurrency(salaryReceipt.remainingSalary)}</strong>
                </div>
              )}
              <div className="flex justify-between px-4 py-2.5 text-red-700">
                <span>Remaining Advance Balance</span>
                <strong className="tabular-nums">{formatCurrency(salaryReceipt.outstandingAdvance)}</strong>
              </div>
            </div>

            {salaryReceipt.notes && (
              <p className="text-xs text-[#6A7870]">
                <strong>Notes:</strong> {salaryReceipt.notes}
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#C5A46D]/25 no-print">
              <Button
                variant="secondary"
                onClick={() => setSalaryReceipt(null)}
                className="bg-[#F7F5EE] border border-[#C5A46D]/45"
              >
                Done
              </Button>
              <Button
                onClick={() => window.print()}
                className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/45 shadow-md"
              >
                <Printer className="w-4 h-4 text-[#F6E6C6]" />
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
        headerIcon={<HandCoins className="w-5 h-5" />}
      >
        {advanceReceipt && (
          <div className="space-y-4 print-container">
            <div className="text-center border-b border-[#DFDCD0] pb-3">
              <h2 className="text-lg font-bold text-[#0B2B20]">J&amp;V AGRO INDUSTRIES</h2>
              <p className="text-xs text-[#6A7870] mt-0.5">Worker Advance Receipt</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6A7870]">Receipt #:</span>
                <strong className="font-mono text-[#176B45]">{advanceReceipt.advanceNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6A7870]">Worker:</span>
                <strong>{advanceReceipt.workerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6A7870]">Date:</span>
                <strong>{formatDate(advanceReceipt.date)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6A7870]">Payment Method:</span>
                <strong>{formatPaymentMethod(advanceReceipt.paymentMethod)}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#EAECE6]">
                <span className="font-semibold">Amount Given:</span>
                <strong className="text-[#8E6C32] text-base tabular-nums">
                  {formatCurrency(advanceReceipt.amount)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6A7870]">Unrecovered Amount:</span>
                <strong className="text-red-700 tabular-nums">
                  {formatCurrency(advanceReceipt.remainingAmount ?? advanceReceipt.amount)}
                </strong>
              </div>
              {(advanceReceipt.notes || advanceReceipt.reason) && (
                <p className="text-xs text-[#6A7870] pt-1">
                  <strong>Notes:</strong> {advanceReceipt.notes || advanceReceipt.reason}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#C5A46D]/25 no-print">
              <Button
                variant="secondary"
                onClick={() => setAdvanceReceipt(null)}
                className="bg-[#F7F5EE] border border-[#C5A46D]/45"
              >
                Close
              </Button>
              <Button
                onClick={() => window.print()}
                className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] border border-[#C5A46D]/45 shadow-md"
              >
                <Printer className="w-4 h-4 text-[#F6E6C6]" />
                Print
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
