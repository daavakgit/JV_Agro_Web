'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import { useLanguage } from '@/context/LanguageContext';
import {
  Card,
  PageHeader,
  Button,
  Input,
  Textarea,
  Modal,
  LoadingState,
  EmptyState,
  AlertBanner,
  PaymentStatusBadge,
  StatCard,
} from '@/components/ui';
import {
  Plus,
  Trash2,
  Package,
  IndianRupee,
  Search,
  CheckCircle2,
  Calendar,
  Building2,
  Scale,
  Phone,
  FileText,
  Sparkles,
} from 'lucide-react';

export default function KaruppattiPage() {
  const { t } = useLanguage();
  const prefersReduced = useReducedMotion();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    purchaseDate: toInputDate(),
    supplierName: '',
    supplierPhone: '',
    numberOfMuttai: '',
    ratePerMuttai: '',
    quantity: '',
    amountPaid: '',
    paymentStatus: 'PAID',
    notes: '',
  });

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.supplierName = search;
      if (statusFilter) params.paymentStatus = statusFilter;
      const res = await api.get('/karuppatti', { params });
      setRecords(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [statusFilter]);

  const muttai = Number(form.numberOfMuttai) || 0;
  const rate = Number(form.ratePerMuttai) || 0;
  const totalAmount = muttai * rate;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const paidVal = form.amountPaid !== '' ? Number(form.amountPaid) : totalAmount;
      await api.post('/karuppatti', {
        purchaseDate: form.purchaseDate,
        supplierName: form.supplierName,
        supplierPhone: form.supplierPhone,
        numberOfMuttai: Number(form.numberOfMuttai),
        ratePerMuttai: Number(form.ratePerMuttai),
        quantity: form.quantity ? Number(form.quantity) : undefined,
        amountPaid: paidVal,
        notes: form.notes,
      });
      setSuccess('Karuppatti procurement logged successfully.');
      setFormOpen(false);
      setForm({
        purchaseDate: toInputDate(),
        supplierName: '',
        supplierPhone: '',
        numberOfMuttai: '',
        ratePerMuttai: '',
        quantity: '',
        amountPaid: '',
        paymentStatus: 'PAID',
        notes: '',
      });
      fetchRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async (k: any) => {
    try {
      await api.put(`/karuppatti/${k.id}`, {
        amountPaid: k.totalAmount,
        remainingAmount: 0,
        paymentStatus: 'PAID',
      });
      setSuccess(`Marked ${k.purchaseNumber} as Paid.`);
      fetchRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (k: any) => {
    if (!confirm(`Delete Karuppatti record ${k.purchaseNumber}?`)) return;
    try {
      await api.delete(`/karuppatti/${k.id}`);
      setSuccess('Record deleted.');
      fetchRecords();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const totalMuttai = records.reduce((s, r) => s + (Number(r.numberOfMuttai) || 0), 0);
  const totalSpend = records.reduce((s, r) => s + (Number(r.totalAmount) || 0), 0);
  const totalPending = records.reduce((s, r) => s + (Number(r.remainingAmount) || 0), 0);

  const sectionAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.32, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle={t('karuppatti.pageTitle')}>
      <motion.div {...sectionAnim(0)}>
        <PageHeader
          title={t('karuppatti.title')}
          description={t('karuppatti.description')}
          actions={
            <Button
              onClick={() => setFormOpen(true)}
              className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] hover:from-[#125537] hover:to-[#081F17] shadow-[0_8px_20px_-6px_rgba(23,107,69,0.5)] hover:-translate-y-0.5 px-4 py-2.5"
            >
              <Plus className="w-4 h-4 text-[#F6E6C6]" />
              {t('karuppatti.addPurchase')}
            </Button>
          }
        />
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <motion.div {...sectionAnim(0.05)} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title={t('karuppatti.totalMuttai')}
          value={formatNumber(totalMuttai)}
          numericValue={totalMuttai}
          formatter={(v) => formatNumber(Math.round(v))}
          icon={Package}
          accent="gold"
        />
        <StatCard
          title={t('karuppatti.totalSpent')}
          value={formatCurrency(totalSpend)}
          numericValue={totalSpend}
          formatter={formatCurrency}
          icon={IndianRupee}
          accent="dark"
        />
        <StatCard
          title={t('karuppatti.pendingPayable')}
          value={formatCurrency(totalPending)}
          numericValue={totalPending}
          formatter={formatCurrency}
          icon={IndianRupee}
          accent="red"
        />
      </motion.div>

      {/* Filters */}
      <motion.div {...sectionAnim(0.1)}>
        <Card className="p-4 sm:p-5 mb-6 border-[#E4E7DF] shadow-[0_6px_22px_-8px_rgba(11,43,32,0.08)]">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 group">
              <Search className="w-4 h-4 text-[#6A7870] group-focus-within:text-[#176B45] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchRecords()}
                placeholder={t('karuppatti.supplierName')}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D]/80 focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2.5 text-sm border border-[#E2E4DC] rounded-xl bg-[#FAF9F5] text-[#0B2B20] font-medium focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200 cursor-pointer"
            >
              <option value="">{t('purchases.allPaymentStatus')}</option>
              <option value="PAID">{t('common.paid')}</option>
              <option value="PARTIAL">{t('common.partial')}</option>
              <option value="PENDING">{t('common.pending')}</option>
            </select>
            <Button
              variant="secondary"
              onClick={fetchRecords}
              className="px-5 py-2.5 font-semibold border-[#DFDCD0] hover:border-[#176B45]/40 hover:bg-[#E8EFE9]/60 hover:text-[#0B2B20]"
            >
              {t('common.filter')}
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Table */}
      <motion.div {...sectionAnim(0.15)}>
        <Card className="overflow-hidden rounded-2xl border-[#DFDCD0] bg-white shadow-[0_14px_38px_-14px_rgba(11,43,32,0.14)]">
          {loading ? (
            <LoadingState message={t('karuppatti.loading')} />
          ) : records.length === 0 ? (
            <EmptyState
              title={t('karuppatti.noPurchases')}
              description={t('karuppatti.description')}
              action={
                <Button
                  onClick={() => setFormOpen(true)}
                  className="bg-gradient-to-r from-[#176B45] to-[#0B2B20]"
                >
                  <Plus className="w-4 h-4 text-[#F6E6C6]" /> {t('karuppatti.addPurchase')}
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-[#0B2B20] text-[11px] uppercase tracking-[0.09em] text-[#F7F5EE] border-b-2 border-[#C5A46D]">
                  <tr>
                    <th className="text-left px-5 py-4 font-semibold">{t('purchases.refNo')}</th>
                    <th className="text-left px-5 py-4 font-semibold">{t('common.date')}</th>
                    <th className="text-left px-5 py-4 font-semibold">{t('karuppatti.supplierName')}</th>
                    <th className="text-right px-5 py-4 font-semibold">{t('sales.muttai')}</th>
                    <th className="text-right px-5 py-4 font-semibold">{t('karuppatti.ratePerMuttai')}</th>
                    <th className="text-right px-5 py-4 font-semibold">{t('common.total')}</th>
                    <th className="text-center px-5 py-4 font-semibold">{t('common.status')}</th>
                    <th className="text-center px-5 py-4 font-semibold">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE6] bg-white">
                  {records.map((k, index) => (
                    <motion.tr
                      key={k.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.24,
                        delay: prefersReduced ? 0 : Math.min(index * 0.035, 0.28),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="bg-white even:bg-[#F7F5EE]/55 hover:bg-[#E8EFE9]/60 hover:shadow-[inset_3px_0_0_0_#C5A46D,0_2px_10px_rgba(11,43,32,0.05)] transition-all duration-200 group"
                    >
                      <td className="px-5 py-4 font-mono text-xs font-bold text-[#176B45]">
                        {k.purchaseNumber}
                      </td>
                      <td className="px-5 py-4 text-[#6A7870] whitespace-nowrap">
                        {formatDate(k.purchaseDate)}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-bold text-[#0B2B20] group-hover:text-[#176B45] transition-colors">
                          {k.supplierName}
                        </p>
                        {k.supplierPhone && (
                          <p className="text-xs text-[#6A7870] inline-flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-[#C5A46D]" />
                            {k.supplierPhone}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold tabular-nums text-[#26342D]">
                        {formatNumber(k.numberOfMuttai)}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-[#6A7870]">
                        {formatCurrency(k.ratePerMuttai)}
                      </td>
                      <td className="px-5 py-4 text-right font-bold tabular-nums text-[#0B2B20]">
                        {formatCurrency(k.totalAmount)}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <PaymentStatusBadge status={k.paymentStatus} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {k.paymentStatus !== 'PAID' && (
                            <button
                              onClick={() => handleMarkPaid(k)}
                              className="p-2 rounded-xl bg-[#E8EFE9] text-[#176B45] border border-[#176B45]/15 hover:bg-[#176B45] hover:text-white hover:scale-105 hover:-translate-y-0.5 transition-all duration-200"
                              title="Mark Fully Paid"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(k)}
                            className="p-2 rounded-xl bg-red-50 text-red-600 border border-red-200/80 hover:bg-red-600 hover:text-white hover:scale-105 hover:-translate-y-0.5 transition-all duration-200"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </motion.div>

      {/* Add 3D Luxury Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={t('karuppatti.recordTitle')}
        subtitle="Total Amount = Number of Muttai × Rate Per Muttai"
        variant="luxury3d"
        headerIcon={<Package className="w-5 h-5" />}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.04 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <Input
              label={t('karuppatti.purchaseDate')}
              leftIcon={Calendar}
              type="date"
              required
              value={form.purchaseDate}
              onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
            />
            <Input
              label={t('karuppatti.supplierName')}
              leftIcon={Building2}
              required
              value={form.supplierName}
              onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
              placeholder="e.g. Udangudi Palm Jaggery Traders"
            />
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.08 }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            <Input
              label={t('karuppatti.numberOfMuttai')}
              leftIcon={Package}
              type="number"
              min="1"
              required
              value={form.numberOfMuttai}
              onChange={(e) => setForm({ ...form, numberOfMuttai: e.target.value })}
            />
            <Input
              label={t('karuppatti.ratePerMuttai')}
              leftIcon={IndianRupee}
              type="number"
              step="0.01"
              min="1"
              required
              value={form.ratePerMuttai}
              onChange={(e) => setForm({ ...form, ratePerMuttai: e.target.value })}
            />
            <Input
              label={t('karuppatti.approxWeight')}
              leftIcon={Scale}
              type="number"
              min="0"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              placeholder={t('common.optional')}
            />
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.12 }}
            className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-r from-[#0B2B20] via-[#124A35] to-[#176B45] border border-[#C5A46D]/45 text-white shadow-[0_12px_26px_-10px_rgba(11,43,32,0.45)] flex items-center justify-between gap-4"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 w-36 h-36 rounded-full bg-[#C5A46D]/15 blur-2xl"
            />
            <span className="relative z-10 text-sm font-semibold text-[#E8EFE9] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C5A46D]" />
              {t('karuppatti.calculatedTotal')}
            </span>
            <span className="relative z-10 text-xl sm:text-2xl font-extrabold text-[#F6E6C6] tabular-nums">
              {formatCurrency(totalAmount)}
            </span>
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.16 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <Input
              label={t('karuppatti.amountPaid')}
              leftIcon={IndianRupee}
              type="number"
              min="0"
              max={totalAmount || undefined}
              value={form.amountPaid}
              onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
              placeholder={String(totalAmount)}
            />
            <Input
              label={t('karuppatti.supplierPhone')}
              leftIcon={Phone}
              value={form.supplierPhone}
              onChange={(e) => setForm({ ...form, supplierPhone: e.target.value })}
              placeholder="+91 ..."
            />
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.2 }}
          >
            <Textarea
              label={t('common.notes')}
              leftIcon={FileText}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={t('common.notes')}
            />
          </motion.div>

          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-[#C5A46D]/25">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              className="bg-[#F7F5EE] text-[#26342D] border border-[#C5A46D]/45 hover:bg-[#EFECE0] hover:border-[#C5A46D]/75 hover:-translate-y-0.5 px-5 py-2.5 shadow-sm"
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              loading={submitting}
              className="bg-gradient-to-r from-[#176B45] via-[#135A39] to-[#0B2B20] border border-[#C5A46D]/45 text-white hover:from-[#125537] hover:to-[#081F17] hover:scale-[1.02] hover:-translate-y-0.5 shadow-[0_10px_24px_-6px_rgba(23,107,69,0.52)] hover:shadow-[0_14px_30px_-6px_rgba(197,164,109,0.38)] px-6 py-2.5"
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}

