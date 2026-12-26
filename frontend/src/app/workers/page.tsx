'use client';

import React, { useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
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
  PaymentStatusBadge,
  TablePagination,
} from '@/components/ui';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  HardHat,
  ClipboardList,
  HandCoins,
  Users,
  Settings2,
  Power,
  ChevronRight,
  Calendar,
  Phone,
  Wallet,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

const generateTemporaryPassword = () => {
  const num = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).slice(2, 4);
  return `jv${num}${suffix}`;
};

const suggestWorkerUsername = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 18);

type RateCalculationType = 'PER_MANI' | 'PER_DAY' | 'PER_COUNT' | 'CUSTOM';
type DatePreset = 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'CUSTOM';

interface WorkTypeItem {
  id: string;
  name: string;
  description?: string | null;
  defaultRate?: number | null;
  rateCalculationType: RateCalculationType;
  isDefault: boolean;
  isActive: boolean;
  usageCount?: number;
}

const RATE_CALCULATION_LABELS: Record<RateCalculationType, string> = {
  PER_MANI: 'Per Mani',
  PER_DAY: 'Per Day',
  PER_COUNT: 'Per Count',
  CUSTOM: 'Custom',
};

const WORKERS_PAGE_SIZE = 10;

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'ALL', label: 'All Time' },
  { value: 'TODAY', label: 'Today' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_MONTH', label: 'Last Month' },
  { value: 'CUSTOM', label: 'Custom Range' },
];

