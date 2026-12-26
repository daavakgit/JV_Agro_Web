'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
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
import { Plus, Search, Eye, Pencil, Trash2, Users, Phone, MapPin, IndianRupee, Leaf, User, Home, FileText } from 'lucide-react';

export default function FarmersPage() {
  const { t } = useLanguage();
  const [farmers, setFarmers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const prefersReduced = useReducedMotion();

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    village: '',
    address: '',
    notes: '',
  });

  // View Details Modal
  const [viewing, setViewing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);

  const fetchFarmers = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (villageFilter) params.village = villageFilter;
      const res = await api.get('/farmers', { params });
      setFarmers(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFarmers();
  }, [villageFilter]);

  const villages = Array.from(new Set(farmers.map((f) => f.village).filter(Boolean)));

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', phone: '', village: '', address: '', notes: '' });
    setFormOpen(true);
  };

  const openEdit = (farmer: any) => {
    setEditing(farmer);
    setForm({
      name: farmer.name || '',
      phone: farmer.phone || '',
      village: farmer.village || '',
      address: farmer.address || '',
      notes: farmer.notes || '',
    });
    setFormOpen(true);
  };

  const openView = async (id: string) => {
    setViewLoading(true);
    setViewing({});
    try {
      const res = await api.get(`/farmers/${id}`);
      setViewing(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
      setViewing(null);
    } finally {
      setViewLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editing) {
        await api.put(`/farmers/${editing.id}`, form);
        setSuccess('Farmer details updated successfully.');
      } else {
        await api.post('/farmers', form);
        setSuccess('Farmer registered successfully.');
      }
      setFormOpen(false);
      fetchFarmers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (farmer: any) => {
    setError('');
    setDeleteTarget(farmer);
  };

  const confirmDeleteFarmer = async () => {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    setError('');
    try {
      await api.delete(`/farmers/${deleteTarget.id}`);
      setSuccess(`Farmer "${deleteTarget.name}" removed.`);
      setDeleteTarget(null);
      fetchFarmers();
    } catch (err) {
      setError(getErrorMessage(err));
      setDeleteTarget(null);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const totalPendingAll = farmers.reduce((s, f) => s + (Number(f.pendingPayment) || 0), 0);
  const totalPurchasedQtyAll = farmers.reduce((s, f) => s + (Number(f.totalPurchaseQuantity) || 0), 0);

  const sectionAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.32, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle={t('farmers.pageTitle')} backdrop="luxury-ivory">
      <motion.div {...sectionAnim(0)}>
        <PageHeader
          title={t('farmers.title')}
          description={t('farmers.description')}
          actions={
            <Button
              onClick={openAdd}
              className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] hover:from-[#125537] hover:to-[#081F17] shadow-[0_8px_20px_-6px_rgba(23,107,69,0.48)] hover:-translate-y-0.5 px-4 py-2.5"
            >
              <Plus className="w-4 h-4 text-[#F6E6C6]" />
              {t('farmers.addFarmer')}
            </Button>
          }
        />
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <motion.div {...sectionAnim(0.05)} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title={t('farmers.registeredFarmers')}
          value={farmers.length}
          numericValue={farmers.length}
          formatter={(v) => formatNumber(Math.round(v))}
          icon={Users}
          accent="green"
        />
        <StatCard
          title={t('farmers.totalSupplied')}
          value={`${formatNumber(totalPurchasedQtyAll)} ${t('common.kg')}`}
          numericValue={totalPurchasedQtyAll}
          formatter={(v) => `${formatNumber(Math.round(v))} ${t('common.kg')}`}
          icon={MapPin}
          accent="gold"
        />
        <StatCard
          title={t('farmers.totalPendingPayables')}
          value={formatCurrency(totalPendingAll)}
          numericValue={totalPendingAll}
          formatter={formatCurrency}
          icon={IndianRupee}
          accent="red"
        />
      </motion.div>

      {/* Filters */}
      <motion.div {...sectionAnim(0.1)}>
        <Card className="p-4 sm:p-5 mb-6 border-[#E4E7DF] bg-white shadow-[0_6px_22px_-8px_rgba(11,43,32,0.08)]">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 group">
              <Search className="w-4 h-4 text-[#6A7870] group-focus-within:text-[#176B45] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchFarmers()}
                placeholder={t('farmers.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF9F5] border border-[#E2E4DC] rounded-xl text-[#0B2B20] placeholder:text-[#7A857D]/80 focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200"
              />
            </div>
            <div className="relative">
              <select
                value={villageFilter}
                onChange={(e) => setVillageFilter(e.target.value)}
                className="w-full sm:w-48 px-3.5 py-2.5 text-sm border border-[#E2E4DC] rounded-xl bg-[#FAF9F5] text-[#0B2B20] font-medium focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all duration-200 cursor-pointer"
              >
                <option value="">{t('farmers.allVillages')}</option>
                {villages.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <Button
              variant="secondary"
              onClick={fetchFarmers}
              className="px-5 py-2.5 font-semibold border-[#DFDCD0] hover:border-[#176B45]/40 hover:bg-[#E8EFE9]/60 hover:text-[#0B2B20]"
            >
              {t('common.search')}
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Table */}
      <motion.div {...sectionAnim(0.15)}>
        <Card className="overflow-hidden rounded-2xl border-[#DFDCD0] bg-white shadow-[0_14px_38px_-14px_rgba(11,43,32,0.14)]">
          {loading ? (
            <LoadingState message={t('farmers.loadingFarmers')} />
          ) : farmers.length === 0 ? (
            <EmptyState
              title={t('farmers.noFarmers')}
              description={t('farmers.noFarmersDesc')}
              action={
                <Button
                  onClick={openAdd}
                  className="bg-gradient-to-r from-[#176B45] to-[#0B2B20]"
                >
                  <Plus className="w-4 h-4 text-[#F6E6C6]" /> {t('farmers.addFarmer')}
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-[#0B2B20] text-[11px] uppercase tracking-[0.09em] text-[#F7F5EE] border-b-2 border-[#C5A46D]">
                  <tr>
                    <th className="text-left px-6 py-4 font-semibold">{t('farmers.farmerName')}</th>
                    <th className="text-left px-6 py-4 font-semibold">{t('farmers.phone')}</th>
                    <th className="text-left px-6 py-4 font-semibold">{t('farmers.village')}</th>
                    <th className="text-right px-6 py-4 font-semibold">{t('farmers.totalQty')}</th>
                    <th className="text-right px-6 py-4 font-semibold">{t('farmers.totalAmount')}</th>
                    <th className="text-right px-6 py-4 font-semibold">{t('common.paid')}</th>
                    <th className="text-right px-6 py-4 font-semibold">{t('farmers.pendingAmount')}</th>
                    <th className="text-center px-6 py-4 font-semibold">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE6] bg-white">
                  {farmers.map((farmer, index) => (
                    <motion.tr
                      key={farmer.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.24,
                        delay: prefersReduced ? 0 : Math.min(index * 0.035, 0.28),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="bg-white even:bg-[#F7F5EE]/60 hover:bg-[#E8EFE9]/60 hover:shadow-[inset_3px_0_0_0_#C5A46D,0_2px_10px_rgba(11,43,32,0.05)] transition-all duration-200 group"
                    >
                      <td className="px-6 py-[18px]">
                        <p className="font-bold text-[#0B2B20] group-hover:text-[#176B45] transition-colors">
                          {farmer.name}
                        </p>
                        <p className="text-xs text-[#6A7870] mt-0.5 font-normal">
                          Reg: {formatDate(farmer.registrationDate)}
                        </p>
                      </td>
                      <td className="px-6 py-[18px] text-[#26342D] whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium">
                          <Phone className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
                          <span>{farmer.phone}</span>
                        </span>
                      </td>
                      <td className="px-6 py-[18px] text-[#26342D] font-medium">
                        {farmer.village}
                      </td>
                      <td className="px-6 py-[18px] text-right font-semibold tabular-nums text-[#26342D] whitespace-nowrap">
                        {formatNumber(farmer.totalPurchaseQuantity)} Kg
                      </td>
                      <td className="px-6 py-[18px] text-right font-bold tabular-nums text-[#0B2B20] whitespace-nowrap">
                        {formatCurrency(farmer.totalPurchaseAmount)}
                      </td>
                      <td className="px-6 py-[18px] text-right text-[#176B45] font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(farmer.totalAmountPaid)}
                      </td>
                      <td className="px-6 py-[18px] text-right font-bold tabular-nums whitespace-nowrap">
                        {farmer.pendingPayment > 0 ? (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-red-50/90 text-red-700 border border-red-200/90 shadow-[0_1px_2px_rgba(185,28,28,0.06)] transition-transform duration-200 group-hover:scale-[1.03]">
                            {formatCurrency(farmer.pendingPayment)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F7F5EE] text-[#6A7870] border border-[#E4E7DF]">
                            ₹0
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-[18px]">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openView(farmer.id)}
                            className="p-2 rounded-xl bg-[#E8EFE9] text-[#176B45] border border-[#176B45]/15 hover:bg-[#176B45] hover:text-white hover:scale-105 hover:-translate-y-0.5 hover:shadow-md active:scale-95 transition-all duration-200 group/btn"
                            title="View Profile & History"
                            aria-label="View Profile & History"
                          >
                            <Eye className="w-4 h-4 transition-transform duration-200 group-hover/btn:scale-110" />
                          </button>
                          <button
                            onClick={() => openEdit(farmer)}
                            className="p-2 rounded-xl bg-[#F7F5EE] text-[#8E6C32] border border-[#C5A46D]/35 hover:bg-[#C5A46D]/25 hover:text-[#0B2B20] hover:scale-105 hover:-translate-y-0.5 hover:shadow-md active:scale-95 transition-all duration-200 group/btn"
                            title="Edit Farmer"
                            aria-label="Edit Farmer"
                          >
                            <Pencil className="w-4 h-4 transition-transform duration-200 group-hover/btn:-rotate-6" />
                          </button>
                          <button
                            onClick={() => handleDelete(farmer)}
                            className="p-2 rounded-xl bg-red-50 text-red-600 border border-red-200/80 hover:bg-red-600 hover:text-white hover:scale-105 hover:-translate-y-0.5 hover:shadow-md active:scale-95 transition-all duration-200 group/btn"
                            title="Delete Farmer"
                            aria-label="Delete Farmer"
                          >
                            <Trash2 className="w-4 h-4 transition-transform duration-200 group-hover/btn:scale-110" />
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

      {/* Add / Edit 3D Luxury Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t('farmers.editFarmer') : t('farmers.registerNewFarmer')}
        subtitle={t('farmers.registerSubtitle')}
        variant="luxury3d"
        headerIcon={<Leaf className="w-5 h-5" />}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: prefersReduced ? 0 : 0.05 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <Input
              label={t('farmers.farmerName')}
              name="name"
              leftIcon={User}
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Muthusamy Gounder"
            />
            <Input
              label={t('farmers.phone')}
              name="phone"
              leftIcon={Phone}
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. +91 98422 11234"
            />
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: prefersReduced ? 0 : 0.09 }}
          >
            <Input
              label={t('farmers.village')}
              name="village"
              leftIcon={MapPin}
              required
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
              placeholder="e.g. Vedasandur"
            />
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: prefersReduced ? 0 : 0.13 }}
          >
            <Input
              label={t('farmers.fullAddress')}
              name="address"
              leftIcon={Home}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder={t('farmers.fullAddress')}
            />
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: prefersReduced ? 0 : 0.17 }}
          >
            <Textarea
              label={t('common.notes')}
              name="notes"
              leftIcon={FileText}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={t('common.notes')}
            />
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: prefersReduced ? 0 : 0.21 }}
            className="flex flex-wrap justify-end gap-3 pt-4 mt-2 border-t border-[#C5A46D]/25"
          >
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
              {editing ? t('farmers.saveChanges') : t('farmers.registerBtn')}
            </Button>
          </motion.div>
        </form>
      </Modal>

      {/* View Farmer Profile & Purchase History Modal */}
      <Modal
        isOpen={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.name || 'Farmer Profile'}
        subtitle={viewing?.village ? `${viewing.village} • ${viewing.phone}` : ''}
        size="lg"
      >
        {viewLoading ? (
          <LoadingState message="Loading farmer history..." />
        ) : viewing ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-[#F7F5EE] border border-[#E4E7DF]">
                <p className="text-[11px] uppercase tracking-wider text-[#6A7870] font-semibold">Total Qty</p>
                <p className="text-lg font-bold text-[#0B2B20] mt-1 tabular-nums">{formatNumber(viewing.totalPurchaseQuantity)} Kg</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F7F5EE] border border-[#E4E7DF]">
                <p className="text-[11px] uppercase tracking-wider text-[#6A7870] font-semibold">Total Amount</p>
                <p className="text-lg font-bold text-[#0B2B20] mt-1 tabular-nums">{formatCurrency(viewing.totalPurchaseAmount)}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#E8EFE9]/75 border border-[#176B45]/20">
                <p className="text-[11px] uppercase tracking-wider text-[#176B45] font-semibold">Total Paid</p>
                <p className="text-lg font-bold text-[#0B2B20] mt-1 tabular-nums">{formatCurrency(viewing.totalAmountPaid)}</p>
              </div>
              <div className="p-4 rounded-xl bg-red-50/85 border border-red-200/80">
                <p className="text-[11px] uppercase tracking-wider text-red-700 font-semibold">Pending Balance</p>
                <p className="text-lg font-bold text-red-800 mt-1 tabular-nums">{formatCurrency(viewing.pendingPayment)}</p>
              </div>
            </div>

            {viewing.address && (
              <div className="text-xs text-[#5C6B62] bg-[#FAF9F5] p-3.5 rounded-xl border border-[#E4E7DF]">
                <span className="font-semibold text-[#0B2B20]">Address:</span> {viewing.address}
                {viewing.notes && <div className="mt-1"><span className="font-semibold text-[#0B2B20]">Notes:</span> {viewing.notes}</div>}
              </div>
            )}

            <div>
              <h4 className="text-sm font-bold text-[#0B2B20] mb-3">Complete Purchase History ({viewing.purchases?.length || 0})</h4>
              {!viewing.purchases || viewing.purchases.length === 0 ? (
                <p className="text-sm text-[#6A7870] py-6 text-center bg-[#F7F5EE] rounded-xl border border-[#E4E7DF]">No purchases recorded for this farmer yet.</p>
              ) : (
                <div className="overflow-x-auto border border-[#E4E7DF] rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F7F5EE] text-[#5C6B62] uppercase tracking-wider border-b border-[#E4E7DF]">
                      <tr>
                        <th className="text-left px-3.5 py-3 font-semibold">Ref #</th>
                        <th className="text-left px-3.5 py-3 font-semibold">Date</th>
                        <th className="text-right px-3.5 py-3 font-semibold">Qty</th>
                        <th className="text-right px-3.5 py-3 font-semibold">Rate</th>
                        <th className="text-right px-3.5 py-3 font-semibold">Total Cost</th>
                        <th className="text-right px-3.5 py-3 font-semibold">Paid</th>
                        <th className="text-center px-3.5 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE6] bg-white">
                      {viewing.purchases.map((p: any) => (
                        <tr key={p.id} className="hover:bg-[#F7F5EE]/70 transition-colors">
                          <td className="px-3.5 py-3 font-mono font-semibold text-[#176B45]">{p.purchaseNumber}</td>
                          <td className="px-3.5 py-3 text-[#6A7870]">{formatDate(p.purchaseDate)}</td>
                          <td className="px-3.5 py-3 text-right tabular-nums">{formatNumber(p.tobaccoQuantity)} {p.quantityUnit}</td>
                          <td className="px-3.5 py-3 text-right tabular-nums">{formatCurrency(p.ratePerUnit)}</td>
                          <td className="px-3.5 py-3 text-right font-semibold tabular-nums text-[#0B2B20]">{formatCurrency(p.purchaseAmount)}</td>
                          <td className="px-3.5 py-3 text-right text-[#176B45] font-medium tabular-nums">{formatCurrency(p.amountPaid)}</td>
                          <td className="px-3.5 py-3 text-center"><PaymentStatusBadge status={p.paymentStatus} /></td>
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

      {/* Confirm Delete Farmer Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleteSubmitting && setDeleteTarget(null)}
        title={t('farmers.deleteFarmer')}
        subtitle={deleteTarget?.name}
        headerIcon={<Trash2 className="w-5 h-5" />}
        size="sm"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[#202B24]">
              {t('farmers.deleteConfirm')} <strong className="text-[#0B2B20]">{deleteTarget.name}</strong>
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={deleteSubmitting}
                onClick={() => setDeleteTarget(null)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deleteSubmitting}
                onClick={confirmDeleteFarmer}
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

