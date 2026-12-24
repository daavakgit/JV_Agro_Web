'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, INVENTORY_STATUSES } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useActiveBatch } from '@/context/BatchContext';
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
import { Search, Warehouse, ArrowRightLeft, SlidersHorizontal, History, Layers, PackageCheck, Archive, Trash2, CheckCircle2 } from 'lucide-react';

const INVENTORY_PAGE_SIZE = 10;

export default function InventoryPage() {
  const { isAdmin } = useAuth();
  const { selectedBatchId, batchVersion, refreshBatches } = useActiveBatch();
  const prefersReduced = useReducedMotion();
  const [batches, setBatches] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');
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

  // Archive / Delete / Complete confirmation modal
  const [batchActionModal, setBatchActionModal] = useState<{
    mode: 'delete' | 'archive' | 'blocked';
    batch: any;
    reason: string;
    errorMsg: string;
  } | null>(null);
  const [completeModalBatch, setCompleteModalBatch] = useState<any>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [completeError, setCompleteError] = useState('');

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (selectedBatchId) params.batchId = selectedBatchId;
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (showArchived) params.includeArchived = true;
      const [listRes, sumRes] = await Promise.all([
        api.get('/inventory', { params }),
        api.get('/inventory/summary', { params: selectedBatchId ? { batchId: selectedBatchId } : undefined }),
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
    setPage(1);
    setBatches([]);
    setSummary(null);
    fetchInventory();
  }, [statusFilter, showArchived, selectedBatchId, batchVersion]);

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
      refreshBatches();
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
      mode: 'delete',
      batch,
      reason: 'Archived due to existing processing records',
      errorMsg: '',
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
      await api.delete(`/inventory/${batchActionModal.batch.id}?force=true`);
      setSuccess(`Batch ${batchActionModal.batch.batchNumber} deleted permanently.`);
      setBatchActionModal(null);
      fetchInventory();
      refreshBatches();
    } catch (err: any) {
      const msg = getErrorMessage(err);
      setError(msg);
      setBatchActionModal((prev) => (prev ? { ...prev, errorMsg: msg } : null));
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

  const openCompleteBatchModal = (batch: any) => {
    setCompleteError('');
    setCompletionNotes('');
    setCompleteModalBatch(batch);
  };

  const handleConfirmCompleteBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalBatch || !isAdmin) return;
    setSubmitting(true);
    setCompleteError('');
    try {
      await api.post(`/inventory/${completeModalBatch.id}/complete`, {
        completionNotes: completionNotes.trim() || undefined,
      });
      setSuccess(
        `Batch ${completeModalBatch.batchNumber} has been manually marked as Complete.`
      );
      setCompleteModalBatch(null);
      fetchInventory();
    } catch (err) {
      setCompleteError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const getStageBadgeVariant = (stage: string) => {
    if (stage === 'Completed' || stage === 'Ready for Sale') return 'success';
    if (stage === 'Sold') return 'neutral';
    if (stage === 'Purchased' || stage === 'Stored in Warehouse') return 'gold';
    return 'green';
  };

  const totalPages = Math.max(1, Math.ceil(batches.length / INVENTORY_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedBatches = batches.slice(
    (currentPage - 1) * INVENTORY_PAGE_SIZE,
    currentPage * INVENTORY_PAGE_SIZE
  );

  const card3dAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 14, rotateX: 6 },
          animate: { opacity: 1, y: 0, rotateX: 0 },
          whileHover: { y: -5, rotateX: 2.5, scale: 1.015 },
          transition: { duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle="Inventory & Warehouse Batches" backdrop="luxury-ivory">
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <PageHeader
          title="Tobacco Stock & Batch Lifecycle"
          description="Track every procured batch through warehouse storage, flexible non-linear processing stages, and sales dispatch."
        />
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {summary && (
        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6"
          style={{ perspective: '1000px' }}
        >
          <motion.div {...card3dAnim(0.03)} style={{ transformStyle: 'preserve-3d' }}>
            <StatCard
              title="Total Batches"
              value={summary.totalBatches}
              numericValue={Number(summary.totalBatches) || 0}
              formatter={(v) => formatNumber(Math.round(v))}
              subtitle="Active warehouse stock lots"
              icon={Layers}
              accent="dark"
              variant="deep-emerald"
              showSparkline
            />
          </motion.div>
          <motion.div {...card3dAnim(0.08)} style={{ transformStyle: 'preserve-3d' }}>
            <StatCard
              title="Total Current Stock"
              value={`${formatNumber(summary.totalCurrentStock)} Kg`}
              numericValue={Number(summary.totalCurrentStock) || 0}
              formatter={(v) => `${formatNumber(Math.round(v))} Kg`}
              subtitle={
                summary.inProcessingStock > 0
                  ? `Includes ${formatNumber(summary.inProcessingStock)} Kg in active Processing Batches`
                  : 'Warehouse & Ready for Sale'
              }
              icon={Warehouse}
              accent="green"
              variant="emerald"
              showSparkline
            />
          </motion.div>
          <motion.div {...card3dAnim(0.13)} style={{ transformStyle: 'preserve-3d' }}>
            <StatCard
              title="Initial Procured Volume"
              value={`${formatNumber(summary.totalInitialStock)} Kg`}
              numericValue={Number(summary.totalInitialStock) || 0}
              formatter={(v) => `${formatNumber(Math.round(v))} Kg`}
              subtitle="Total procured leaf input"
              icon={PackageCheck}
              accent="gold"
              variant="gold"
              showSparkline
            />
          </motion.div>
        </div>
      )}

      {/* Filter Bar */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.14 }}
      >
        <Card className="p-4 mb-6 border-[#DFDCD0] bg-white/95 shadow-[0_12px_28px_-14px_rgba(11,43,32,0.16)]">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6A7870] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setPage(1);
                    fetchInventory();
                  }
                }}
                placeholder="Search batch number or farmer..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2 text-sm border border-[#DFDCD0] rounded-xl bg-white text-[#0B2B20] font-medium focus:outline-none focus:border-[#176B45]"
            >
              <option value="">All Lifecycle Stages</option>
              {INVENTORY_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C6B62] cursor-pointer px-2 select-none">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="w-4 h-4 rounded border-[#DFDCD0] accent-[#176B45]"
              />
              Show Archived
            </label>
            <Button
              variant="secondary"
              onClick={() => {
                setPage(1);
                fetchInventory();
              }}
            >
              Filter
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Batches Table with 10-per-page Animated Pagination */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.18 }}
      >
        <Card className="overflow-hidden border-[#DFDCD0] shadow-[0_14px_34px_-14px_rgba(11,43,32,0.18)]">
          {loading ? (
            <LoadingState message="Loading warehouse inventory..." />
          ) : batches.length === 0 ? (
            <EmptyState
              title="No inventory batches found"
              description="Record a tobacco purchase to automatically generate your first warehouse batch."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gradient-to-r from-[#0B2B20] to-[#124A35] text-xs uppercase tracking-wider text-[#F7F5EE] border-b-2 border-[#C5A46D]">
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
                  <tbody
                    key={`inventory-page-${currentPage}`}
                    className={`divide-y divide-[#EAECE6] bg-white ${
                      pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                    }`}
                  >
                    {paginatedBatches.map((b, idx) => (
                      <tr
                        key={b.id}
                        style={{ '--row-delay': `${idx * 24}ms` } as React.CSSProperties}
                        className="jv-stagger-row even:bg-[#F7F5EE]/45 hover:bg-[#E8EFE9]/55 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <span className="font-mono text-xs font-bold text-[#176B45] whitespace-nowrap">{b.batchNumber}</span>
                          {b.isCompleted && (
                            <span className="block mt-1 w-fit text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                              Completed
                            </span>
                          )}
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
                          <p className="font-semibold text-[#0B2B20]">{b.farmerName}</p>
                          <p className="text-xs text-[#6A7870]">
                            {formatDate(b.purchaseDate)}
                            {Number(b.purchaseCount) > 0 ? ` • ${b.purchaseCount} purchase(s)` : ''}
                            {Number(b.salesCount) > 0 ? ` • ${b.salesCount} sale(s)` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-[#5C6B62] whitespace-nowrap">{b.warehouseLocation || 'Main Warehouse'}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-[#26342D] whitespace-nowrap">{formatNumber(b.initialQuantity)} {b.quantityUnit}</td>
                        <td className="px-4 py-3.5 text-right font-bold tabular-nums text-[#0B2B20] whitespace-nowrap">
                          {formatNumber(b.currentQuantity)} {b.quantityUnit}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Badge variant={getStageBadgeVariant(b.processingStatus)}>{b.processingStatus}</Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center gap-1.5">
                            {!b.isArchived && !b.isCompleted && (
                              <>
                                <Button size="sm" variant="outline" onClick={() => openStatusUpdate(b)} title="Update Stage (Skip Allowed)">
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                  Stage
                                </Button>
                                <button onClick={() => openAdjustModal(b)} className="p-1.5 rounded-lg text-[#5C6B62] hover:bg-[#F7F5EE] hover:text-[#0B2B20] transition-colors" title="Adjust Quantity (Drying/Loss)">
                                  <SlidersHorizontal className="w-4 h-4" />
                                </button>
                                {isAdmin && (
                                  <Button
                                    size="sm"
                                    variant="gold"
                                    onClick={() => openCompleteBatchModal(b)}
                                    title="Mark Batch as Complete (Admin Only)"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Mark Complete
                                  </Button>
                                )}
                              </>
                            )}
                            <button onClick={() => openHistory(b.id)} className="p-1.5 rounded-lg text-[#176B45] hover:bg-[#E8EFE9] transition-colors" title="View Batch Audit Timeline">
                              <History className="w-4 h-4" />
                            </button>
                            {!b.isArchived && (
                              <button onClick={() => openArchiveBatch(b)} className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 transition-colors" title="Archive Batch">
                                <Archive className="w-4 h-4" />
                              </button>
                            )}
                            <button onClick={() => openDeleteBatch(b)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors" title={b.isArchived ? 'Delete Archived Batch' : 'Delete Batch'}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <TablePagination
                currentPage={currentPage}
                totalItems={batches.length}
                pageSize={INVENTORY_PAGE_SIZE}
                itemLabel="batches"
                onPageChange={(nextPage, direction) => {
                  setPageDirection(direction);
                  setPage(nextPage);
                }}
              />
            </>
          )}
        </Card>
      </motion.div>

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

            {viewing.linkedPurchases?.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-[#202B24] mb-2">
                  Linked Farmer Purchases ({viewing.linkedPurchases.length})
                </h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {viewing.linkedPurchases.map((p: any) => (
                    <div key={p.id} className="p-2.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] text-xs flex justify-between items-center">
                      <div>
                        <span className="font-mono font-bold text-[#245C3A]">{p.purchaseNumber}</span>
                        <span className="ml-2 font-medium text-[#202B24]">{p.farmerName}</span>
                      </div>
                      <span className="font-semibold text-[#202B24]">
                        {formatNumber(p.tobaccoQuantity)} {p.quantityUnit} • {formatCurrency(p.purchaseAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {viewing.workLogs?.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-[#202B24] mb-2">
                  Linked Processing Work Logs ({viewing.workLogs.length})
                </h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {viewing.workLogs.map((wl: any) => (
                    <div key={wl.id} className="p-2.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] text-xs flex justify-between items-center">
                      <div>
                        <span className="font-semibold text-[#245C3A]">{wl.workType}</span>
                        <span className="ml-2 text-[#7A857D]">{wl.workerName} • {formatDate(wl.date)}</span>
                      </div>
                      <span className="font-bold text-[#202B24]">
                        {formatNumber(wl.unitsCount)} units • {formatCurrency(wl.totalEarnings)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {viewing.sales?.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-[#202B24] mb-2">
                  Linked Sales Invoices ({viewing.sales.length})
                </h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {viewing.sales.map((sl: any) => (
                    <div key={sl.id} className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs flex justify-between items-center">
                      <div>
                        <span className="font-mono font-bold text-emerald-800">{sl.invoiceNumber}</span>
                        <span className="ml-2 font-medium text-[#202B24]">{sl.customerName}</span>
                      </div>
                      <span className="font-bold text-emerald-800">
                        {formatNumber(sl.quantitySold)} {sl.quantityUnit} • {formatCurrency(sl.totalSaleAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
              <div className="space-y-3">
                <p className="text-sm text-[#202B24]">
                  This {batchActionModal.batch?.isArchived ? 'archived ' : ''}inventory batch will be permanently deleted. Are you sure?
                </p>
                {(batchActionModal.batch?.hasProcessingRecords || batchActionModal.batch?.hasSales) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    Note: This batch has linked processing or sales records. Deleting it will remove the batch from inventory while keeping historical records detached, or you can Archive Instead.
                  </div>
                )}
              </div>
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
                <>
                  {!batchActionModal.batch?.isArchived &&
                    (batchActionModal.batch?.hasProcessingRecords ||
                      batchActionModal.batch?.hasSales) && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                          setBatchActionModal({
                            ...batchActionModal,
                            mode: 'archive',
                            errorMsg: '',
                          })
                        }
                      >
                        <Archive className="w-4 h-4" />
                        Archive Instead
                      </Button>
                    )}
                  <Button
                    type="button"
                    variant="danger"
                    loading={submitting}
                    onClick={handleConfirmDeleteBatch}
                  >
                    Confirm Delete
                  </Button>
                </>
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

      {/* Admin Confirmation Modal: Mark Batch as Complete */}
      <Modal
        isOpen={!!completeModalBatch}
        onClose={() => setCompleteModalBatch(null)}
        title={`Mark Batch Complete — ${completeModalBatch?.batchNumber || ''}`}
        subtitle="Only authorized Admin can manually close a batch after verifying procurement, processing, and sales."
        headerIcon={<CheckCircle2 className="w-5 h-5" />}
        size="sm"
      >
        {completeModalBatch && (
          <form onSubmit={handleConfirmCompleteBatch} className="space-y-4">
            {completeError && (
              <AlertBanner type="error" message={completeError} onDismiss={() => setCompleteError('')} />
            )}

            <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2] space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Farmers / Sources:</span>
                <strong className="text-[#202B24]">{completeModalBatch.farmerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Initial / Remaining Stock:</span>
                <strong className="text-[#202B24]">
                  {formatNumber(completeModalBatch.initialQuantity)} / {formatNumber(completeModalBatch.currentQuantity)} {completeModalBatch.quantityUnit}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7A857D]">Linked Sales / Work Logs:</span>
                <strong className="text-[#245C3A]">
                  {completeModalBatch.salesCount || 0} sales • {completeModalBatch.workLogsCount || 0} logs
                </strong>
              </div>
            </div>

            <p className="text-xs text-[#5C6B62]">
              Completing a batch locks it from new purchases, processing logs, and sales while preserving full history across all reports.
            </p>

            <Textarea
              label="Completion Remarks (Optional)"
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
              placeholder="e.g. Final reconciliation verified and closed by Managing Director"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E2]">
              <Button type="button" variant="secondary" onClick={() => setCompleteModalBatch(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                <CheckCircle2 className="w-4 h-4" />
                Confirm &amp; Mark Complete
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppLayout>
  );
}