export default function WorkersPage() {
  const { isAdmin } = useAuth();
  const { t, tCategory, tStatus, tWageType } = useLanguage();
  const [workers, setWorkers] = useState<any[]>([]);
  const [salarySummary, setSalarySummary] = useState<any>(null);
  const [workTypes, setWorkTypes] = useState<WorkTypeItem[]>([]);
  const [openBatches, setOpenBatches] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [workerPage, setWorkerPage] = useState(1);
  const [workerPageDir, setWorkerPageDir] = useState<'next' | 'prev'>('next');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Top Salary Summary Date Filter
  const [summaryPreset, setSummaryPreset] = useState<DatePreset>('ALL');
  const [summaryStart, setSummaryStart] = useState('');
  const [summaryEnd, setSummaryEnd] = useState(toInputDate());

  // Add/Edit Worker Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [showTempPassword, setShowTempPassword] = useState(true);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    workerType: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    wageCalculationType: 'PUDI_COUNT' as 'PUDI_COUNT' | 'DAILY_WAGE' | 'CUSTOM',
    defaultRate: '5',
    initialAdvance: '0',
    joiningDate: toInputDate(),
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    notes: '',
    enableLogin: true,
    username: '',
    temporaryPassword: '',
  });

  // Admin credential reset / create modal for existing workers
  const [credModalWorker, setCredModalWorker] = useState<any>(null);
  const [credUsername, setCredUsername] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [credSubmitting, setCredSubmitting] = useState(false);
  const [credError, setCredError] = useState('');

  // Work Log Modal
  const [logModal, setLogModal] = useState<any>(null);
  const [logSubmitting, setLogSubmitting] = useState(false);
  const [logError, setLogError] = useState('');
  const [logForm, setLogForm] = useState({
    date: toInputDate(),
    workTypeId: '',
    workType: '',
    unitsCount: '',
    rateApplied: '',
    batchId: '',
    notes: '',
  });

  // Add / Edit Work Type Modal
  const [workTypeModalOpen, setWorkTypeModalOpen] = useState(false);
  const [editingWorkType, setEditingWorkType] = useState<WorkTypeItem | null>(null);
  const [workTypeSubmitting, setWorkTypeSubmitting] = useState(false);
  const [workTypeError, setWorkTypeError] = useState('');
  const [workTypeForm, setWorkTypeForm] = useState({
    name: '',
    description: '',
    defaultRate: '',
    rateCalculationType: 'PER_MANI' as RateCalculationType,
  });

  // Manage Work Types Modal (Admin)
  const [manageTypesOpen, setManageTypesOpen] = useState(false);

  // Worker Details Popup / Modal
  const [viewing, setViewing] = useState<any>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const viewFetchSeqRef = useRef(0);
  const [detailTab, setDetailTab] = useState<'workLogs' | 'additionalInfo'>('workLogs');
  const [detailPreset, setDetailPreset] = useState<DatePreset>('ALL');
  const [detailStart, setDetailStart] = useState('');
  const [detailEnd, setDetailEnd] = useState(toInputDate());

  const fetchWorkTypes = async () => {
    try {
      const res = await api.get('/work-types');
      const list: WorkTypeItem[] = res.data.data || [];
      setWorkTypes(list);
      return list;
    } catch (err) {
      setError(getErrorMessage(err));
      return [];
    }
  };

  const fetchSalarySummary = async (
    preset = summaryPreset,
    sDate = summaryStart,
    eDate = summaryEnd
  ) => {
    try {
      const params: any = { datePreset: preset };
      if (preset === 'CUSTOM' && sDate && eDate) {
        params.startDate = sDate;
        params.endDate = eDate;
      }
      const res = await api.get('/workers/salary-summary', { params });
      setSalarySummary(res.data.data || null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const fetchData = async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
    }
    try {
      const params: any = {};
      if (search.trim()) params.search = search.trim();
      if (typeFilter) params.workerType = typeFilter;

      const summaryParams: any = { datePreset: summaryPreset };
      if (summaryPreset === 'CUSTOM' && summaryStart && summaryEnd) {
        summaryParams.startDate = summaryStart;
        summaryParams.endDate = summaryEnd;
      }

      const [wRes, sumRes, sRes, wtRes, batRes] = await Promise.all([
        api.get('/workers', { params }),
        api.get('/workers/salary-summary', { params: summaryParams }),
        api.get('/settings'),
        api.get('/work-types'),
        api.get('/inventory', { params: { openOnly: true } }).catch(() => ({ data: { data: [] } })),
      ]);
      setWorkers(wRes.data.data || []);
      setSalarySummary(sumRes.data.data || null);
      setSettings(sRes.data.data || null);
      setWorkTypes(wtRes.data.data || []);
      setOpenBatches(batRes.data?.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setWorkerPage(1);
    fetchData();
  }, [typeFilter]);

  useEffect(() => {
    if (summaryPreset !== 'CUSTOM') {
      fetchSalarySummary(summaryPreset, summaryStart, summaryEnd);
    }
  }, [summaryPreset]);

  const fetchWorkerDetail = async (
    workerId: string,
    preset: DatePreset = detailPreset,
    sDate: string = detailStart,
    eDate: string = detailEnd
  ) => {
    const reqId = ++viewFetchSeqRef.current;
    setViewLoading(true);
    try {
      const params: any = { datePreset: preset };
      if (preset === 'CUSTOM' && sDate && eDate) {
        params.startDate = sDate;
        params.endDate = eDate;
      }
      const res = await api.get(`/workers/${workerId}`, { params });
      if (reqId === viewFetchSeqRef.current) {
        setViewing(res.data.data);
      }
    } catch (err) {
      if (reqId === viewFetchSeqRef.current) {
        setError(getErrorMessage(err));
      }
    } finally {
      if (reqId === viewFetchSeqRef.current) {
        setViewLoading(false);
      }
    }
  };

  const openWorkerModal = (workerId: string, initialTab: 'workLogs' | 'additionalInfo' = 'workLogs') => {
    setDetailTab(initialTab);
    setDetailPreset('ALL');
    setDetailStart('');
    setDetailEnd(toInputDate());
    setViewing({ id: workerId });
    fetchWorkerDetail(workerId, 'ALL', '', toInputDate());
  };

  const activeWorkTypes = workTypes.filter((wt) => wt.isActive !== false);

  const openAdd = () => {
    setError('');
    setEditing(null);
    setUsernameEdited(false);
    setShowTempPassword(true);
    const defaultMale = settings?.defaultMalePudiRate ?? 5;
    setForm({
      name: '',
      phone: '',
      workerType: 'MALE',
      wageCalculationType: 'PUDI_COUNT',
      defaultRate: String(defaultMale),
      initialAdvance: '0',
      joiningDate: toInputDate(),
      status: 'ACTIVE',
      notes: '',
      enableLogin: isAdmin,
      username: '',
      temporaryPassword: generateTemporaryPassword(),
    });
    setFormOpen(true);
  };

  const openEdit = (w: any) => {
    setError('');
    setEditing(w);
    setUsernameEdited(true);
    setForm({
      name: w.name,
      phone: w.phone,
      workerType: w.workerType,
      wageCalculationType: w.wageCalculationType,
      defaultRate: String(w.defaultRate),
      initialAdvance: '0',
      joiningDate: w.joiningDate ? toInputDate(w.joiningDate) : toInputDate(),
      status: w.status || 'ACTIVE',
      notes: w.notes || '',
      enableLogin: Boolean(w.loginAccount),
      username: w.loginAccount?.username || suggestWorkerUsername(w.name),
      temporaryPassword: '',
    });
    setFormOpen(true);
  };

  const handleWorkerTypeChange = (type: 'MALE' | 'FEMALE' | 'OTHER') => {
    const maleRate = settings?.defaultMalePudiRate ?? 5;
    const femaleRate = settings?.defaultFemaleDailyWage ?? 380;
    if (type === 'MALE') {
      setForm((p) => ({
        ...p,
        workerType: type,
        wageCalculationType: 'PUDI_COUNT',
        defaultRate: String(maleRate),
      }));
    } else if (type === 'FEMALE') {
      setForm((p) => ({
        ...p,
        workerType: type,
        wageCalculationType: 'DAILY_WAGE',
        defaultRate: String(femaleRate),
      }));
    } else {
      setForm((p) => ({ ...p, workerType: type, wageCalculationType: 'CUSTOM' }));
    }
  };

  const handleSaveWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editing) {
        await api.put(`/workers/${editing.id}`, {
          name: form.name,
          phone: form.phone,
          workerType: form.workerType,
          wageCalculationType: form.wageCalculationType,
          defaultRate: Number(form.defaultRate),
          status: form.status,
          notes: form.notes,
        });
        setSuccess('Worker profile updated.');
        if (viewing && viewing.id === editing.id) {
          await fetchWorkerDetail(editing.id);
        }
      } else {
        const res = await api.post('/workers', {
          name: form.name,
          phone: form.phone,
          workerType: form.workerType,
          wageCalculationType: form.wageCalculationType,
          defaultRate: Number(form.defaultRate),
          initialAdvance: Number(form.initialAdvance || 0),
          joiningDate: form.joiningDate || undefined,
          status: form.status,
          notes: form.notes,
          enableLogin: isAdmin ? form.enableLogin : false,
          username: isAdmin && form.enableLogin ? form.username.trim() : undefined,
          temporaryPassword:
            isAdmin && form.enableLogin ? form.temporaryPassword.trim() : undefined,
        });
        const created = res.data?.data;
        if (created?.loginAccount?.username) {
          setSuccess(
            `Worker "${created.name}" enrolled with login username "@${created.loginAccount.username}". Temporary password set (must be changed on first login).`
          );
        } else {
          setSuccess('Worker enrolled successfully.');
        }
      }
      setFormOpen(false);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openCredentialModal = (w: any) => {
    setCredError('');
    setCredModalWorker(w);
    setCredUsername(w.loginAccount?.username || suggestWorkerUsername(w.name));
    setCredPassword(generateTemporaryPassword());
  };

  const handleSaveWorkerCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credModalWorker) return;
    setCredSubmitting(true);
    setCredError('');
    try {
      if (credModalWorker.loginAccount) {
        await api.post(`/workers/${credModalWorker.id}/reset-password`, {
          temporaryPassword: credPassword,
        });
        setSuccess(
          `Temporary password reset for @${credModalWorker.loginAccount.username}. Worker must change it on next login.`
        );
      } else {
        const res = await api.post(`/workers/${credModalWorker.id}/account`, {
          username: credUsername,
          temporaryPassword: credPassword,
        });
        const acc = res.data?.data;
        setSuccess(
          `Login account @${acc?.username || credUsername} created for ${credModalWorker.name}.`
        );
      }
      setCredModalWorker(null);
      await fetchData();
      if (viewing && viewing.id === credModalWorker.id) {
        await fetchWorkerDetail(credModalWorker.id);
      }
    } catch (err) {
      setCredError(getErrorMessage(err));
    } finally {
      setCredSubmitting(false);
    }
  };

  const handleToggleAccountStatus = async (w: any) => {
    const nextStatus = (w.loginAccount?.status || w.status) === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/workers/${w.id}/account-status`, { status: nextStatus });
      setSuccess(`Worker account "${w.name}" set to ${nextStatus}.`);
      await fetchData();
      if (viewing && viewing.id === w.id) {
        await fetchWorkerDetail(w.id);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openWorkLog = async (w: any) => {
    setError('');
    setLogError('');
    const latestTypes = workTypes.length > 0 ? workTypes : await fetchWorkTypes();
    const active = latestTypes.filter((wt) => wt.isActive !== false);
    const preferredName = w.workerType === 'MALE' ? 'Pudi Kattudhal' : 'Urikkaradhu';
    const initialWt =
      active.find((wt) => wt.name.toLowerCase() === preferredName.toLowerCase()) || active[0];

    const initialRate =
      initialWt && initialWt.defaultRate !== null && initialWt.defaultRate !== undefined
        ? String(initialWt.defaultRate)
        : String(w.defaultRate);

    setLogModal(w);
    setLogForm({
      date: toInputDate(),
      workTypeId: initialWt?.id || '',
      workType: initialWt?.name || '',
      unitsCount:
        initialWt?.rateCalculationType === 'PER_DAY' ||
        (w.wageCalculationType === 'DAILY_WAGE' && (!initialWt || initialWt.isDefault))
          ? '1'
          : '',
      rateApplied: initialRate,
      batchId: '',
      notes: '',
    });
  };

  const handleSelectLogWorkType = (selectedId: string) => {
    const found = activeWorkTypes.find((wt) => wt.id === selectedId);
    if (!found || !logModal) return;

    const nextRate =
      found.defaultRate !== null && found.defaultRate !== undefined
        ? String(found.defaultRate)
        : String(logModal.defaultRate);

    setLogForm((prev) => ({
      ...prev,
      workTypeId: found.id,
      workType: found.name,
      rateApplied: nextRate,
    }));
  };

  const handleSaveWorkLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logModal || logSubmitting) return;
    setLogSubmitting(true);
    setLogError('');
    setError('');
    const targetWorkerId = logModal.id;
    const targetWorkerName = logModal.name;
    try {
      await api.post(`/workers/${targetWorkerId}/work-log`, {
        date: logForm.date,
        workTypeId: logForm.workTypeId || undefined,
        workType: logForm.workType,
        unitsCount: Number(logForm.unitsCount),
        rateApplied: Number(logForm.rateApplied),
        batchId: logForm.batchId || undefined,
        notes: logForm.notes,
      });
      setLogModal(null);
      setSuccess(`Daily work record logged for ${targetWorkerName}.`);
      const refreshTasks: Promise<any>[] = [fetchData({ silent: true })];
      if (viewing && viewing.id === targetWorkerId) {
        refreshTasks.push(fetchWorkerDetail(targetWorkerId));
      }
      await Promise.all(refreshTasks);
    } catch (err) {
      setLogError(getErrorMessage(err));
    } finally {
      setLogSubmitting(false);
    }
  };

  // Work Type Create / Edit Handlers
  const openAddWorkType = () => {
    setEditingWorkType(null);
    setWorkTypeError('');
    setWorkTypeForm({
      name: '',
      description: '',
      defaultRate: '',
      rateCalculationType: 'PER_MANI',
    });
    setWorkTypeModalOpen(true);
  };

  const openEditWorkType = (wt: WorkTypeItem) => {
    setEditingWorkType(wt);
    setWorkTypeError('');
    setWorkTypeForm({
      name: wt.name,
      description: wt.description || '',
      defaultRate:
        wt.defaultRate !== null && wt.defaultRate !== undefined ? String(wt.defaultRate) : '',
      rateCalculationType: wt.rateCalculationType || 'CUSTOM',
    });
    setWorkTypeModalOpen(true);
  };

  const handleSaveWorkType = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorkTypeSubmitting(true);
    setWorkTypeError('');
    try {
      const payload = {
        name: workTypeForm.name.trim(),
        description: workTypeForm.description.trim() || null,
        defaultRate:
          workTypeForm.defaultRate.trim() !== '' ? Number(workTypeForm.defaultRate) : null,
        rateCalculationType: workTypeForm.rateCalculationType,
      };

      if (editingWorkType) {
        const res = await api.put(`/work-types/${editingWorkType.id}`, payload);
        const updated: WorkTypeItem = res.data.data;
        setWorkTypes((prev) => prev.map((wt) => (wt.id === updated.id ? updated : wt)));
        setSuccess(`Work Type "${updated.name}" updated.`);
      } else {
        const res = await api.post('/work-types', payload);
        const created: WorkTypeItem = res.data.data;
        setWorkTypes((prev) => [...prev, created]);
        if (logModal) {
          setLogForm((prev) => ({
            ...prev,
            workTypeId: created.id,
            workType: created.name,
            rateApplied:
              created.defaultRate !== null && created.defaultRate !== undefined
                ? String(created.defaultRate)
                : prev.rateApplied,
          }));
        }
        setSuccess(`Work Type "${created.name}" added and ready to use.`);
      }
      setWorkTypeModalOpen(false);
    } catch (err) {
      setWorkTypeError(getErrorMessage(err));
    } finally {
      setWorkTypeSubmitting(false);
    }
  };

  const handleToggleWorkTypeStatus = async (wt: WorkTypeItem) => {
    setError('');
    try {
      const res = await api.patch(`/work-types/${wt.id}/status`, {
        isActive: !wt.isActive,
      });
      const updated: WorkTypeItem = res.data.data;
      setWorkTypes((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      if (logForm.workTypeId === updated.id && !updated.isActive) {
        const firstActive = workTypes.find((x) => x.id !== updated.id && x.isActive);
        setLogForm((prev) => ({
          ...prev,
          workTypeId: firstActive?.id || '',
          workType: firstActive?.name || '',
        }));
      }
      setSuccess(
        `Work Type "${updated.name}" ${updated.isActive ? 'activated' : 'deactivated'}.`
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteWorkType = async (wt: WorkTypeItem) => {
    if (!confirm(`Delete custom Work Type "${wt.name}"?`)) return;
    setError('');
    try {
      await api.delete(`/work-types/${wt.id}`);
      setWorkTypes((prev) => prev.filter((item) => item.id !== wt.id));
      setSuccess(`Work Type "${wt.name}" deleted.`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteWorker = async (w: any) => {
    if (!confirm(`Remove worker "${w.name}"?`)) return;
    try {
      await api.delete(`/workers/${w.id}`);
      setSuccess(`Worker "${w.name}" removed.`);
      if (viewing && viewing.id === w.id) {
        setViewing(null);
      }
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const selectedLogWorkType = activeWorkTypes.find((wt) => wt.id === logForm.workTypeId);
  const getUnitsInputLabel = () => {
    if (selectedLogWorkType && !selectedLogWorkType.isDefault) {
      if (selectedLogWorkType.rateCalculationType === 'PER_MANI') return 'Total Mani';
      if (selectedLogWorkType.rateCalculationType === 'PER_DAY')
        return 'Working Days (e.g. 1 or 0.5)';
      if (selectedLogWorkType.rateCalculationType === 'PER_COUNT') return 'Total Count';
      return 'Units / Quantity';
    }
    return logModal?.wageCalculationType === 'PUDI_COUNT'
      ? 'Total Pudi Count'
      : 'Working Days (e.g. 1 or 0.5)';
  };

  const getWageStructureLabel = (wageType?: string) => {
    if (wageType === 'PUDI_COUNT') return 'Piece Rate (Per Pudi)';
    if (wageType === 'DAILY_WAGE') return 'Daily Wage';
    return 'Custom Rate';
  };

  const maleCount = salarySummary?.totalMaleWorkers ?? workers.filter((w) => w.workerType === 'MALE').length;
  const femaleCount =
    salarySummary?.totalFemaleWorkers ?? workers.filter((w) => w.workerType === 'FEMALE').length;
  const totalWorkforce = salarySummary?.totalWorkforce ?? workers.length;
  const totalOutstandingAdv =
    salarySummary?.totalOutstandingAdvance ??
    workers.reduce((s, w) => s + (Number(w.outstandingAdvance) || 0), 0);

  const maleSal = salarySummary?.maleSalary || { earned: 0, paid: 0, pending: 0, advanceAdjusted: 0, totalUnits: 0 };
  const femaleSal = salarySummary?.femaleSalary || { earned: 0, paid: 0, pending: 0, advanceAdjusted: 0, totalUnits: 0 };

  const totalWorkerPages = Math.max(1, Math.ceil(workers.length / WORKERS_PAGE_SIZE));
  const currentWorkerPage = Math.min(workerPage, totalWorkerPages);
  const paginatedWorkers = workers.slice(
    (currentWorkerPage - 1) * WORKERS_PAGE_SIZE,
    currentWorkerPage * WORKERS_PAGE_SIZE
  );

  const handleWorkerSearch = () => {
    setWorkerPage(1);
    fetchData();
  };

  return (
    <AppLayout pageTitle={t('workers.pageTitle')}>
      <PageHeader
        title={t('workers.title')}
        description={t('workers.description')}
        actions={
          <>
            {isAdmin && (
              <Button
                variant="outline"
                onClick={() => {
                  fetchWorkTypes();
                  setManageTypesOpen(true);
                }}
              >
                <Settings2 className="w-4 h-4" />
                {t('workers.manageWorkTypes')}
              </Button>
            )}
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" />
              {t('workers.addWorker')}
            </Button>
          </>
        }
      />

      {error && !formOpen && !logModal && (
        <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
      )}
      {success && (
        <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />
      )}

      {/* Salary Summary Date Filter */}
      <Card className="p-4 mb-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#245C3A] flex items-center gap-1.5 mb-2">
              <Calendar className="w-3.5 h-3.5" />
              {t('workers.title')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setSummaryPreset(p.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    summaryPreset === p.value
                      ? 'bg-[#245C3A] text-white border-[#173F2A]'
                      : 'bg-[#F8F7F0] text-[#7A857D] border-[#E5E9E2] hover:text-[#202B24]'
                  }`}
                >
                  {p.value === 'ALL'
                    ? t('common.allTime')
                    : p.value === 'TODAY'
                    ? t('common.today')
                    : p.value === 'THIS_WEEK'
                    ? t('common.thisWeek')
                    : p.value === 'THIS_MONTH'
                    ? t('common.thisMonth')
                    : p.value === 'LAST_MONTH'
                    ? t('common.lastMonth')
                    : t('common.customDates')}
                </button>
              ))}
            </div>
          </div>

          {summaryPreset === 'CUSTOM' && (
            <div className="flex flex-wrap items-end gap-2">
              <Input
                label={t('common.startDate')}
                type="date"
                value={summaryStart}
                onChange={(e) => setSummaryStart(e.target.value)}
                className="w-40"
              />
              <Input
                label={t('common.endDate')}
                type="date"
                value={summaryEnd}
                onChange={(e) => setSummaryEnd(e.target.value)}
                className="w-40"
              />
              <Button
                size="sm"
                onClick={() => fetchSalarySummary('CUSTOM', summaryStart, summaryEnd)}
              >
                {t('common.filter')}
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Top Workforce & Salary Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <StatCard
          title={t('workers.totalWorkforce')}
          value={totalWorkforce}
          icon={Users}
          accent="dark"
        />
        <StatCard
          title={t('workers.totalMaleWorkers')}
          value={maleCount}
          subtitle={t('common.pieceRate')}
          icon={HardHat}
          accent="green"
        />
        <StatCard
          title={t('workers.totalFemaleWorkers')}
          value={femaleCount}
          subtitle={t('common.dailyWage')}
          icon={HardHat}
          accent="gold"
        />
        <StatCard
          title={t('workers.totalOutstandingAdvance')}
          value={formatCurrency(totalOutstandingAdv)}
          icon={HandCoins}
          accent="red"
        />
      </div>

      {/* Male & Female Salary Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
                {t('workers.totalMaleSalary')}
              </p>
              <p className="text-2xl font-bold text-[#202B24] mt-1">
                {formatCurrency(maleSal.earned)}
              </p>
              <p className="text-xs text-[#7A857D] mt-0.5">
                {formatNumber(maleSal.totalUnits)} • {maleCount}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#245C3A]/10 text-[#245C3A]">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E5E9E2] text-xs">
            <div>
              <p className="text-[#7A857D]">{t('workerPortal.earnedAmount')}</p>
              <p className="font-bold text-[#202B24] mt-0.5">{formatCurrency(maleSal.earned)}</p>
            </div>
            <div>
              <p className="text-[#7A857D]">{t('common.paid')}</p>
              <p className="font-bold text-emerald-700 mt-0.5">{formatCurrency(maleSal.paid)}</p>
            </div>
            <div>
              <p className="text-[#7A857D]">{t('common.pending')}</p>
              <p className="font-bold text-red-700 mt-0.5">{formatCurrency(maleSal.pending)}</p>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#9B7523]">
                {t('workers.totalFemaleSalary')}
              </p>
              <p className="text-2xl font-bold text-[#202B24] mt-1">
                {formatCurrency(femaleSal.earned)}
              </p>
              <p className="text-xs text-[#7A857D] mt-0.5">
                {formatNumber(femaleSal.totalUnits)} • {femaleCount}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#D4A84B]/15 text-[#9B7523]">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E5E9E2] text-xs">
            <div>
              <p className="text-[#7A857D]">{t('workerPortal.earnedAmount')}</p>
              <p className="font-bold text-[#202B24] mt-0.5">{formatCurrency(femaleSal.earned)}</p>
            </div>
            <div>
              <p className="text-[#7A857D]">{t('common.paid')}</p>
              <p className="font-bold text-emerald-700 mt-0.5">{formatCurrency(femaleSal.paid)}</p>
            </div>
            <div>
              <p className="text-[#7A857D]">{t('common.pending')}</p>
              <p className="font-bold text-red-700 mt-0.5">{formatCurrency(femaleSal.pending)}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Search & Category Filter */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleWorkerSearch()}
              placeholder={t('workers.searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => {
              setWorkerPage(1);
              setTypeFilter(e.target.value);
            }}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">{t('workers.allCategories')}</option>
            <option value="MALE">{t('common.male')}</option>
            <option value="FEMALE">{t('common.female')}</option>
            <option value="OTHER">{t('common.other')}</option>
          </select>
          <Button variant="secondary" onClick={handleWorkerSearch}>
            {t('common.search')}
          </Button>
        </div>
      </Card>

      {/* Simplified Minimal Worker List Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message={t('workers.loadingWorkers')} />
        ) : workers.length === 0 ? (
          <EmptyState
            title={t('workers.noWorkers')}
            description={t('workers.noWorkersDesc')}
            action={
              <Button onClick={openAdd}>
                <Plus className="w-4 h-4" /> {t('workers.addWorker')}
              </Button>
            }
          />
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-6 py-3.5 font-semibold">{t('workers.workerName')}</th>
                  <th className="text-left px-6 py-3.5 font-semibold">{t('workers.category')}</th>
                  <th className="text-right px-6 py-3.5 font-semibold">{t('workers.outstandingAdvance')}</th>
                  <th className="text-right px-6 py-3.5 font-semibold">{t('workers.viewDetails')}</th>
                </tr>
              </thead>
              <tbody
                key={`workers-page-${currentWorkerPage}`}
                className={`divide-y divide-[#E5E9E2] ${
                  workerPageDir === 'next' ? 'jv-page-next' : 'jv-page-prev'
                }`}
              >
                {paginatedWorkers.map((w) => (
                  <tr
                    key={w.id}
                    onClick={() => openWorkerModal(w.id)}
                    className="hover:bg-[#245C3A]/5 cursor-pointer transition-colors group"
                  >
                    <td className="px-6 py-4 font-semibold text-[#202B24] group-hover:text-[#245C3A] transition-colors">
                      {w.name}
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        variant={
                          w.workerType === 'MALE'
                            ? 'green'
                            : w.workerType === 'FEMALE'
                            ? 'gold'
                            : 'neutral'
                        }
                      >
                        {tCategory(w.workerType)}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right font-bold">
                      <span
                        className={
                          Number(w.outstandingAdvance) > 0 ? 'text-red-700' : 'text-emerald-700'
                        }
                      >
                        {formatCurrency(w.outstandingAdvance || 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openWorkerModal(w.id, 'additionalInfo');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#9B7523] bg-[#D4A84B]/15 hover:bg-[#D4A84B]/25 transition-colors"
                        >
                          <HandCoins className="w-3.5 h-3.5" />
                          {t('advances.ledger')}
                        </button>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A857D] group-hover:text-[#245C3A] transition-colors">
                          <span className="hidden sm:inline">{t('workers.viewDetails')}</span>
                          <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            currentPage={currentWorkerPage}
            totalItems={workers.length}
            pageSize={WORKERS_PAGE_SIZE}
            itemLabel="workers"
            onPageChange={(nextPage, direction) => {
              setWorkerPageDir(direction);
              setWorkerPage(nextPage);
            }}
          />
          </>
        )}
      </Card>

      {/* Worker Details Large Popup / Modal */}
      <Modal
        isOpen={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.name || 'Worker Details'}
        subtitle={
          viewing?.workerType
            ? `${viewing.workerType} • ${getWageStructureLabel(viewing.wageCalculationType)} • ${formatCurrency(
                viewing.defaultRate
              )}${viewing.wageCalculationType === 'PUDI_COUNT' ? '/pudi' : '/day'}`
            : ''
        }
        size="xl"
        variant="luxury3d"
        headerIcon={<Users className="w-5 h-5" />}
      >
        {viewLoading && !viewing?.name ? (
          <LoadingState message="Loading selected worker records..." />
        ) : viewing ? (
          <div className="space-y-5">
            {/* Worker Profile Header & Quick Actions */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl bg-[#F7F5EE] border border-[#E4E7DF]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 text-xs flex-1">
                <div>
                  <span className="text-[#6A7870] block">Phone</span>
                  <span className="font-semibold text-[#0B2B20] inline-flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3 text-[#C5A46D]" />
                    {viewing.phone || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6A7870] block">Category &amp; Status</span>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <Badge variant={viewing.workerType === 'MALE' ? 'green' : 'gold'}>
                      {tCategory(viewing.workerType)}
                    </Badge>
                    <Badge variant={viewing.status === 'ACTIVE' ? 'success' : 'neutral'}>
                      {tStatus(viewing.status)}
                    </Badge>
                  </div>
                </div>
                <div>
                  <span className="text-[#6A7870] block">Outstanding Advance</span>
                  <span className="font-bold text-red-700 text-sm block mt-0.5 tabular-nums">
                    {formatCurrency(viewing.outstandingAdvance || 0)}
                  </span>
                </div>
                <div>
                  <span className="text-[#6A7870] block">Joining Date</span>
                  <span className="font-semibold text-[#0B2B20] block mt-0.5">
                    {formatDate(viewing.joiningDate)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button size="sm" onClick={() => openWorkLog(viewing)}>
                  <ClipboardList className="w-3.5 h-3.5" />
                  {t('workers.logWork')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => openEdit(viewing)}>
                  <Pencil className="w-3.5 h-3.5" />
                  {t('common.edit')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDeleteWorker(viewing)}
                  className="text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {/* Modal Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#E4E7DF]">
              <button
                type="button"
                onClick={() => setDetailTab('workLogs')}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                  detailTab === 'workLogs'
                    ? 'border-[#176B45] text-[#176B45]'
                    : 'border-transparent text-[#6A7870] hover:text-[#0B2B20]'
                }`}
              >
                {t('workers.workLogsTab')} ({viewing.workLogs?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('additionalInfo')}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                  detailTab === 'additionalInfo'
                    ? 'border-[#176B45] text-[#176B45]'
                    : 'border-transparent text-[#6A7870] hover:text-[#0B2B20]'
                }`}
              >
                {t('workers.additionalInfoTab')}
              </button>
            </div>

            {/* TAB 1: WORK LOG HISTORY */}
            {detailTab === 'workLogs' && (
              <div className="space-y-4">
                {/* Date Range Filter inside Modal */}
                <div className="flex flex-wrap items-end justify-between gap-3 bg-[#F7F5EE]/80 p-3 rounded-xl border border-[#E4E7DF]">
                  <div className="flex flex-wrap gap-1.5">
                    {DATE_PRESETS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => {
                          setDetailPreset(p.value);
                          if (p.value !== 'CUSTOM') {
                            fetchWorkerDetail(viewing.id, p.value, detailStart, detailEnd);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          detailPreset === p.value
                            ? 'bg-[#176B45] text-white border-[#0B2B20]'
                            : 'bg-white text-[#6A7870] border-[#E4E7DF] hover:text-[#0B2B20]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {detailPreset === 'CUSTOM' && (
                    <div className="flex flex-wrap items-end gap-2">
                      <Input
                        label="From"
                        type="date"
                        value={detailStart}
                        onChange={(e) => setDetailStart(e.target.value)}
                        className="w-36"
                      />
                      <Input
                        label="To"
                        type="date"
                        value={detailEnd}
                        onChange={(e) => setDetailEnd(e.target.value)}
                        className="w-36"
                      />
                      <Button
                        size="sm"
                        type="button"
                        onClick={() =>
                          fetchWorkerDetail(viewing.id, 'CUSTOM', detailStart, detailEnd)
                        }
                      >
                        Apply
                      </Button>
                    </div>
                  )}
                </div>

                {/* Selected Worker Filtered Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                    <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                      Total Work Days
                    </p>
                    <p className="text-lg font-bold text-[#202B24] mt-0.5">
                      {viewing.summary?.totalWorkDays ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                    <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                      Total Qty / Units
                    </p>
                    <p className="text-lg font-bold text-[#202B24] mt-0.5">
                      {formatNumber(viewing.summary?.totalUnits ?? 0)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                    <p className="text-[11px] uppercase text-[#245C3A] font-semibold">
                      Total Earned
                    </p>
                    <p className="text-lg font-bold text-[#245C3A] mt-0.5">
                      {formatCurrency(viewing.summary?.earned ?? 0)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <p className="text-[11px] uppercase text-emerald-700 font-semibold">
                      Total Paid
                    </p>
                    <p className="text-lg font-bold text-emerald-800 mt-0.5">
                      {formatCurrency(viewing.summary?.paid ?? 0)}
                    </p>
                    {(viewing.summary?.advanceAdjusted ?? 0) > 0 && (
                      <p className="text-[10px] text-emerald-700">
                        +{formatCurrency(viewing.summary.advanceAdjusted)} adv. offset
                      </p>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                    <p className="text-[11px] uppercase text-red-700 font-semibold">
                      Pending Balance
                    </p>
                    <p className="text-lg font-bold text-red-800 mt-0.5">
                      {formatCurrency(viewing.summary?.pending ?? 0)}
                    </p>
                  </div>
                </div>

                {/* Selected Worker Work Log History Table */}
                {viewLoading ? (
                  <LoadingState message="Refreshing filtered work logs..." />
                ) : !viewing.workLogs?.length ? (
                  <div className="p-8 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] text-center text-sm text-[#7A857D]">
                    No work logs found for {viewing.name} in the selected date range.
                  </div>
                ) : (
                  <div className="border border-[#E5E9E2] rounded-xl overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                        <tr>
                          <th className="text-left px-3.5 py-2.5 font-semibold">Work Date</th>
                          <th className="text-left px-3.5 py-2.5 font-semibold">
                            Processing Work Type
                          </th>
                          <th className="text-right px-3.5 py-2.5 font-semibold">
                            Quantity / Units
                          </th>
                          <th className="text-right px-3.5 py-2.5 font-semibold">Rate</th>
                          <th className="text-right px-3.5 py-2.5 font-semibold">
                            Total Salary
                          </th>
                          <th className="text-left px-3.5 py-2.5 font-semibold">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9E2]">
                        {viewing.workLogs.map((l: any) => (
                          <tr key={l.id} className="hover:bg-[#F8F7F0]/50">
                            <td className="px-3.5 py-2.5 whitespace-nowrap text-[#202B24]">
                              {formatDate(l.date)}
                            </td>
                            <td className="px-3.5 py-2.5 font-medium text-[#245C3A]">
                              <span>{l.workType}</span>
                              {l.batchNumber && (
                                <span className="ml-2 inline-flex px-1.5 py-0.5 rounded bg-[#E8EFE9] text-[#176B45] font-mono text-[10px] font-bold">
                                  {l.batchNumber}
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-medium">
                              {formatNumber(l.unitsCount)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              {formatCurrency(l.rateApplied)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-[#202B24]">
                              {formatCurrency(l.totalEarnings)}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#7A857D] max-w-[200px] truncate">
                              {l.notes || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ADDITIONAL INFO (Profile & Advance History) */}
            {detailTab === 'additionalInfo' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p className="text-[#7A857D]">Worker Name</p>
                    <p className="font-bold text-[#202B24] mt-0.5">{viewing.name}</p>
                  </div>
                  <div>
                    <p className="text-[#7A857D]">Phone Number</p>
                    <p className="font-bold text-[#202B24] mt-0.5">{viewing.phone}</p>
                  </div>
                  <div>
                    <p className="text-[#7A857D]">Wage Structure</p>
                    <p className="font-bold text-[#202B24] mt-0.5">
                      {getWageStructureLabel(viewing.wageCalculationType)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7A857D]">Default Wage Rate</p>
                    <p className="font-bold text-[#245C3A] mt-0.5">
                      {formatCurrency(viewing.defaultRate)}
                      {viewing.wageCalculationType === 'PUDI_COUNT' ? ' /pudi' : ' /day'}
                    </p>
                  </div>
                  {viewing.notes && (
                    <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-[#E5E9E2]">
                      <p className="text-[#7A857D]">Notes</p>
                      <p className="text-[#202B24] mt-0.5">{viewing.notes}</p>
                    </div>
                  )}
                </div>

                {/* Worker Self-Service Portal Login Card (Admin controls) */}
                {isAdmin && (
                  <div className="p-4 rounded-xl bg-white border border-[#E5E9E2] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#245C3A]/10 text-[#245C3A] flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-[#202B24]">Worker Portal Login Account</p>
                        {viewing.loginAccount ? (
                          <p className="text-[#7A857D] mt-0.5">
                            Username:{' '}
                            <strong className="font-mono text-[#245C3A]">
                              @{viewing.loginAccount.username}
                            </strong>{' '}
                            • Status:{' '}
                            <Badge
                              variant={
                                viewing.loginAccount.status === 'ACTIVE' ? 'success' : 'danger'
                              }
                            >
                              {viewing.loginAccount.status}
                            </Badge>
                            {viewing.loginAccount.mustChangePassword && (
                              <span className="ml-1.5 text-amber-700 font-semibold">
                                (Temp password pending change)
                              </span>
                            )}
                          </p>
                        ) : (
                          <p className="text-[#7A857D] mt-0.5">
                            No self-service login created for this worker yet.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {viewing.loginAccount ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openCredentialModal(viewing)}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Password
                          </Button>
                          <Button
                            size="sm"
                            variant={
                              viewing.loginAccount.status === 'ACTIVE' ? 'danger' : 'secondary'
                            }
                            onClick={() => handleToggleAccountStatus(viewing)}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {viewing.loginAccount.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" onClick={() => openCredentialModal(viewing)}>
                          <KeyRound className="w-3.5 h-3.5" />
                          Create Login Account
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {/* Advance History */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h4 className="text-sm font-bold text-[#202B24]">
                      Advance History ({viewing.advances?.length || 0})
                    </h4>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-[#7A857D]">
                        Issued:{' '}
                        <strong className="text-[#9B7523]">
                          {formatCurrency(
                            (viewing.advances || []).reduce(
                              (sum: number, a: any) => sum + (Number(a.amount) || 0),
                              0
                            )
                          )}
                        </strong>
                      </span>
                      <span className="text-[#7A857D]">
                        Recovered:{' '}
                        <strong className="text-emerald-700">
                          {formatCurrency(
                            (viewing.weeklySalaries || []).reduce(
                              (sum: number, s: any) => sum + (Number(s.advanceDeduction) || 0),
                              0
                            )
                          )}
                        </strong>
                      </span>
                      <span className="text-[#7A857D]">
                        Outstanding:{' '}
                        <strong className="text-red-700">
                          {formatCurrency(viewing.outstandingAdvance || 0)}
                        </strong>
                      </span>
                    </div>
                  </div>
                  {!viewing.advances?.length ? (
                    <p className="text-xs text-[#7A857D] bg-[#F8F7F0] p-4 rounded-xl border border-[#E5E9E2]">
                      No advance disbursements recorded for this worker.
                    </p>
                  ) : (
                    <div className="border border-[#E5E9E2] rounded-xl overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                          <tr>
                            <th className="text-left px-3.5 py-2.5">Ref #</th>
                            <th className="text-left px-3.5 py-2.5">Date</th>
                            <th className="text-right px-3.5 py-2.5">Issued</th>
                            <th className="text-right px-3.5 py-2.5">Unrecovered</th>
                            <th className="text-left px-3.5 py-2.5">Status</th>
                            <th className="text-left px-3.5 py-2.5">Method</th>
                            <th className="text-left px-3.5 py-2.5">Reason / Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E9E2]">
                          {viewing.advances.map((a: any) => (
                            <tr key={a.id}>
                              <td className="px-3.5 py-2.5 font-mono font-bold text-[#245C3A]">
                                {a.advanceNumber}
                              </td>
                              <td className="px-3.5 py-2.5">{formatDate(a.date)}</td>
                              <td className="px-3.5 py-2.5 text-right font-bold text-[#9B7523]">
                                {formatCurrency(a.amount)}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-semibold text-red-700">
                                {formatCurrency(a.remainingAmount ?? a.amount)}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <Badge
                                  variant={
                                    a.status === 'SETTLED'
                                      ? 'success'
                                      : a.status === 'PARTIAL'
                                      ? 'gold'
                                      : 'danger'
                                  }
                                >
                                  {a.status === 'PENDING_DEDUCTION' ? 'OUTSTANDING' : a.status}
                                </Badge>
                              </td>
                              <td className="px-3.5 py-2.5">
                                <Badge variant="neutral">{a.paymentMethod}</Badge>
                              </td>
                              <td className="px-3.5 py-2.5 text-[#7A857D]">
                                {a.reason || a.notes || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Salary Statements History */}
                <div>
                  <h4 className="text-sm font-bold text-[#202B24] mb-2">
                    Salary Statements ({viewing.weeklySalaries?.length || 0})
                  </h4>
                  {!viewing.weeklySalaries?.length ? (
                    <p className="text-xs text-[#7A857D] bg-[#F8F7F0] p-4 rounded-xl border border-[#E5E9E2]">
                      No weekly salary statements issued yet.
                    </p>
                  ) : (
                    <div className="border border-[#E5E9E2] rounded-xl overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                          <tr>
                            <th className="text-left px-3.5 py-2.5">Slip #</th>
                            <th className="text-left px-3.5 py-2.5">Period</th>
                            <th className="text-right px-3.5 py-2.5">Gross</th>
                            <th className="text-right px-3.5 py-2.5">Adv. Deducted</th>
                            <th className="text-right px-3.5 py-2.5">Paid</th>
                            <th className="text-center px-3.5 py-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E9E2]">
                          {viewing.weeklySalaries.map((s: any) => (
                            <tr key={s.id}>
                              <td className="px-3.5 py-2.5 font-mono font-bold text-[#245C3A]">
                                {s.salaryNumber}
                              </td>
                              <td className="px-3.5 py-2.5">
                                {formatDate(s.weekStartDate)} – {formatDate(s.weekEndDate)}
                              </td>
                              <td className="px-3.5 py-2.5 text-right">
                                {formatCurrency(s.grossSalary)}
                              </td>
                              <td className="px-3.5 py-2.5 text-right text-[#9B7523]">
                                -{formatCurrency(s.advanceDeduction)}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-bold text-emerald-700">
                                {formatCurrency(s.amountPaid)}
                              </td>
                              <td className="px-3.5 py-2.5 text-center">
                                <PaymentStatusBadge status={s.paymentStatus} />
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
          </div>
        ) : null}
      </Modal>

      {/* Add / Edit Worker Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Worker Profile' : 'Enroll New Worker'}
        subtitle="Configure wage category and rate per pudi or daily wage"
      >
        <form onSubmit={handleSaveWorker} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Worker Full Name"
              required
              value={form.name}
              onChange={(e) => {
                const nextName = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  name: nextName,
                  ...(!editing && !usernameEdited
                    ? { username: suggestWorkerUsername(nextName) }
                    : {}),
                }));
              }}
              placeholder="e.g. Murugan S."
            />
            <Input
              label="Phone Number"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 98654 22110"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Worker Category"
              value={form.workerType}
              onChange={(e) => handleWorkerTypeChange(e.target.value as any)}
              options={[
                { value: 'MALE', label: 'Male Worker' },
                { value: 'FEMALE', label: 'Female Worker' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
            <Select
              label="Wage Calculation Type"
              value={form.wageCalculationType}
              onChange={(e) => setForm({ ...form, wageCalculationType: e.target.value as any })}
              options={[
                { value: 'PUDI_COUNT', label: 'Pudi Count (Piece Rate)' },
                { value: 'DAILY_WAGE', label: 'Daily Wage' },
                { value: 'CUSTOM', label: 'Custom Rate' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={
                form.wageCalculationType === 'PUDI_COUNT'
                  ? 'Rate Per Pudi (₹)'
                  : 'Daily Wage Rate (₹)'
              }
              type="number"
              step="0.01"
              min="0"
              required
              value={form.defaultRate}
              onChange={(e) => setForm({ ...form, defaultRate: e.target.value })}
            />
            {!editing ? (
              <Input
                label="Opening Advance Balance (₹)"
                type="number"
                min="0"
                value={form.initialAdvance}
                onChange={(e) => setForm({ ...form, initialAdvance: e.target.value })}
              />
            ) : (
              <Select
                label="Employment Status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
              />
            )}
          </div>

          {!editing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Joining Date"
                type="date"
                value={form.joiningDate}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              />
              <Select
                label="Worker Status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
              />
            </div>
          )}

          {!editing && isAdmin && (
            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#173F2A] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#245C3A]" />
                    Worker Login Credentials
                  </p>
                  <p className="text-xs text-[#7A857D]">
                    Create a personal self-service login account for this worker.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#202B24] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.enableLogin}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, enableLogin: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#245C3A] rounded"
                  />
                  Enable Worker Login
                </label>
              </div>

              {form.enableLogin && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <Input
                    label="Username"
                    required
                    value={form.username}
                    onChange={(e) => {
                      setUsernameEdited(true);
                      setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s+/g, '') });
                    }}
                    placeholder="e.g. murugan"
                    helperText="Must be unique (used to sign in)"
                  />
                  <div>
                    <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
                      Temporary Password <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <input
                          type={showTempPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={form.temporaryPassword}
                          onChange={(e) =>
                            setForm({ ...form, temporaryPassword: e.target.value })
                          }
                          placeholder="Min 6 chars"
                          className="w-full pr-8 pl-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24] focus:outline-none focus:border-[#245C3A]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowTempPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A857D] hover:text-[#202B24]"
                        >
                          {showTempPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setForm({ ...form, temporaryPassword: generateTemporaryPassword() })
                        }
                        title="Generate Temporary Password"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Generate
                      </Button>
                    </div>
                    <p className="text-[11px] text-[#7A857D] mt-1">
                      Worker must change this password on first login.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {editing && isAdmin && (
            <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[#173F2A]">
                  Login Account:{' '}
                  {editing.loginAccount ? `@${editing.loginAccount.username}` : 'Not Enabled'}
                </p>
                <p className="text-[#7A857D]">
                  {editing.loginAccount
                    ? `Status: ${editing.loginAccount.status}${
                        editing.loginAccount.mustChangePassword
                          ? ' • Temp password change pending'
                          : ''
                      }`
                    : 'Create login credentials so this worker can view their own dashboard.'}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => openCredentialModal(editing)}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {editing.loginAccount ? 'Reset Password' : 'Create Login Account'}
              </Button>
            </div>
          )}

          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Skillset, shift preference, address..."
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? 'Save Changes' : 'Enroll Worker'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Log Daily Work / Attendance Modal */}
      <Modal
        isOpen={!!logModal}
        onClose={() => {
          if (!logSubmitting) setLogModal(null);
        }}
        title={`Log Work – ${logModal?.name || ''}`}
        subtitle={
          logModal?.wageCalculationType === 'PUDI_COUNT'
            ? `Pudi Piece-Rate Worker (Default ₹${logModal?.defaultRate}/pudi)`
            : `Daily Wage Worker (Default ₹${logModal?.defaultRate}/day)`
        }
        size="sm"
      >
        {logModal && (
          <form onSubmit={handleSaveWorkLog} className="space-y-4">
            {logError && (
              <AlertBanner type="error" message={logError} onDismiss={() => setLogError('')} />
            )}
            <Input
              label="Work Date"
              type="date"
              required
              value={logForm.date}
              onChange={(e) => setLogForm({ ...logForm, date: e.target.value })}
            />

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-[#202B24]">
                  Processing Work Type <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        fetchWorkTypes();
                        setManageTypesOpen(true);
                      }}
                      className="text-[11px] font-medium text-[#7A857D] hover:text-[#202B24] underline"
                    >
                      Manage
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openAddWorkType}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#245C3A] hover:text-[#173F2A] bg-[#245C3A]/10 hover:bg-[#245C3A]/15 px-2 py-0.5 rounded-md transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    Add New Work Type
                  </button>
                </div>
              </div>
              <select
                required
                value={logForm.workTypeId}
                onChange={(e) => handleSelectLogWorkType(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#E5E9E2] rounded-lg text-[#202B24] focus:outline-none focus:border-[#245C3A] focus:ring-2 focus:ring-[#245C3A]/15 transition-colors"
              >
                {activeWorkTypes.length === 0 ? (
                  <option value="">No active work types available</option>
                ) : (
                  <>
                    <optgroup label="Default Processing Work Types">
                      {activeWorkTypes
                        .filter((wt) => wt.isDefault)
                        .map((wt) => (
                          <option key={wt.id} value={wt.id}>
                            {wt.name}
                          </option>
                        ))}
                    </optgroup>
                    {activeWorkTypes.some((wt) => !wt.isDefault) && (
                      <optgroup label="Custom Work Types">
                        {activeWorkTypes
                          .filter((wt) => !wt.isDefault)
                          .map((wt) => (
                            <option key={wt.id} value={wt.id}>
                              {wt.name} ({RATE_CALCULATION_LABELS[wt.rateCalculationType]}
                              {wt.defaultRate !== null && wt.defaultRate !== undefined
                                ? ` • ${formatCurrency(wt.defaultRate)}`
                                : ''}
                              )
                            </option>
                          ))}
                      </optgroup>
                    )}
                  </>
                )}
              </select>
              {selectedLogWorkType &&
                !selectedLogWorkType.isDefault &&
                selectedLogWorkType.description && (
                  <p className="mt-1 text-[11px] text-[#7A857D]">
                    {selectedLogWorkType.description}
                  </p>
                )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label={getUnitsInputLabel()}
                type="number"
                step="0.5"
                min="0.5"
                required
                value={logForm.unitsCount}
                onChange={(e) => setLogForm({ ...logForm, unitsCount: e.target.value })}
              />
              <Input
                label="Rate Applied (₹)"
                type="number"
                step="0.01"
                min="0"
                required
                value={logForm.rateApplied}
                onChange={(e) => setLogForm({ ...logForm, rateApplied: e.target.value })}
              />
            </div>

            {openBatches.length > 0 && (
              <Select
                label="Shared Batch (Optional)"
                value={logForm.batchId}
                onChange={(e) => setLogForm({ ...logForm, batchId: e.target.value })}
                options={[
                  { value: '', label: '-- General / Unassigned to Batch --' },
                  ...openBatches.map((b) => ({
                    value: b.id,
                    label: `${b.batchNumber} • ${b.farmerName} (${formatNumber(b.currentQuantity)} ${b.quantityUnit})`,
                  })),
                ]}
              />
            )}

            <Input
              label="Notes (Optional)"
              value={logForm.notes}
              onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
              placeholder="Shift notes or remarks..."
            />

            <div className="p-3.5 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20 flex justify-between items-center">
              <span className="text-xs font-semibold text-[#173F2A]">Calculated Earnings</span>
              <span className="text-lg font-bold text-[#173F2A]">
                {formatCurrency(
                  (Number(logForm.unitsCount) || 0) * (Number(logForm.rateApplied) || 0)
                )}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={logSubmitting}
                onClick={() => setLogModal(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={logSubmitting}
                disabled={logSubmitting || !logForm.workType}
              >
                Save Work Log
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add / Edit Custom Work Type Modal */}
      <Modal
        isOpen={workTypeModalOpen}
        onClose={() => setWorkTypeModalOpen(false)}
        title={editingWorkType ? `Edit Work Type — ${editingWorkType.name}` : 'Add New Work Type'}
        subtitle={
          editingWorkType
            ? 'Updating this custom work type will preserve original work type names on existing records.'
            : 'Create a custom worker processing work type and use it immediately.'
        }
        size="sm"
      >
        <form onSubmit={handleSaveWorkType} className="space-y-4">
          {workTypeError && (
            <AlertBanner
              type="error"
              message={workTypeError}
              onDismiss={() => setWorkTypeError('')}
            />
          )}

          <Input
            label="Work Type Name"
            required
            value={workTypeForm.name}
            onChange={(e) => setWorkTypeForm({ ...workTypeForm, name: e.target.value })}
            placeholder="e.g. Leaf Grading Special"
          />

          <Textarea
            label="Description (Optional)"
            value={workTypeForm.description}
            onChange={(e) => setWorkTypeForm({ ...workTypeForm, description: e.target.value })}
            placeholder="Brief description of this processing task..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Rate Calculation Type"
              required
              value={workTypeForm.rateCalculationType}
              onChange={(e) =>
                setWorkTypeForm({
                  ...workTypeForm,
                  rateCalculationType: e.target.value as RateCalculationType,
                })
              }
              options={[
                { value: 'PER_MANI', label: 'Per Mani' },
                { value: 'PER_DAY', label: 'Per Day' },
                { value: 'PER_COUNT', label: 'Per Count' },
                { value: 'CUSTOM', label: 'Custom' },
              ]}
            />
            <Input
              label="Default Rate (₹) (Optional)"
              type="number"
              step="0.01"
              min="0"
              value={workTypeForm.defaultRate}
              onChange={(e) => setWorkTypeForm({ ...workTypeForm, defaultRate: e.target.value })}
              placeholder="Uses worker rate if blank"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setWorkTypeModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={workTypeSubmitting}>
              {editingWorkType ? 'Save Changes' : 'Save Work Type'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admin Manage Work Types Modal */}
      <Modal
        isOpen={manageTypesOpen}
        onClose={() => setManageTypesOpen(false)}
        title="Manage Processing Work Types"
        subtitle="Default work types are protected. Custom work types can be edited, deactivated, or deleted if unused."
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-[#7A857D]">
              Used work types cannot be deleted to protect historical payroll records—use Deactivate
              instead.
            </p>
            <Button size="sm" onClick={openAddWorkType}>
              <Plus className="w-3.5 h-3.5" />
              Add New Work Type
            </Button>
          </div>

          <div className="border border-[#E5E9E2] rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Work Type</th>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Calc. Type</th>
                  <th className="text-right px-3.5 py-2.5 font-semibold">Default Rate</th>
                  <th className="text-center px-3.5 py-2.5 font-semibold">Usage</th>
                  <th className="text-center px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="text-center px-3.5 py-2.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {workTypes.map((wt) => {
                  const usedCount = wt.usageCount || 0;
                  return (
                    <tr key={wt.id} className="hover:bg-[#F8F7F0]/60">
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#202B24]">{wt.name}</span>
                          {wt.isDefault ? (
                            <Badge variant="gold">Default</Badge>
                          ) : (
                            <Badge variant="green">Custom</Badge>
                          )}
                        </div>
                        {wt.description && (
                          <p className="text-[11px] text-[#7A857D] mt-0.5">{wt.description}</p>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#202B24]">
                        {RATE_CALCULATION_LABELS[wt.rateCalculationType] || 'Custom'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-medium">
                        {wt.defaultRate !== null && wt.defaultRate !== undefined
                          ? formatCurrency(wt.defaultRate)
                          : 'Worker Default'}
                      </td>
                      <td className="px-3.5 py-2.5 text-center text-[#7A857D]">
                        {usedCount} {usedCount === 1 ? 'log' : 'logs'}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <Badge variant={wt.isActive ? 'success' : 'neutral'}>
                          {wt.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5">
                        {wt.isDefault ? (
                          <span className="block text-center text-[11px] text-[#7A857D]">
                            Protected
                          </span>
                        ) : (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditWorkType(wt)}
                              className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10"
                              title="Edit Work Type"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleWorkTypeStatus(wt)}
                              className={`p-1.5 rounded-lg ${
                                wt.isActive
                                  ? 'text-amber-700 hover:bg-amber-50'
                                  : 'text-emerald-700 hover:bg-emerald-50'
                              }`}
                              title={wt.isActive ? 'Deactivate Work Type' : 'Activate Work Type'}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={usedCount > 0}
                              onClick={() => handleDeleteWorkType(wt)}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed"
                              title={
                                usedCount > 0
                                  ? `Used in ${usedCount} existing record(s) — deactivate instead`
                                  : 'Delete unused Work Type'
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      </Modal>
      {/* Worker Login Credentials / Password Reset Modal (Admin Only) */}
      <Modal
        isOpen={!!credModalWorker}
        onClose={() => setCredModalWorker(null)}
        title={
          credModalWorker?.loginAccount
            ? `Reset Worker Password — ${credModalWorker?.name}`
            : `Create Worker Login — ${credModalWorker?.name}`
        }
        subtitle={
          credModalWorker?.loginAccount
            ? `Username: @${credModalWorker.loginAccount.username}`
            : 'Enable personal self-service dashboard access'
        }
        size="sm"
      >
        {credModalWorker && (
          <form onSubmit={handleSaveWorkerCredentials} className="space-y-4">
            {credError && (
              <AlertBanner type="error" message={credError} onDismiss={() => setCredError('')} />
            )}

            {!credModalWorker.loginAccount && (
              <Input
                label="Username"
                required
                value={credUsername}
                onChange={(e) => setCredUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="e.g. murugan"
              />
            )}

            <div>
              <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
                Temporary Password <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  minLength={6}
                  value={credPassword}
                  onChange={(e) => setCredPassword(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white font-mono"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCredPassword(generateTemporaryPassword())}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Generate
                </Button>
              </div>
              <p className="text-[11px] text-[#7A857D] mt-1">
                Worker will be prompted to set a new personal password immediately upon login.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E2]">
              <Button type="button" variant="secondary" onClick={() => setCredModalWorker(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={credSubmitting}>
                {credModalWorker.loginAccount ? 'Reset Password' : 'Create Login'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppLayout>
  );
}
