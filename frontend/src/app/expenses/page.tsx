'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, toInputDate } from '@/lib/utils';
import { useActiveBatch } from '@/context/BatchContext';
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
  TablePagination,
} from '@/components/ui';
import { Plus, Search, Trash2, Receipt, IndianRupee, Layers } from 'lucide-react';

const EXPENSES_PAGE_SIZE = 10;

export default function ExpensesPage() {
  const { selectedBatchId, selectedBatch, batchVersion, refreshBatches } = useActiveBatch();
  const { t } = useLanguage();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showAuto, setShowAuto] = useState(true);
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteModal, setDeleteModal] = useState<{
    mode: 'single' | 'bulk';
    expense?: any;
    ids: string[];
  } | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    expenseDate: toInputDate(),
    category: 'Warehouse Expenses',
    amount: '',
    description: '',
    batchId: '',
    relatedBatchNumber: '',
    paymentMethod: 'CASH',
    notes: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = { includeAuto: showAuto };
      if (selectedBatchId) params.batchId = selectedBatchId;
      if (categoryFilter) params.category = categoryFilter;
      if (search) params.search = search;
      const [expRes, setRes, batRes] = await Promise.all([
        api.get('/expenses', { params }),
        api.get('/settings'),
        api.get('/inventory').catch(() => ({ data: { data: [] } })),
      ]);
      const fetchedExpenses = expRes.data.data || [];
      setExpenses(fetchedExpenses);
      setSelectedIds((prev) =>
        prev.filter((id) => fetchedExpenses.some((item: any) => item.id === id))
      );
      setBatches(batRes.data?.data || []);
      const cats = setRes.data.data?.expenseCategories || [
        'Warehouse Expenses',
        'Transportation',
        'Truck Rent',
        'Packaging Material',
        'Electricity & Utilities',
        'Maintenance',
        'Other Expenses',
      ];
      setCategories(cats);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    setExpenses([]);
    setForm((prev) => ({
      ...prev,
      batchId: selectedBatchId || '',
      relatedBatchNumber: selectedBatch?.batchNumber || '',
    }));
    fetchData();
  }, [categoryFilter, showAuto, selectedBatchId, batchVersion]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/expenses', {
        expenseDate: form.expenseDate,
        category: form.category,
        amount: Number(form.amount),
        description: form.description,
        batchId: form.batchId || undefined,
        relatedBatchNumber: form.relatedBatchNumber || undefined,
        paymentMethod: form.paymentMethod,
        notes: form.notes,
      });
      setSuccess('Business expense recorded successfully.');
      setFormOpen(false);
      setForm({
        expenseDate: toInputDate(),
        category: 'Warehouse Expenses',
        amount: '',
        description: '',
        batchId: selectedBatchId || '',
        relatedBatchNumber: selectedBatch?.batchNumber || '',
        paymentMethod: 'CASH',
        notes: '',
      });
      fetchData();
      refreshBatches();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openSingleDeleteModal = (expense: any) => {
    setError('');
    setDeleteModal({
      mode: 'single',
      expense,
      ids: [expense.id],
    });
  };

  const openBulkDeleteModal = () => {
    if (selectedIds.length === 0) return;
    setError('');
    setDeleteModal({
      mode: 'bulk',
      ids: [...selectedIds],
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allSelected = expenses.length > 0 && selectedIds.length === expenses.length;
  const someSelected = selectedIds.length > 0 && selectedIds.length < expenses.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(expenses.map((e) => e.id));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal) return;
    setDeleteSubmitting(true);
    setError('');
    try {
      if (deleteModal.mode === 'single') {
        await api.delete(`/expenses/${deleteModal.ids[0]}`);
        setSuccess(
          `Expense "${deleteModal.expense?.description || deleteModal.expense?.expenseNumber}" deleted.`
        );
      } else {
        const res = await api.post('/expenses/bulk-delete', { ids: deleteModal.ids });
        const count = res.data?.data?.deletedCount ?? deleteModal.ids.length;
        setSuccess(`${count} expense entry(s) deleted from ledger.`);
      }
      setSelectedIds((prev) => prev.filter((id) => !deleteModal.ids.includes(id)));
      setDeleteModal(null);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
      setDeleteModal(null);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const totalDisplayed = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const directOnlyTotal = expenses
    .filter((e) => !e.isAutoGenerated)
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalPages = Math.max(1, Math.ceil(expenses.length / EXPENSES_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedExpenses = expenses.slice(
    (currentPage - 1) * EXPENSES_PAGE_SIZE,
    currentPage * EXPENSES_PAGE_SIZE
  );

  return (
    <AppLayout pageTitle={t('expenses.pageTitle')}>
      <PageHeader
        title={t('expenses.title')}
        description={t('expenses.description')}
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            {t('expenses.addExpense')}
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title={t('expenses.totalExpenses')} value={formatCurrency(totalDisplayed)} icon={IndianRupee} accent="dark" />
        <StatCard title={t('expenses.descriptionLabel')} value={formatCurrency(directOnlyTotal)} icon={Receipt} accent="gold" />
        <StatCard title={t('expenses.expenseEntries')} value={expenses.length} icon={Layers} accent="green" />
      </div>

      {/* Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-3 items-center">
          <div className="relative flex-1 w-full">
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
              placeholder={t('expenses.searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full md:w-auto px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">{t('processing.allCategories')}</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs font-medium text-[#202B24] whitespace-nowrap cursor-pointer px-2">
            <input
              type="checkbox"
              checked={showAuto}
              onChange={(e) => setShowAuto(e.target.checked)}
              className="w-4 h-4 accent-[#245C3A]"
            />
            {t('expenses.showAutoGenerated')}
          </label>
              <Button
                variant="secondary"
                onClick={() => {
                  setPage(1);
                  fetchData();
                }}
              >
                {t('common.filter')}
              </Button>
        </div>
      </Card>

      {/* Expenses Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message={t('expenses.loadingExpenses')} />
        ) : expenses.length === 0 ? (
          <EmptyState
            title={t('expenses.noExpenses')}
            description={t('expenses.description')}
            action={<Button onClick={() => setFormOpen(true)}><Plus className="w-4 h-4" /> {t('expenses.addExpense')}</Button>}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#F8F7F0]/80 border-b border-[#E5E9E2]">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#202B24] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected;
                  }}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 accent-[#245C3A] rounded cursor-pointer"
                  aria-label={t('expenses.selectAll')}
                />
                <span>
                  {selectedIds.length > 0
                    ? `${selectedIds.length} / ${expenses.length}`
                    : `${t('expenses.selectAll')} (${expenses.length})`}
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                {selectedIds.length > 0 && selectedIds.length < expenses.length && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setSelectedIds(expenses.map((e) => e.id))}
                  >
                    {t('expenses.selectAll')} ({expenses.length})
                  </Button>
                )}
                {selectedIds.length > 0 && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setSelectedIds([])}
                    >
                      {t('common.reset')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      onClick={openBulkDeleteModal}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t('expenses.deleteSelected', { count: selectedIds.length })}
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                  <tr>
                    <th className="w-10 px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someSelected;
                        }}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 accent-[#245C3A] rounded cursor-pointer"
                        aria-label={t('expenses.selectAll')}
                      />
                    </th>
                    <th className="text-left px-4 py-3.5 font-semibold">{t('purchases.refNo')}</th>
                    <th className="text-left px-4 py-3.5 font-semibold">{t('common.date')}</th>
                    <th className="text-left px-4 py-3.5 font-semibold">{t('expenses.category')}</th>
                    <th className="text-left px-4 py-3.5 font-semibold">{t('expenses.descriptionLabel')}</th>
                    <th className="text-left px-4 py-3.5 font-semibold">{t('common.status')}</th>
                    <th className="text-right px-4 py-3.5 font-semibold">{t('common.amount')}</th>
                    <th className="text-center px-4 py-3.5 font-semibold">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody
                  key={`expenses-page-${currentPage}`}
                  className={`divide-y divide-[#E5E9E2] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedExpenses.map((e, idx) => {
                    const isChecked = selectedIds.includes(e.id);
                    return (
                    <tr
                      key={e.id}
                      style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                      className={`jv-stagger-row transition-colors ${
                        isChecked ? 'bg-[#E8EFE9]/60' : 'hover:bg-[#F8F7F0]/60'
                      }`}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(e.id)}
                          className="w-4 h-4 accent-[#245C3A] rounded cursor-pointer"
                          aria-label={`Select expense ${e.expenseNumber}`}
                        />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">{e.expenseNumber}</td>
                      <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">{formatDate(e.expenseDate)}</td>
                      <td className="px-4 py-3.5"><Badge variant="green">{e.category}</Badge></td>
                      <td className="px-4 py-3.5 text-[#202B24]">
                        <p className="font-medium">{e.description}</p>
                        {e.relatedBatchNumber && (
                          <span className="text-[11px] font-mono text-[#7A857D]">Batch: {e.relatedBatchNumber}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {e.isAutoGenerated ? (
                          <Badge variant="gold">Auto ({e.sourceModule})</Badge>
                        ) : (
                          <Badge variant="neutral">Direct Entry</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-[#202B24]">{formatCurrency(e.amount)}</td>
                      <td className="px-4 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => openSingleDeleteModal(e)}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                          title="Delete Expense"
                          aria-label={`Delete expense ${e.expenseNumber}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination
              currentPage={currentPage}
              totalItems={expenses.length}
              pageSize={EXPENSES_PAGE_SIZE}
              itemLabel="expenses"
              onPageChange={(nextPage, direction) => {
                setPageDirection(direction);
                setPage(nextPage);
              }}
            />
          </>
        )}
      </Card>

      {/* Add Direct Expense Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={t('expenses.recordExpense')}
        subtitle={t('expenses.description')}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('expenses.expenseDate')}
              type="date"
              required
              value={form.expenseDate}
              onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
            />
            <Select
              label={t('expenses.category')}
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={categories
                .filter(
                  (c) =>
                    !['Farmer Purchases', 'Processing Labour', 'Worker Salaries', 'Karuppatti Purchases'].includes(c)
                )
                .map((c) => ({ value: c, label: c }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={`${t('common.amount')} (₹)`}
              type="number"
              step="0.01"
              min="1"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <Select
              label={t('salaries.paymentMethod')}
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              options={[
                { value: 'CASH', label: t('common.cash') },
                { value: 'UPI', label: t('common.upi') },
                { value: 'BANK_TRANSFER', label: t('common.bankTransfer') },
                { value: 'CHEQUE', label: t('common.cheque') },
              ]}
            />
          </div>

          <Input
            label={t('expenses.descriptionLabel')}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder={t('expenses.descriptionLabel')}
          />

          <Select
            label={t('expenses.relatedBatch')}
            value={form.batchId}
            onChange={(e) => {
              const selected = batches.find((b) => b.id === e.target.value);
              setForm({
                ...form,
                batchId: e.target.value,
                relatedBatchNumber: selected ? selected.batchNumber : '',
              });
            }}
            options={[
              { value: '', label: `-- ${t('common.allBatches')} --` },
              ...batches.map((b) => ({
                value: b.id,
                label: `${b.batchNumber} • ${b.farmerName}${b.isCompleted ? ` (${t('common.completed')})` : ''}`,
              })),
            ]}
          />

          <Textarea
            label={t('common.notes')}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>{t('common.cancel')}</Button>
            <Button type="submit" loading={submitting}>{t('common.save')}</Button>
          </div>
        </form>
      </Modal>
      {/* Confirm Single / Bulk Delete Modal */}
      <Modal
        isOpen={!!deleteModal}
        onClose={() => !deleteSubmitting && setDeleteModal(null)}
        title={
          deleteModal?.mode === 'bulk'
            ? t('expenses.deleteSelectedTitle')
            : `${t('expenses.deleteExpenseTitle')} — ${deleteModal?.expense?.expenseNumber || ''}`
        }
        subtitle={
          deleteModal?.mode === 'bulk'
            ? 'Bulk removal from Business Expense Ledger'
            : deleteModal?.expense?.category
        }
        headerIcon={<Trash2 className="w-5 h-5" />}
        size="sm"
      >
        {deleteModal && (
          <div className="space-y-4">
            {deleteModal.mode === 'single' ? (
              <div className="space-y-2.5 text-sm text-[#202B24]">
                <p>
                  Are you sure you want to permanently delete{' '}
                  <span className="font-semibold">{deleteModal.expense?.description}</span> (
                  <span className="font-bold">
                    {formatCurrency(deleteModal.expense?.amount || 0)}
                  </span>
                  )?
                </p>
                {deleteModal.expense?.isAutoGenerated && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    Note: This entry was auto-synced from {deleteModal.expense.sourceModule}. Deleting it removes it from the expense ledger.
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 text-sm text-[#202B24]">
                <p>
                  Are you sure you want to permanently delete{' '}
                  <span className="font-bold">{deleteModal.ids.length} selected expense(s)</span>{' '}
                  totaling{' '}
                  <span className="font-bold">
                    {formatCurrency(
                      expenses
                        .filter((e) => deleteModal.ids.includes(e.id))
                        .reduce((s, e) => s + (Number(e.amount) || 0), 0)
                    )}
                  </span>
                  ?
                </p>
                {expenses.some(
                  (e) => deleteModal.ids.includes(e.id) && e.isAutoGenerated
                ) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    Note: Some selected entries are auto-synced module expenses. Deleting them will remove those ledger entries.
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={deleteSubmitting}
                onClick={() => setDeleteModal(null)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deleteSubmitting}
                onClick={handleConfirmDelete}
              >
                {t('common.delete')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}

