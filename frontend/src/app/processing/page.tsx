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
} from '@/components/ui';
import {
  Plus,
  Factory,
  IndianRupee,
  Users,
  Layers,
  CheckCircle2,
  Eye,
  Search,
  PackageCheck,
  Check,
  ArrowRight,
} from 'lucide-react';

interface BatchSelectionItem {
  selected: boolean;
  allocatedQuantity: string;
}

export default function ProcessingPage() {
  const [processingBatches, setProcessingBatches] = useState<any[]>([]);
  const [legacyRecords, setLegacyRecords] = useState<any[]>([]);
  const [stageSummary, setStageSummary] = useState<Record<string, any>>({});
  const [availableSources, setAvailableSources] = useState<any[]>([]);
  const [configuredRates, setConfiguredRates] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create Processing Batch Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [sourcesLoading, setSourcesLoading] = useState(false);
  const [selections, setSelections] = useState<Record<string, BatchSelectionItem>>({});
  const [createMeta, setCreateMeta] = useState({
    warehouseLocation: 'Processing Unit',
    notes: '',
  });
  const [createError, setCreateError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Selected Processing Batch Detail Modal
  const [selectedBatch, setSelectedBatch] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Record Processing Stage Modal
  const [stageModalBatch, setStageModalBatch] = useState<any>(null);
  const [stageError, setStageError] = useState('');
  const [labourCostManuallyEdited, setLabourCostManuallyEdited] = useState(false);
  const [stageForm, setStageForm] = useState({
    processingStage: PROCESSING_STAGES[0],
    processingDate: toInputDate(),
    quantity: '',
    maleWorkers: '0',
    femaleWorkers: '0',
    labourRate: '',
    totalLabourCost: '',
    otherExpenses: '0',
    notes: '',
  });

  // Complete Processing Batch Modal
  const [completeModalBatch, setCompleteModalBatch] = useState<any>(null);
  const [completeError, setCompleteError] = useState('');
  const [completeForm, setCompleteForm] = useState({
    finalProcessedQuantity: '',
    warehouseLocation: 'Processed Warehouse',
    notes: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      if (stageFilter) params.stage = stageFilter;
      if (search) params.search = search;

      const [pbRes, sumRes, recRes, setRes] = await Promise.all([
        api.get('/processing/batches', { params }),
        api.get('/processing/stages-summary'),
        api.get('/processing'),
        api.get('/settings'),
      ]);

      setProcessingBatches(pbRes.data.data || []);
      setStageSummary(sumRes.data.data || {});
      const allRecs = recRes.data.data || [];
      setLegacyRecords(allRecs.filter((r: any) => !r.processingBatchId));
      setConfiguredRates(setRes.data.data?.processingRates || {});
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter, stageFilter]);

  const openCreateModal = async () => {
    setCreateError('');
    setCreateMeta({ warehouseLocation: 'Processing Unit', notes: '' });
    setCreateOpen(true);
    setSourcesLoading(true);
    try {
      const res = await api.get('/processing/batches/available-sources');
      const sources = res.data.data || [];
      setAvailableSources(sources);
      const initialSelections: Record<string, BatchSelectionItem> = {};
      sources.forEach((s: any) => {
        initialSelections[s.id] = {
          selected: false,
          allocatedQuantity: String(s.currentQuantity),
        };
      });
      setSelections(initialSelections);
    } catch (err) {
      setCreateError(getErrorMessage(err));
    } finally {
      setSourcesLoading(false);
    }
  };

  const toggleSourceSelection = (batch: any) => {
    setSelections((prev) => {
      const current = prev[batch.id] || {
        selected: false,
        allocatedQuantity: String(batch.currentQuantity),
      };
      const nextSelected = !current.selected;
      return {
        ...prev,
        [batch.id]: {
          selected: nextSelected,
          allocatedQuantity: nextSelected
            ? current.allocatedQuantity || String(batch.currentQuantity)
            : current.allocatedQuantity,
        },
      };
    });
  };

  const updateAllocatedQty = (batchId: string, val: string) => {
    setSelections((prev) => ({
      ...prev,
      [batchId]: {
        ...(prev[batchId] || { selected: true, allocatedQuantity: val }),
        selected: true,
        allocatedQuantity: val,
      },
    }));
  };

  const selectedItems = availableSources
    .filter((b) => selections[b.id]?.selected)
    .map((b) => ({
      sourceBatch: b,
      allocatedQuantity: Number(selections[b.id]?.allocatedQuantity) || 0,
    }));

  const totalAvailableFromSelected = selectedItems.reduce(
    (sum, item) => sum + (Number(item.sourceBatch.currentQuantity) || 0),
    0
  );
  const totalCombinedQuantity = selectedItems.reduce(
    (sum, item) => sum + item.allocatedQuantity,
    0
  );

  const hasAllocationError = selectedItems.some(
    (item) =>
      item.allocatedQuantity <= 0 ||
      item.allocatedQuantity > Number(item.sourceBatch.currentQuantity)
  );

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      setCreateError('Please select at least one available inventory batch.');
      return;
    }
    if (hasAllocationError) {
      setCreateError(
        'Each selected batch must have an allocated quantity greater than 0 and not exceeding its available stock.'
      );
      return;
    }

    setSubmitting(true);
    setCreateError('');
    try {
      const res = await api.post('/processing/batches', {
        items: selectedItems.map((i) => ({
          sourceBatchId: i.sourceBatch.id,
          allocatedQuantity: i.allocatedQuantity,
        })),
        warehouseLocation: createMeta.warehouseLocation,
        notes: createMeta.notes,
      });
      const created = res.data.data;
      setSuccess(
        `Processing Batch ${created.batchCode} created (${formatNumber(
          created.totalQuantity
        )} ${created.quantityUnit} combined from ${created.items?.length || 0} source batch(es)).`
      );
      setCreateOpen(false);
      await fetchData();
      setSelectedBatch(created);
    } catch (err) {
      setCreateError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openBatchDetail = async (pbId: string) => {
    setDetailLoading(true);
    setSelectedBatch({ id: pbId });
    try {
      const res = await api.get(`/processing/batches/${pbId}`);
      setSelectedBatch(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
      setSelectedBatch(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openStageModal = (pb: any) => {
    const recordedStages = new Set(
      (pb.processingRecords || []).map((r: any) => r.processingStage)
    );
    const nextStage =
      PROCESSING_STAGES.find((s) => !recordedStages.has(s)) || PROCESSING_STAGES[0];
    const defaultRate = configuredRates[nextStage] ?? 5;
    const defaultQty = Number(pb.currentProcessedQuantity || pb.totalQuantity || 0);
    const calcLabour = defaultQty * Number(defaultRate);

    setStageError('');
    setLabourCostManuallyEdited(false);
    setStageModalBatch(pb);
    setStageForm({
      processingStage: nextStage,
      processingDate: toInputDate(),
      quantity: String(defaultQty),
      maleWorkers: '0',
      femaleWorkers: '0',
      labourRate: String(defaultRate),
      totalLabourCost: String(calcLabour),
      otherExpenses: '0',
      notes: '',
    });
  };

  const handleStageSelectChange = (stage: string) => {
    const rate = configuredRates[stage] ?? Number(stageForm.labourRate || 5);
    const qty = Number(stageForm.quantity) || 0;
    setStageForm((prev) => ({
      ...prev,
      processingStage: stage,
      labourRate: String(rate),
      totalLabourCost: labourCostManuallyEdited
        ? prev.totalLabourCost
        : String(qty * Number(rate)),
    }));
  };

  const handleStageQtyOrRateChange = (field: 'quantity' | 'labourRate', value: string) => {
    setStageForm((prev) => {
      const nextQty = field === 'quantity' ? Number(value) || 0 : Number(prev.quantity) || 0;
      const nextRate =
        field === 'labourRate' ? Number(value) || 0 : Number(prev.labourRate) || 0;
      return {
        ...prev,
        [field]: value,
        ...(labourCostManuallyEdited
          ? {}
          : { totalLabourCost: String(nextQty * nextRate) }),
      };
    });
  };

  const handleRecordStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageModalBatch) return;
    setSubmitting(true);
    setStageError('');
    try {
      const res = await api.post(`/processing/batches/${stageModalBatch.id}/stages`, {
        processingStage: stageForm.processingStage,
        processingDate: stageForm.processingDate,
        quantity: Number(stageForm.quantity),
        maleWorkers: Number(stageForm.maleWorkers || 0),
        femaleWorkers: Number(stageForm.femaleWorkers || 0),
        labourRate: Number(stageForm.labourRate || 0),
        totalLabourCost:
          stageForm.totalLabourCost !== ''
            ? Number(stageForm.totalLabourCost)
            : undefined,
        otherExpenses: Number(stageForm.otherExpenses || 0),
        notes: stageForm.notes,
      });

      const updatedPb = res.data.data?.processingBatch;
      setSuccess(
        `Stage "${stageForm.processingStage}" recorded on ${stageModalBatch.batchCode}.`
      );
      setStageModalBatch(null);
      if (selectedBatch && selectedBatch.id === stageModalBatch.id && updatedPb) {
        setSelectedBatch(updatedPb);
      }
      fetchData();
    } catch (err) {
      setStageError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openCompleteModal = (pb: any) => {
    setCompleteError('');
    setCompleteModalBatch(pb);
    setCompleteForm({
      finalProcessedQuantity: String(pb.currentProcessedQuantity || pb.totalQuantity || ''),
      warehouseLocation: pb.warehouseLocation || 'Processed Warehouse',
      notes: '',
    });
  };

  const handleCompleteBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalBatch) return;
    setSubmitting(true);
    setCompleteError('');
    try {
      const res = await api.post(`/processing/batches/${completeModalBatch.id}/complete`, {
        finalProcessedQuantity: Number(completeForm.finalProcessedQuantity),
        warehouseLocation: completeForm.warehouseLocation,
        notes: completeForm.notes,
      });
      const updatedPb = res.data.data?.processingBatch;
      const outBatch = res.data.data?.outputBatch;
      setSuccess(
        `Processing Batch ${completeModalBatch.batchCode} completed! ${formatNumber(
          outBatch?.currentQuantity
        )} ${outBatch?.quantityUnit} moved to Ready for Sale inventory.`
      );
      setCompleteModalBatch(null);
      if (selectedBatch && selectedBatch.id === completeModalBatch.id && updatedPb) {
        setSelectedBatch(updatedPb);
      }
      fetchData();
    } catch (err) {
      setCompleteError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    if (status === 'COMPLETED') return <Badge variant="success">Completed</Badge>;
    if (status === 'IN_PROGRESS') return <Badge variant="gold">In Progress</Badge>;
    return <Badge variant="neutral">Created</Badge>;
  };

  const activeInProcessingQty = processingBatches
    .filter((pb) => pb.status !== 'COMPLETED')
    .reduce((sum, pb) => sum + (Number(pb.totalQuantity) || 0), 0);

  const completedOutputQty = processingBatches
    .filter((pb) => pb.status === 'COMPLETED')
    .reduce((sum, pb) => sum + (Number(pb.finalProcessedQuantity) || 0), 0);

  const totalProcessingCostAll = processingBatches.reduce(
    (sum, pb) => sum + (Number(pb.totalProcessingExpense) || 0),
    0
  ) +
    legacyRecords.reduce(
      (sum, r) => sum + (Number(r.totalLabourCost) || 0) + (Number(r.otherExpenses) || 0),
      0
    );

  return (
    <AppLayout pageTitle="Processing Management">
      <PageHeader
        title="Combined Tobacco Processing Batches"
        description="Combine multiple farmer purchase batches into unified Processing Batches (e.g., PB-001) and track stage-wise operations through Ready for Sale."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            Create Processing Batch
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && (
        <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Processing Batches"
          value={processingBatches.length}
          subtitle={`${processingBatches.filter((b) => b.status !== 'COMPLETED').length} active • ${
            processingBatches.filter((b) => b.status === 'COMPLETED').length
          } completed`}
          icon={Layers}
          accent="dark"
        />
        <StatCard
          title="Active Stock in Processing"
          value={`${formatNumber(activeInProcessingQty)} Kg`}
          subtitle="Combined raw leaf currently in stages"
          icon={Factory}
          accent="green"
        />
        <StatCard
          title="Completed Output"
          value={`${formatNumber(completedOutputQty)} Kg`}
          subtitle="Moved to Ready for Sale inventory"
          icon={PackageCheck}
          accent="gold"
        />
        <StatCard
          title="Total Processing Expenses"
          value={formatCurrency(totalProcessingCostAll)}
          subtitle="Labour & other stage costs"
          icon={IndianRupee}
          accent="dark"
        />
      </div>

      {/* Stage-wise Expense Breakdown Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {PROCESSING_STAGES.map((stage) => {
          const info = stageSummary[stage] || {
            totalQuantity: 0,
            totalCost: 0,
            recordCount: 0,
          };
          const active = stageFilter === stage;
          return (
            <button
              key={stage}
              onClick={() => setStageFilter(active ? '' : stage)}
              className={`text-left p-3.5 rounded-xl border transition-all ${
                active
                  ? 'bg-[#245C3A] text-white border-[#173F2A] shadow-sm'
                  : 'bg-white text-[#202B24] border-[#E5E9E2] hover:border-[#245C3A]/40'
              }`}
            >
              <p
                className={`text-[11px] font-bold truncate ${
                  active ? 'text-[#D4A84B]' : 'text-[#245C3A]'
                }`}
              >
                {stage}
              </p>
              <p className="text-base font-bold mt-1">{formatCurrency(info.totalCost)}</p>
              <p
                className={`text-[11px] mt-0.5 ${
                  active ? 'text-white/80' : 'text-[#7A857D]'
                }`}
              >
                {formatNumber(info.totalQuantity)} Kg • {info.recordCount} runs
              </p>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filter */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchData()}
              placeholder="Search PB-001, source batch #, or farmer name..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Batch Statuses</option>
            <option value="CREATED">Created</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <Button variant="secondary" onClick={fetchData}>
            Filter
          </Button>
        </div>
      </Card>

      {/* Processing Batch Listing Table */}
      <Card className="overflow-hidden mb-6">
        {loading ? (
          <LoadingState message="Loading Processing Batches..." />
        ) : processingBatches.length === 0 ? (
          <EmptyState
            title="No Processing Batches yet"
            description="Combine one or more farmer purchase batches into a Processing Batch (e.g., PB-001) to record processing stages."
            action={
              <Button onClick={openCreateModal}>
                <Plus className="w-4 h-4" /> Create Processing Batch
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Batch ID</th>
                  <th className="text-left px-4 py-3.5 font-semibold">
                    Source Farmers &amp; Batches
                  </th>
                  <th className="text-right px-4 py-3.5 font-semibold">Combined Qty</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Current Stage</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Processing Cost</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Status</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {processingBatches.map((pb) => (
                  <tr key={pb.id} className="hover:bg-[#F8F7F0]/60 transition-colors">
                    <td className="px-4 py-3.5">
                      <button
                        onClick={() => openBatchDetail(pb.id)}
                        className="font-mono text-sm font-bold text-[#245C3A] hover:underline"
                      >
                        {pb.batchCode}
                      </button>
                      <p className="text-[11px] text-[#7A857D]">{formatDate(pb.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5 max-w-md">
                        {(pb.items || []).map((item: any) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-[#F8F7F0] border border-[#E5E9E2] text-[#202B24]"
                          >
                            <span className="font-mono font-semibold text-[#245C3A]">
                              {item.sourceBatchNumber}
                            </span>
                            <span>• {item.farmerName}</span>
                            <span className="text-[#7A857D]">
                              ({formatNumber(item.allocatedQuantity)} {item.quantityUnit})
                            </span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <p className="font-bold text-[#202B24]">
                        {formatNumber(pb.totalQuantity)} {pb.quantityUnit}
                      </p>
                      {pb.status === 'COMPLETED' && (
                        <p className="text-[11px] text-emerald-700 font-medium">
                          Output: {formatNumber(pb.finalProcessedQuantity)} {pb.quantityUnit}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={pb.status === 'COMPLETED' ? 'success' : 'green'}>
                        {pb.currentStage}
                      </Badge>
                      <p className="text-[11px] text-[#7A857D] mt-0.5">
                        {(pb.processingRecords || []).length} stage log(s)
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#202B24]">
                      {formatCurrency(pb.totalProcessingExpense)}
                    </td>
                    <td className="px-4 py-3.5 text-center">{getStatusBadge(pb.status)}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openBatchDetail(pb.id)}
                          title="View Details & Stage History"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Details
                        </Button>
                        {pb.status !== 'COMPLETED' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => openStageModal(pb)}
                              title="Record Stage"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Stage
                            </Button>
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={() => openCompleteModal(pb)}
                              title="Complete Processing"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Complete
                            </Button>
                          </>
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

      {/* Legacy Individual Batch Records (Preserved Read-Only if any exist) */}
      {legacyRecords.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E9E2] bg-[#F8F7F0]/70">
            <h3 className="text-sm font-bold text-[#202B24]">
              Historical Single-Batch Processing Records ({legacyRecords.length})
            </h3>
            <p className="text-xs text-[#7A857D]">
              Preserved existing records created prior to combined Processing Batches.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Date</th>
                  <th className="text-left px-4 py-3 font-semibold">Batch #</th>
                  <th className="text-left px-4 py-3 font-semibold">Stage</th>
                  <th className="text-right px-4 py-3 font-semibold">Qty</th>
                  <th className="text-right px-4 py-3 font-semibold">Labour Cost</th>
                  <th className="text-right px-4 py-3 font-semibold">Other Exp.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {legacyRecords.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 text-[#7A857D]">{formatDate(r.processingDate)}</td>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">
                      {r.batchNumber}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral">{r.processingStage}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">{formatNumber(r.quantity)} Kg</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatCurrency(r.totalLabourCost)}
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(r.otherExpenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create Processing Batch Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Processing Batch"
        subtitle="Select multiple farmer purchase batches (supports full or partial allocation) to combine for processing."
        size="xl"
      >
        <form onSubmit={handleCreateBatch} className="space-y-5">
          {createError && (
            <AlertBanner
              type="error"
              message={createError}
              onDismiss={() => setCreateError('')}
            />
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
                Available Source Inventory Batches ({availableSources.length})
              </h4>
              {availableSources.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allSelected =
                      selectedItems.length === availableSources.length &&
                      availableSources.length > 0;
                    const next: Record<string, BatchSelectionItem> = {};
                    availableSources.forEach((b) => {
                      next[b.id] = {
                        selected: !allSelected,
                        allocatedQuantity: String(b.currentQuantity),
                      };
                    });
                    setSelections(next);
                  }}
                  className="text-xs font-semibold text-[#245C3A] hover:underline"
                >
                  {selectedItems.length === availableSources.length
                    ? 'Deselect All'
                    : 'Select All Available'}
                </button>
              )}
            </div>

            {sourcesLoading ? (
              <LoadingState message="Loading available farmer inventory batches..." />
            ) : availableSources.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] text-center text-sm text-[#7A857D]">
                No unallocated inventory batches are currently available. Record a tobacco
                purchase first to create source inventory batches.
              </div>
            ) : (
              <div className="border border-[#E5E9E2] rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase sticky top-0 border-b border-[#E5E9E2]">
                    <tr>
                      <th className="px-3 py-2.5 text-center w-10">Pick</th>
                      <th className="px-3 py-2.5 text-left">Batch ID</th>
                      <th className="px-3 py-2.5 text-left">Farmer Name</th>
                      <th className="px-3 py-2.5 text-left">Purchase Date</th>
                      <th className="px-3 py-2.5 text-right">Available Qty</th>
                      <th className="px-3 py-2.5 text-right w-40">Selected Qty (Allocate)</th>
                      <th className="px-3 py-2.5 text-right">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E9E2]">
                    {availableSources.map((b) => {
                      const sel = selections[b.id] || {
                        selected: false,
                        allocatedQuantity: String(b.currentQuantity),
                      };
                      const allocNum = sel.selected ? Number(sel.allocatedQuantity) || 0 : 0;
                      const invalidQty =
                        sel.selected &&
                        (allocNum <= 0 || allocNum > Number(b.currentQuantity));
                      const remainingAfter = Math.max(
                        0,
                        Number(b.currentQuantity) - allocNum
                      );

                      return (
                        <tr
                          key={b.id}
                          className={
                            sel.selected ? 'bg-[#245C3A]/5' : 'hover:bg-[#F8F7F0]/60'
                          }
                        >
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={sel.selected}
                              onChange={() => toggleSourceSelection(b)}
                              className="w-4 h-4 accent-[#245C3A] cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2.5 font-mono font-bold text-[#245C3A]">
                            {b.batchNumber}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#202B24]">
                            {b.farmerName}
                          </td>
                          <td className="px-3 py-2.5 text-[#7A857D]">
                            {formatDate(b.purchaseDate)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold">
                            {formatNumber(b.currentQuantity)} {b.quantityUnit}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              max={b.currentQuantity}
                              disabled={!sel.selected}
                              value={sel.allocatedQuantity}
                              onChange={(e) => updateAllocatedQty(b.id, e.target.value)}
                              className={`w-28 px-2.5 py-1 text-right text-xs border rounded-lg focus:outline-none ${
                                !sel.selected
                                  ? 'bg-[#F8F7F0] text-[#7A857D] border-[#E5E9E2]'
                                  : invalidQty
                                  ? 'bg-red-50 border-red-400 text-red-700'
                                  : 'bg-white border-[#245C3A] text-[#202B24]'
                              }`}
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right font-medium text-[#7A857D]">
                            {formatNumber(remainingAfter)} {b.quantityUnit}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Combined Quantity Summary */}
          <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                Selected Source Batches
              </p>
              <p className="text-lg font-bold text-[#202B24] mt-0.5">
                {selectedItems.length} Batch(es)
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                Available in Selected Batches
              </p>
              <p className="text-lg font-bold text-[#202B24] mt-0.5">
                {formatNumber(totalAvailableFromSelected)} Kg
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-[#245C3A]/10 border border-[#245C3A]/20">
              <p className="text-[11px] uppercase text-[#173F2A] font-bold">
                Total Combined Quantity
              </p>
              <p className="text-xl font-bold text-[#173F2A] mt-0.5">
                {formatNumber(totalCombinedQuantity)} Kg
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Processing Unit / Floor Location"
              value={createMeta.warehouseLocation}
              onChange={(e) =>
                setCreateMeta({ ...createMeta, warehouseLocation: e.target.value })
              }
              placeholder="e.g. Processing Unit A"
            />
            <Input
              label="Batch Notes (Optional)"
              value={createMeta.notes}
              onChange={(e) => setCreateMeta({ ...createMeta, notes: e.target.value })}
              placeholder="Leaf blend notes, target grade..."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E5E9E2]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={selectedItems.length === 0 || hasAllocationError}
            >
              Create Processing Batch
            </Button>
          </div>
        </form>
      </Modal>

      {/* Processing Batch Detail & Stage Progression Modal */}
      <Modal
        isOpen={!!selectedBatch}
        onClose={() => setSelectedBatch(null)}
        title={`Processing Batch — ${selectedBatch?.batchCode || ''}`}
        subtitle={
          selectedBatch?.createdAt
            ? `Created ${formatDate(selectedBatch.createdAt)} • ${
                selectedBatch.warehouseLocation || 'Processing Unit'
              }`
            : ''
        }
        size="xl"
      >
        {detailLoading ? (
          <LoadingState message="Loading Processing Batch details..." />
        ) : selectedBatch ? (
          <div className="space-y-6">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                  Combined Input Qty
                </p>
                <p className="text-lg font-bold text-[#202B24] mt-0.5">
                  {formatNumber(selectedBatch.totalQuantity)} {selectedBatch.quantityUnit}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                  Current / Output Qty
                </p>
                <p className="text-lg font-bold text-[#245C3A] mt-0.5">
                  {formatNumber(
                    selectedBatch.status === 'COMPLETED'
                      ? selectedBatch.finalProcessedQuantity
                      : selectedBatch.currentProcessedQuantity || selectedBatch.totalQuantity
                  )}{' '}
                  {selectedBatch.quantityUnit}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D] font-semibold">
                  Total Processing Cost
                </p>
                <p className="text-lg font-bold text-[#202B24] mt-0.5">
                  {formatCurrency(selectedBatch.totalProcessingExpense)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] flex flex-col justify-center">
                <p className="text-[11px] uppercase text-[#7A857D] font-semibold mb-1">
                  Batch Status
                </p>
                <div>{getStatusBadge(selectedBatch.status)}</div>
              </div>
            </div>

            {/* 6-Stage Visual Progression Bar */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
                  Stage Progression
                </h4>
                {selectedBatch.status !== 'COMPLETED' && (
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => openStageModal(selectedBatch)}>
                      <Plus className="w-3.5 h-3.5" />
                      Record Stage
                    </Button>
                    <Button
                      size="sm"
                      variant="gold"
                      onClick={() => openCompleteModal(selectedBatch)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Complete &amp; Move to Ready for Sale
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {PROCESSING_STAGES.map((stage, idx) => {
                  const done = (selectedBatch.processingRecords || []).some(
                    (r: any) => r.processingStage === stage
                  );
                  const isCurrent = selectedBatch.currentStage === stage;
                  return (
                    <div
                      key={stage}
                      className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                        isCurrent
                          ? 'bg-[#245C3A] text-white border-[#173F2A]'
                          : done
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                          : 'bg-[#F8F7F0] text-[#7A857D] border-[#E5E9E2]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                          isCurrent
                            ? 'bg-[#D4A84B] text-[#173F2A]'
                            : done
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-[#E5E9E2] text-[#7A857D]'
                        }`}
                      >
                        {done ? <Check className="w-3 h-3" /> : idx + 1}
                      </span>
                      <span className="font-semibold truncate">{stage}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Source Farmer Batches Traceability Table */}
            <div>
              <h4 className="text-sm font-bold text-[#202B24] mb-2">
                Source Farmer Purchase Batches ({selectedBatch.items?.length || 0})
              </h4>
              <div className="border border-[#E5E9E2] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                    <tr>
                      <th className="text-left px-3.5 py-2.5">Source Batch ID</th>
                      <th className="text-left px-3.5 py-2.5">Farmer Name</th>
                      <th className="text-left px-3.5 py-2.5">Purchase Date</th>
                      <th className="text-right px-3.5 py-2.5">Available Before</th>
                      <th className="text-right px-3.5 py-2.5">Allocated Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E9E2]">
                    {(selectedBatch.items || []).map((item: any) => (
                      <tr key={item.id}>
                        <td className="px-3.5 py-2.5 font-mono font-bold text-[#245C3A]">
                          {item.sourceBatchNumber}
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-[#202B24]">
                          {item.farmerName}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#7A857D]">
                          {formatDate(item.purchaseDate)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-[#7A857D]">
                          {formatNumber(item.availableBefore)} {item.quantityUnit}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold text-[#202B24]">
                          {formatNumber(item.allocatedQuantity)} {item.quantityUnit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stage-wise Processing Records inside Selected Batch */}
            <div>
              <h4 className="text-sm font-bold text-[#202B24] mb-2">
                Stage-wise Processing Records ({selectedBatch.processingRecords?.length || 0})
              </h4>
              {!selectedBatch.processingRecords ||
              selectedBatch.processingRecords.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] text-center text-xs text-[#7A857D]">
                  No processing stages logged for {selectedBatch.batchCode} yet. Click{' '}
                  <strong>Record Stage</strong> above to log Urikkaradhu or any other stage.
                </div>
              ) : (
                <div className="border border-[#E5E9E2] rounded-xl overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase border-b border-[#E5E9E2]">
                      <tr>
                        <th className="text-left px-3 py-2.5">Date</th>
                        <th className="text-left px-3 py-2.5">Stage</th>
                        <th className="text-right px-3 py-2.5">Qty Processed</th>
                        <th className="text-center px-3 py-2.5">Workers (M / F)</th>
                        <th className="text-right px-3 py-2.5">Rate</th>
                        <th className="text-right px-3 py-2.5">Labour Cost</th>
                        <th className="text-right px-3 py-2.5">Other Exp.</th>
                        <th className="text-left px-3 py-2.5">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {selectedBatch.processingRecords.map((r: any) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {formatDate(r.processingDate)}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant="green">{r.processingStage}</Badge>
                          </td>
                          <td className="px-3 py-2.5 text-right font-medium">
                            {formatNumber(r.quantity)} {selectedBatch.quantityUnit}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3 text-[#7A857D]" />
                              {r.maleWorkers}M / {r.femaleWorkers}F
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(r.labourRate)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold">
                            {formatCurrency(r.totalLabourCost)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[#7A857D]">
                            {formatCurrency(r.otherExpenses)}
                          </td>
                          <td className="px-3 py-2.5 text-[#7A857D] max-w-[160px] truncate">
                            {r.notes || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Record Processing Stage Modal */}
      <Modal
        isOpen={!!stageModalBatch}
        onClose={() => setStageModalBatch(null)}
        title={`Record Stage — ${stageModalBatch?.batchCode || ''}`}
        subtitle={`Combined Processing Batch (${formatNumber(
          stageModalBatch?.totalQuantity
        )} ${stageModalBatch?.quantityUnit || 'Kg'})`}
        size="lg"
      >
        {stageModalBatch && (
          <form onSubmit={handleRecordStage} className="space-y-4">
            {stageError && (
              <AlertBanner
                type="error"
                message={stageError}
                onDismiss={() => setStageError('')}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Processing Stage"
                required
                value={stageForm.processingStage}
                onChange={(e) => handleStageSelectChange(e.target.value)}
                options={PROCESSING_STAGES.map((st) => ({ value: st, label: st }))}
              />
              <Input
                label="Processing Date"
                type="date"
                required
                value={stageForm.processingDate}
                onChange={(e) =>
                  setStageForm({ ...stageForm, processingDate: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label={`Quantity Processed (${stageModalBatch.quantityUnit || 'Kg'})`}
                type="number"
                step="0.01"
                min="0.1"
                required
                value={stageForm.quantity}
                onChange={(e) =>
                  handleStageQtyOrRateChange('quantity', e.target.value)
                }
              />
              <Input
                label="Male Workers"
                type="number"
                min="0"
                value={stageForm.maleWorkers}
                onChange={(e) =>
                  setStageForm({ ...stageForm, maleWorkers: e.target.value })
                }
              />
              <Input
                label="Female Workers"
                type="number"
                min="0"
                value={stageForm.femaleWorkers}
                onChange={(e) =>
                  setStageForm({ ...stageForm, femaleWorkers: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Labour Rate / Unit (₹)"
                type="number"
                step="0.01"
                min="0"
                required
                value={stageForm.labourRate}
                onChange={(e) =>
                  handleStageQtyOrRateChange('labourRate', e.target.value)
                }
              />
              <Input
                label="Labour Cost (₹)"
                type="number"
                step="0.01"
                min="0"
                required
                value={stageForm.totalLabourCost}
                onChange={(e) => {
                  setLabourCostManuallyEdited(true);
                  setStageForm({ ...stageForm, totalLabourCost: e.target.value });
                }}
              />
              <Input
                label="Other Expenses (₹)"
                type="number"
                step="0.01"
                min="0"
                value={stageForm.otherExpenses}
                onChange={(e) =>
                  setStageForm({ ...stageForm, otherExpenses: e.target.value })
                }
              />
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#245C3A]">
                Total Stage Expense (Labour + Other)
              </span>
              <span className="text-xl font-bold text-[#245C3A]">
                {formatCurrency(
                  (Number(stageForm.totalLabourCost) || 0) +
                    (Number(stageForm.otherExpenses) || 0)
                )}
              </span>
            </div>

            <Textarea
              label="Notes"
              value={stageForm.notes}
              onChange={(e) => setStageForm({ ...stageForm, notes: e.target.value })}
              placeholder="Stage supervisor notes, moisture/yield observations..."
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStageModalBatch(null)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Save Processing Stage
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Complete Processing Batch Modal */}
      <Modal
        isOpen={!!completeModalBatch}
        onClose={() => setCompleteModalBatch(null)}
        title={`Complete Processing — ${completeModalBatch?.batchCode || ''}`}
        subtitle="Finalizes processing expenses and adds finished stock to Ready for Sale inventory"
        size="sm"
      >
        {completeModalBatch && (
          <form onSubmit={handleCompleteBatch} className="space-y-4">
            {completeError && (
              <AlertBanner
                type="error"
                message={completeError}
                onDismiss={() => setCompleteError('')}
              />
            )}

            <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Combined Input Qty:</span>
                <strong>
                  {formatNumber(completeModalBatch.totalQuantity)}{' '}
                  {completeModalBatch.quantityUnit}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Total Processing Expenses:</span>
                <strong className="text-[#245C3A]">
                  {formatCurrency(completeModalBatch.totalProcessingExpense)}
                </strong>
              </div>
            </div>

            <Input
              label={`Final Processed Inventory Quantity (${
                completeModalBatch.quantityUnit || 'Kg'
              })`}
              type="number"
              step="0.01"
              min="0.1"
              required
              value={completeForm.finalProcessedQuantity}
              onChange={(e) =>
                setCompleteForm({
                  ...completeForm,
                  finalProcessedQuantity: e.target.value,
                })
              }
              helperText="Accounts for curing/moisture yield before moving to Ready for Sale"
            />

            <Input
              label="Finished Warehouse Location"
              value={completeForm.warehouseLocation}
              onChange={(e) =>
                setCompleteForm({
                  ...completeForm,
                  warehouseLocation: e.target.value,
                })
              }
            />

            <Textarea
              label="Completion Notes (Optional)"
              value={completeForm.notes}
              onChange={(e) =>
                setCompleteForm({ ...completeForm, notes: e.target.value })
              }
              placeholder="Final quality grade, bale count, etc."
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCompleteModalBatch(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gold" loading={submitting}>
                Complete &amp; Update Inventory
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppLayout>
  );
}
