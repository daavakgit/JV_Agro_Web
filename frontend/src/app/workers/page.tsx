'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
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
  Search,
  Eye,
  Pencil,
  Trash2,
  HardHat,
  ClipboardList,
  HandCoins,
  Users,
  Settings2,
  Power,
} from 'lucide-react';

type RateCalculationType = 'PER_MANI' | 'PER_DAY' | 'PER_COUNT' | 'CUSTOM';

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

export default function WorkersPage() {
  const { isAdmin } = useAuth();
  const [workers, setWorkers] = useState<any[]>([]);
  const [workTypes, setWorkTypes] = useState<WorkTypeItem[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Add/Edit Worker Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    workerType: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    wageCalculationType: 'PUDI_COUNT' as 'PUDI_COUNT' | 'DAILY_WAGE' | 'CUSTOM',
    defaultRate: '5',
    initialAdvance: '0',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    notes: '',
  });

  // Work Log Modal
  const [logModal, setLogModal] = useState<any>(null);
  const [logForm, setLogForm] = useState({
    date: toInputDate(),
    workTypeId: '',
    workType: '',
    unitsCount: '',
    rateApplied: '',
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

  // View Profile Modal
  const [viewing, setViewing] = useState<any>(null);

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

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (typeFilter) params.workerType = typeFilter;
      const [wRes, sRes, wtRes] = await Promise.all([
        api.get('/workers', { params }),
        api.get('/settings'),
        api.get('/work-types'),
      ]);
      setWorkers(wRes.data.data || []);
      setSettings(sRes.data.data || null);
      setWorkTypes(wtRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [typeFilter]);

  const activeWorkTypes = workTypes.filter((wt) => wt.isActive !== false);

  const openAdd = () => {
    setEditing(null);
    const defaultMale = settings?.defaultMalePudiRate ?? 5;
    setForm({
      name: '',
      phone: '',
      workerType: 'MALE',
      wageCalculationType: 'PUDI_COUNT',
      defaultRate: String(defaultMale),
      initialAdvance: '0',
      status: 'ACTIVE',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (w: any) => {
    setEditing(w);
    setForm({
      name: w.name,
      phone: w.phone,
      workerType: w.workerType,
      wageCalculationType: w.wageCalculationType,
      defaultRate: String(w.defaultRate),
      initialAdvance: '0',
      status: w.status || 'ACTIVE',
      notes: w.notes || '',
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
      } else {
        await api.post('/workers', {
          name: form.name,
          phone: form.phone,
          workerType: form.workerType,
          wageCalculationType: form.wageCalculationType,
          defaultRate: Number(form.defaultRate),
          initialAdvance: Number(form.initialAdvance || 0),
          notes: form.notes,
        });
        setSuccess('Worker enrolled successfully.');
      }
      setFormOpen(false);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openWorkLog = async (w: any) => {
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
    if (!logModal) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/workers/${logModal.id}/work-log`, {
        date: logForm.date,
        workTypeId: logForm.workTypeId || undefined,
        workType: logForm.workType,
        unitsCount: Number(logForm.unitsCount),
        rateApplied: Number(logForm.rateApplied),
        notes: logForm.notes,
      });
      setSuccess(`Daily work record logged for ${logModal.name}.`);
      setLogModal(null);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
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
        // Immediately select newly created work type in Log Work modal without refreshing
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

  const openViewProfile = async (id: string) => {
    try {
      const res = await api.get(`/workers/${id}`);
      setViewing(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (w: any) => {
    if (!confirm(`Remove worker "${w.name}"?`)) return;
    try {
      await api.delete(`/workers/${w.id}`);
      setSuccess(`Worker "${w.name}" removed.`);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const selectedLogWorkType = activeWorkTypes.find((wt) => wt.id === logForm.workTypeId);
  const getUnitsInputLabel = () => {
    if (selectedLogWorkType && !selectedLogWorkType.isDefault) {
      if (selectedLogWorkType.rateCalculationType === 'PER_MANI') return 'Total Mani';
      if (selectedLogWorkType.rateCalculationType === 'PER_DAY') return 'Working Days (e.g. 1 or 0.5)';
      if (selectedLogWorkType.rateCalculationType === 'PER_COUNT') return 'Total Count';
      return 'Units / Quantity';
    }
    return logModal?.wageCalculationType === 'PUDI_COUNT'
      ? 'Total Pudi Count'
      : 'Working Days (e.g. 1 or 0.5)';
  };

  const maleCount = workers.filter((w) => w.workerType === 'MALE').length;
  const femaleCount = workers.filter((w) => w.workerType === 'FEMALE').length;
  const totalOutstandingAdv = workers.reduce((s, w) => s + (Number(w.outstandingAdvance) || 0), 0);

  return (
    <AppLayout pageTitle="Worker Management">
      <PageHeader
        title="Workforce & Daily Attendance"
        description="Manage male (pudi piece-rate) and female (daily wage) workers, configurable rates, and daily work logs."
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
                Manage Work Types
              </Button>
            )}
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" />
              Add Worker
            </Button>
          </>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Workforce" value={workers.length} icon={Users} accent="dark" />
        <StatCard title="Male Workers (Pudi)" value={maleCount} icon={HardHat} accent="green" />
        <StatCard title="Female Workers (Daily)" value={femaleCount} icon={HardHat} accent="gold" />
        <StatCard title="Total Advance Balance" value={formatCurrency(totalOutstandingAdv)} icon={HandCoins} accent="red" />
      </div>

      {/* Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchData()}
              placeholder="Search worker name or phone..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Categories</option>
            <option value="MALE">Male Workers</option>
            <option value="FEMALE">Female Workers</option>
            <option value="OTHER">Other</option>
          </select>
          <Button variant="secondary" onClick={fetchData}>Search</Button>
        </div>
      </Card>

      {/* Workers Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading workers..." />
        ) : workers.length === 0 ? (
          <EmptyState
            title="No workers enrolled"
            description="Add your male and female processing workers to track daily work and weekly salaries."
            action={<Button onClick={openAdd}><Plus className="w-4 h-4" /> Add Worker</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Worker Name</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Phone</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Category</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Wage Structure</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Rate</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Outstanding Advance</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Status</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {workers.map((w) => (
                  <tr key={w.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 font-semibold text-[#202B24]">{w.name}</td>
                    <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">{w.phone}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={w.workerType === 'MALE' ? 'green' : 'gold'}>{w.workerType}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#7A857D]">
                      {w.wageCalculationType === 'PUDI_COUNT'
                        ? 'Per Pudi Piece Rate'
                        : w.wageCalculationType === 'DAILY_WAGE'
                        ? 'Daily Wage'
                        : 'Custom'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold">
                      {formatCurrency(w.defaultRate)}
                      <span className="text-[11px] font-normal text-[#7A857D]">
                        {w.wageCalculationType === 'PUDI_COUNT' ? ' /pudi' : ' /day'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-red-700">
                      {w.outstandingAdvance > 0 ? formatCurrency(w.outstandingAdvance) : '₹0'}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variant={w.status === 'ACTIVE' ? 'success' : 'neutral'}>{w.status}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openWorkLog(w)} title="Log Daily Work / Attendance">
                          <ClipboardList className="w-3.5 h-3.5" />
                          Work Log
                        </Button>
                        <button onClick={() => openViewProfile(w.id)} className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10" title="View History">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEdit(w)} className="p-1.5 rounded-lg text-[#7A857D] hover:bg-[#F8F7F0]" title="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(w)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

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
              onChange={(e) => setForm({ ...form, name: e.target.value })}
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
              label={form.wageCalculationType === 'PUDI_COUNT' ? 'Rate Per Pudi (₹)' : 'Daily Wage Rate (₹)'}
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

          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Skillset, shift preference, address..."
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>{editing ? 'Save Changes' : 'Enroll Worker'}</Button>
          </div>
        </form>
      </Modal>

      {/* Log Daily Work / Attendance Modal */}
      <Modal
        isOpen={!!logModal}
        onClose={() => setLogModal(null)}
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
            {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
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
              {selectedLogWorkType && !selectedLogWorkType.isDefault && selectedLogWorkType.description && (
                <p className="mt-1 text-[11px] text-[#7A857D]">{selectedLogWorkType.description}</p>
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

            <div className="p-3.5 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20 flex justify-between items-center">
              <span className="text-xs font-semibold text-[#173F2A]">Calculated Earnings</span>
              <span className="text-lg font-bold text-[#173F2A]">
                {formatCurrency((Number(logForm.unitsCount) || 0) * (Number(logForm.rateApplied) || 0))}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setLogModal(null)}>Cancel</Button>
              <Button type="submit" loading={submitting} disabled={!logForm.workType}>Save Work Log</Button>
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
            <AlertBanner type="error" message={workTypeError} onDismiss={() => setWorkTypeError('')} />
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
              Used work types cannot be deleted to protect historical payroll records—use Deactivate instead.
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

      {/* View Worker Details & History Modal */}
      <Modal
        isOpen={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.name || 'Worker Profile'}
        subtitle={viewing ? `${viewing.workerType} • ${viewing.phone} • Rate: ${formatCurrency(viewing.defaultRate)}` : ''}
        size="lg"
      >
        {viewing && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D]">Work Logs</p>
                <p className="text-lg font-bold text-[#202B24]">{viewing.workLogs?.length || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D]">Salaries Issued</p>
                <p className="text-lg font-bold text-[#202B24]">{viewing.weeklySalaries?.length || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                <p className="text-[11px] uppercase text-red-700">Outstanding Advance</p>
                <p className="text-lg font-bold text-red-700">{formatCurrency(viewing.outstandingAdvance)}</p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-[#202B24] mb-2">Recent Work / Attendance Logs</h4>
              {!viewing.workLogs?.length ? (
                <p className="text-xs text-[#7A857D] bg-[#F8F7F0] p-3 rounded-lg">No work logs recorded yet.</p>
              ) : (
                <div className="border border-[#E5E9E2] rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase">
                      <tr>
                        <th className="text-left px-3 py-2">Date</th>
                        <th className="text-left px-3 py-2">Work</th>
                        <th className="text-right px-3 py-2">Units / Days</th>
                        <th className="text-right px-3 py-2">Rate</th>
                        <th className="text-right px-3 py-2">Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {viewing.workLogs.slice(0, 10).map((l: any) => (
                        <tr key={l.id}>
                          <td className="px-3 py-2">{formatDate(l.date)}</td>
                          <td className="px-3 py-2">{l.workType}</td>
                          <td className="px-3 py-2 text-right">{formatNumber(l.unitsCount)}</td>
                          <td className="px-3 py-2 text-right">{formatCurrency(l.rateApplied)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatCurrency(l.totalEarnings)}</td>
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
    </AppLayout>
  );
}
