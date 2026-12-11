'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatNumber, formatDate, INVENTORY_STATUSES } from '@/lib/utils';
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
import { Search, Warehouse, ArrowRightLeft, SlidersHorizontal, History, Layers, PackageCheck, Archive, Trash2 } from 'lucide-react';

export default function InventoryPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Status update modal
  const [statusModal, setStatusModal] = useState<any>(null);
  const [newStatus, setNewStatus] = useState('');
  const [warehouseLoc, setWarehouseLoc] = useState('');
  const [statusNotes, setStatusNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Stock adjustment modal
  const [adjustModal, setAdjustModal] = useState<any>(null);
  const [newQuantity, setNewQuantity] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  // History modal
  const [viewing, setViewing] = useState<any>(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Archive / Delete confirmation modal
  const [batchActionModal, setBatchActionModal] = useState<{
    mode: 'delete' | 'archive' | 'blocked';
    batch: any;
    reason: string;
    errorMsg: string;
  } | null>(null);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (showArchived) params.includeArchived = true;
      const [listRes, sumRes] = await Promise.all([
        api.get('/inventory', { params }),
        api.get('/inventory/summary'),
      ]);
      setBatches(listRes.data.data || []);
      setSummary(sumRes.data.data || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [statusFilter, showArchived]);

  const openStatusUpdate = (batch: any) => {
    setStatusModal(batch);
    setNewStatus(batch.processingStatus);
    setWarehouseLoc(batch.warehouseLocation || '');
    setStatusNotes('');
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModal) return;
    setSubmitting(true);
    setError('');
    try {
      await api.patch(`/inventory/${statusModal.id}/status`, {
        newStatus,
        warehouseLocation: warehouseLoc,
        notes: statusNotes,
      });
      setSuccess(`Batch ${statusModal.batchNumber} updated to "${newStatus}".`);
      setStatusModal(null);
      fetchInventory();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openAdjustModal = (batch: any) => {
    setAdjustModal(batch);
    setNewQuantity(String(batch.currentQuantity));
    setAdjustReason('');
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/inventory/${adjustModal.id}/adjust`, {
        newQuantity: Number(newQuantity),
        reason: adjustReason,
      });
      setSuccess(`Batch ${adjustModal.batchNumber} quantity adjusted safely.`);
      setAdjustModal(null);
      fetchInventory();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openHistory = async (id: string) => {
    setViewLoading(true);
    setViewing({});
    try {
      const res = await api.get(`/inventory/${id}`);
      setViewing(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
      setViewing(null);
    } finally {
      setViewLoading(false);
    }
  };

  const openDeleteBatch = (batch: any) => {
    setError('');
    setBatchActionModal({
      mode: batch.hasProcessingRecords ? 'blocked' : 'delete',
      batch,
      reason: 'Archived due to existing processing records',
      errorMsg: batch.hasProcessingRecords
        ? 'This batch has processing records and cannot be deleted. You can archive this batch instead.'
        : '',
    });
  };

  const openArchiveBatch = (batch: any) => {
    setError('');
    setBatchActionModal({
      mode: 'archive',
      batch,
      reason: '',
      errorMsg: '',
    });
  };

  const handleConfirmDeleteBatch = async () => {
    if (!batchActionModal) return;
    setSubmitting(true);
    try {
      await api.delete(`/inventory/${batchActionModal.batch.id}`);
      setSuccess(`Unused batch ${batchActionModal.batch.batchNumber} deleted.`);
      setBatchActionModal(null);
      fetchInventory();
    } catch (err: any) {
      const msg = getErrorMessage(err);
      setError(msg);
      if (err?.response?.status === 409) {
        setBatchActionModal((prev) =>
          prev ? { ...prev, mode: 'blocked', errorMsg: msg } : null
        );
      } else {
        setBatchActionModal((prev) => (prev ? { ...prev, errorMsg: msg } : null));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmArchiveBatch = async () => {
    if (!batchActionModal) return;
    setSubmitting(true);
    try {
      await api.post(`/inventory/${batchActionModal.batch.id}/archive`, {
        reason: batchActionModal.reason || undefined,
      });
      setSuccess(
        `Batch ${batchActionModal.batch.batchNumber} archived safely. Processing history and financial records remain intact.`
      );
      setBatchActionModal(null);
      fetchInventory();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      setBatchActionModal((prev) => (prev ? { ...prev, errorMsg: msg } : null));
    } finally {
      setSubmitting(false);
    }
  };

  const getStageBadgeVariant = (stage: string) => {
    if (stage === 'Ready for Sale') return 'success';
    if (stage === 'Sold') return 'neutral';
    if (stage === 'Purchased' || stage === 'Stored in Warehouse') return 'gold';
    return 'green';
  };

  return (
    <AppLayout pageTitle="Inventory & Warehouse Batches">
      <PageHeader
        title="Tobacco Stock & Batch Lifecycle"
        description="Track every procured batch through warehouse storage, flexible non-linear processing stages, and sales dispatch."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <StatCard title="Total Batches" value={summary.totalBatches} icon={Layers} accent="dark" />
          <StatCard
            title="Total Current Stock"
            value={`${formatNumber(summary.totalCurrentStock)} Kg`}
            subtitle={
              summary.inProcessingStock > 0
                ? `Includes ${formatNumber(summary.inProcessingStock)} Kg in active Processing Batches`
                : 'Warehouse & Ready for Sale'
            }
            icon={Warehouse}
            accent="green"
          />
          <StatCard title="Initial Procured Volume" value={`${formatNumber(summary.totalInitialStock)} Kg`} icon={PackageCheck} accent="gold" />
        </div>
      )}

      {/* Filter Bar */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchInventory()}
              placeholder="Search batch number or farmer..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Lifecycle Stages</option>
            {INVENTORY_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#7A857D] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-[#E5E9E2] text-[#245C3A]"
            />
            Show Archived
          </label>
          <Button variant="secondary" onClick={fetchInventory}>Filter</Button>
        </div>
      </Card>

      {/* Batches Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading warehouse inventory..." />
        ) : batches.length === 0 ? (
          <EmptyState
            title="No inventory batches found"
            description="Record a tobacco purchase to automatically generate your first warehouse batch."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Batch #</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Farmer &amp; Date</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Location</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Initial Qty</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Current Stock</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Processing Stage</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {batches.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5">
                      <span className="font-mono text-xs font-bold text-[#245C3A]">{b.batchNumber}</span>
                      {b.isArchived && (
                        <span className="block mt-1 w-fit text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-semibold">
                          Archived
                        </span>
                      )}
                      {b.isProcessedOutput && (
                        <span className="block mt-1 w-fit text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                          Processed Output
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#202B24]">{b.farmerName}</p>
                      <p className="text-xs text-[#7A857D]">{formatDate(b.purchaseDate)}</p>
                    </td>
                    <td className="px-4 py-3.5 text-[#7A857D]">{b.warehouseLocation || 'Main Warehouse'}</td>
                    <td className="px-4 py-3.5 text-right">{formatNumber(b.initialQuantity)} {b.quantityUnit}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#202B24]">
                      {formatNumber(b.currentQuantity)} {b.quantityUnit}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={getStageBadgeVariant(b.processingStatus)}>{b.processingStatus}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        {!b.isArchived && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => openStatusUpdate(b)} title="Update Stage (Skip Allowed)">
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Stage
                            </Button>
                            <button onClick={() => openAdjustModal(b)} className="p-1.5 rounded-lg text-[#7A857D] hover:bg-[#F8F7F0] hover:text-[#202B24]" title="Adjust Quantity (Drying/Loss)">
                              <SlidersHorizontal className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button onClick={() => openHistory(b.id)} className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10" title="View Batch Audit Timeline">
                          <History className="w-4 h-4" />
                        </button>
                        {!b.isArchived && (
                          <>
                            <button onClick={() => openArchiveBatch(b)} className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50" title="Archive Batch">
                              <Archive className="w-4 h-4" />
                            </button>
                            <button onClick={() => openDeleteBatch(b)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Delete Unused Batch">
                              <Trash2 className="w-4 h-4" />
                            </button>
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

      {/* Update Stage Modal */}
      <Modal
        isOpen={!!statusModal}
        onClose={() => setStatusModal(null)}
        title={`Update Stage — ${statusModal?.batchNumber || ''}`}
        subtitle="Batches can move directly to any stage or skip intermediate stages as required."
        size="sm"
      >
        <form onSubmit={handleStatusUpdate} className="space-y-4">
          <Select
            label="Target Processing Status"
            required
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value)}
            options={INVENTORY_STATUSES.map((s) => ({ value: s, label: s }))}
          />
          <Input
            label="Warehouse Location"
            value={warehouseLoc}
            onChange={(e) => setWarehouseLoc(e.target.value)}
            placeholder="e.g. Warehouse-B Bay 2"
          />
          <Textarea
            label="Transition Notes"
            value={statusNotes}
            onChange={(e) => setStatusNotes(e.target.value)}
            placeholder="Reason for stage change or skipped steps..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setStatusModal(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Update Batch Stage</Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        isOpen={!!adjustModal}
        onClose={() => setAdjustModal(null)}
        title={`Adjust Quantity — ${adjustModal?.batchNumber || ''}`}
        subtitle="Record moisture drying loss or physical audit adjustment (Prevents negative stock)"
        size="sm"
      >
        <form onSubmit={handleAdjustStock} className="space-y-4">
          <div className="p-3 rounded-lg bg-[#F8F7F0] text-xs text-[#7A857D] flex justify-between">
            <span>Current Recorded Stock:</span>
            <strong className="text-[#202B24]">{formatNumber(adjustModal?.currentQuantity)} {adjustModal?.quantityUnit}</strong>
          </div>
          <Input
            label={`New Verified Quantity (${adjustModal?.quantityUnit || 'Kg'})`}
            type="number"
            step="0.01"
            min="0"
            required
            value={newQuantity}
            onChange={(e) => setNewQuantity(e.target.value)}
          />
          <Textarea
            label="Audit Reason"
            required
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
            placeholder="e.g. Moisture loss after curing, physical stock recount..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustModal(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Save Adjustment</Button>
          </div>
        </form>
      </Modal>

      {/* Batch Timeline & History Modal */}
      <Modal
        isOpen={!!viewing}
        onClose={() => setViewing(null)}
        title={`Batch Audit History — ${viewing?.batchNumber || ''}`}
        subtitle={viewing?.farmerName ? `Procured from ${viewing.farmerName} on ${formatDate(viewing.purchaseDate)}` : ''}
        size="lg"
      >
        {viewLoading ? (
          <LoadingState message="Loading batch timeline..." />
        ) : viewing ? (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D]">Initial</p>
                <p className="text-base font-bold text-[#202B24]">{formatNumber(viewing.initialQuantity)} {viewing.quantityUnit}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20">
                <p className="text-[11px] uppercase text-[#245C3A]">Available</p>
                <p className="text-base font-bold text-[#173F2A]">{formatNumber(viewing.currentQuantity)} {viewing.quantityUnit}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D]">Current Stage</p>
                <p className="text-sm font-bold text-[#245C3A] mt-0.5">{viewing.processingStatus}</p>
              </div>
            </div>

            {viewing.processingBatchItems?.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-[#202B24] mb-2">
                  Linked Processing Batches ({viewing.processingBatchItems.length})
                </h4>
                <div className="space-y-2">
                  {viewing.processingBatchItems.map((item: any) => (
                    <div key={item.id} className="p-3 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] text-xs flex justify-between items-center">
                      <div>
                        <span className="font-mono font-bold text-[#245C3A]">
                          {item.processingBatch?.batchCode || 'Processing Batch'}
                        </span>
                        <span className="text-[#7A857D] ml-2">
                          Stage: {item.processingBatch?.currentStage || '-'} ({item.processingBatch?.status || '-'})
                        </span>
                      </div>
                      <span className="font-semibold text-[#202B24]">
                        Allocated: {formatNumber(item.allocatedQuantity)} {item.quantityUnit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="text-sm font-bold text-[#202B24] mb-3">Complete Audit Timeline</h4>
              <div className="space-y-3 border-l-2 border-[#245C3A]/30 pl-4 ml-2">
                {(viewing.batchEvents || []).map((ev: any) => (
                  <div key={ev.id} className="relative bg-[#F8F7F0]/70 p-3 rounded-xl border border-[#E5E9E2]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#245C3A] absolute -left-[22px] top-4 ring-4 ring-white" />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#245C3A]">{ev.eventType.replace(/_/g, ' ')}</span>
                      <span className="text-[11px] text-[#7A857D]">{formatDate(ev.createdAt)}</span>
                    </div>
                    <p className="text-xs text-[#202B24] mt-1">{ev.description}</p>
                    {ev.recordedBy && <p className="text-[10px] text-[#7A857D] mt-1">Recorded by: {ev.recordedBy}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Safe Delete / Archive Batch Confirmation Modal */}
      <Modal
        isOpen={!!batchActionModal}
        onClose={() => setBatchActionModal(null)}
        title={
          batchActionModal?.mode === 'delete'
            ? `Delete Batch — ${batchActionModal?.batch?.batchNumber}`
            : batchActionModal?.mode === 'blocked'
            ? `Cannot Delete — ${batchActionModal?.batch?.batchNumber}`
            : `Archive Batch — ${batchActionModal?.batch?.batchNumber}`
        }
        subtitle={batchActionModal?.batch?.farmerName}
        size="sm"
      >
        {batchActionModal && (
          <div className="space-y-4">
            {batchActionModal.errorMsg && (
              <AlertBanner type="error" message={batchActionModal.errorMsg} />
            )}

            {batchActionModal.mode === 'delete' && (
              <p className="text-sm text-[#202B24]">
                This batch has no processing or sales records and will be permanently deleted. Are you sure?
              </p>
            )}

            {(batchActionModal.mode === 'archive' || batchActionModal.mode === 'blocked') && (
              <>
                <p className="text-sm text-[#202B24]">
                  Archiving hides this batch from new processing allocations and sales while preserving all processing history and financial records.
                </p>
                <Input
                  label="Archive Reason (Optional)"
                  value={batchActionModal.reason}
                  onChange={(e) =>
                    setBatchActionModal({ ...batchActionModal, reason: e.target.value })
                  }
                  placeholder="e.g. Processing completed or cancelled"
                />
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBatchActionModal(null)}
              >
                Cancel
              </Button>
              {batchActionModal.mode === 'delete' ? (
                <Button
                  type="button"
                  variant="danger"
                  loading={submitting}
                  onClick={handleConfirmDeleteBatch}
                >
                  Confirm Delete
                </Button>
              ) : (
                <Button
                  type="button"
                  loading={submitting}
                  onClick={handleConfirmArchiveBatch}
                >
                  <Archive className="w-4 h-4" />
                  {batchActionModal.mode === 'blocked'
                    ? 'Archive This Batch Instead'
                    : 'Confirm Archive'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}

