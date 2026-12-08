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
  Textarea,
  Modal,
  LoadingState,
  EmptyState,
  AlertBanner,
  PaymentStatusBadge,
  StatCard,
} from '@/components/ui';
import { Plus, Search, Eye, Pencil, Trash2, Users, Phone, MapPin, IndianRupee } from 'lucide-react';

export default function FarmersPage() {
  const [farmers, setFarmers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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

  const handleDelete = async (farmer: any) => {
    if (!confirm(`Delete farmer "${farmer.name}"? This action cannot be undone.`)) return;
    try {
      await api.delete(`/farmers/${farmer.id}`);
      setSuccess(`Farmer "${farmer.name}" removed.`);
      fetchFarmers();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const totalPendingAll = farmers.reduce((s, f) => s + (Number(f.pendingPayment) || 0), 0);
  const totalPurchasedQtyAll = farmers.reduce((s, f) => s + (Number(f.totalPurchaseQuantity) || 0), 0);

  return (
    <AppLayout pageTitle="Farmer Management">
      <PageHeader
        title="Farmer Directory & Procurement Ledgers"
        description="Manage tobacco growers, contact records, total procurement volume, and pending settlements."
        actions={
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Add Farmer
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Registered Farmers" value={farmers.length} icon={Users} accent="green" />
        <StatCard title="Total Tobacco Supplied" value={`${formatNumber(totalPurchasedQtyAll)} Kg`} icon={MapPin} accent="gold" />
        <StatCard title="Total Pending Payables" value={formatCurrency(totalPendingAll)} icon={IndianRupee} accent="red" />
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
              onKeyDown={(e) => e.key === 'Enter' && fetchFarmers()}
              placeholder="Search by farmer name, phone, or village..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24] focus:outline-none focus:border-[#245C3A]"
          >
            <option value="">All Villages</option>
            {villages.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
          <Button variant="secondary" onClick={fetchFarmers}>Search</Button>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading farmer directory..." />
        ) : farmers.length === 0 ? (
          <EmptyState
            title="No farmers found"
            description="Register your first tobacco farmer to start recording purchases."
            action={<Button onClick={openAdd}><Plus className="w-4 h-4" /> Add Farmer</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-5 py-3.5 font-semibold">Farmer Name</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Phone</th>
                  <th className="text-left px-5 py-3.5 font-semibold">Village</th>
                  <th className="text-right px-5 py-3.5 font-semibold">Total Qty</th>
                  <th className="text-right px-5 py-3.5 font-semibold">Total Amount</th>
                  <th className="text-right px-5 py-3.5 font-semibold">Paid</th>
                  <th className="text-right px-5 py-3.5 font-semibold">Pending</th>
                  <th className="text-center px-5 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {farmers.map((farmer) => (
                  <tr key={farmer.id} className="hover:bg-[#F8F7F0]/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#202B24]">{farmer.name}</p>
                      <p className="text-xs text-[#7A857D]">Reg: {formatDate(farmer.registrationDate)}</p>
                    </td>
                    <td className="px-5 py-3.5 text-[#202B24] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#7A857D]" /> {farmer.phone}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-[#202B24]">{farmer.village}</td>
                    <td className="px-5 py-3.5 text-right font-medium">{formatNumber(farmer.totalPurchaseQuantity)} Kg</td>
                    <td className="px-5 py-3.5 text-right font-semibold">{formatCurrency(farmer.totalPurchaseAmount)}</td>
                    <td className="px-5 py-3.5 text-right text-emerald-700 font-medium">{formatCurrency(farmer.totalAmountPaid)}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-red-700">
                      {farmer.pendingPayment > 0 ? formatCurrency(farmer.pendingPayment) : '₹0'}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button onClick={() => openView(farmer.id)} className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10" title="View Profile & History">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEdit(farmer)} className="p-1.5 rounded-lg text-[#7A857D] hover:bg-[#F8F7F0] hover:text-[#202B24]" title="Edit Farmer">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(farmer)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Delete Farmer">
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

      {/* Add / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Farmer Details' : 'Register New Farmer'}
        subtitle="Enter farmer contact and village information"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Farmer Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Muthusamy Gounder"
            />
            <Input
              label="Phone Number"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. +91 98422 11234"
            />
          </div>
          <Input
            label="Village / Town"
            required
            value={form.village}
            onChange={(e) => setForm({ ...form, village: e.target.value })}
            placeholder="e.g. Vedasandur"
          />
          <Input
            label="Full Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="Street, Taluk, District"
          />
          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Leaf quality notes, payment terms, etc."
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>{editing ? 'Save Changes' : 'Register Farmer'}</Button>
          </div>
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
              <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D] font-semibold">Total Qty</p>
                <p className="text-lg font-bold text-[#202B24] mt-1">{formatNumber(viewing.totalPurchaseQuantity)} Kg</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
                <p className="text-[11px] uppercase text-[#7A857D] font-semibold">Total Amount</p>
                <p className="text-lg font-bold text-[#202B24] mt-1">{formatCurrency(viewing.totalPurchaseAmount)}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] uppercase text-emerald-700 font-semibold">Total Paid</p>
                <p className="text-lg font-bold text-emerald-800 mt-1">{formatCurrency(viewing.totalAmountPaid)}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                <p className="text-[11px] uppercase text-red-700 font-semibold">Pending Balance</p>
                <p className="text-lg font-bold text-red-800 mt-1">{formatCurrency(viewing.pendingPayment)}</p>
              </div>
            </div>

            {viewing.address && (
              <div className="text-xs text-[#7A857D] bg-[#F8F7F0]/60 p-3 rounded-lg border border-[#E5E9E2]">
                <span className="font-semibold text-[#202B24]">Address:</span> {viewing.address}
                {viewing.notes && <div className="mt-1"><span className="font-semibold text-[#202B24]">Notes:</span> {viewing.notes}</div>}
              </div>
            )}

            <div>
              <h4 className="text-sm font-bold text-[#202B24] mb-3">Complete Purchase History ({viewing.purchases?.length || 0})</h4>
              {!viewing.purchases || viewing.purchases.length === 0 ? (
                <p className="text-sm text-[#7A857D] py-4 text-center bg-[#F8F7F0] rounded-lg">No purchases recorded for this farmer yet.</p>
              ) : (
                <div className="overflow-x-auto border border-[#E5E9E2] rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase">
                      <tr>
                        <th className="text-left px-3 py-2.5">Ref #</th>
                        <th className="text-left px-3 py-2.5">Date</th>
                        <th className="text-right px-3 py-2.5">Qty</th>
                        <th className="text-right px-3 py-2.5">Rate</th>
                        <th className="text-right px-3 py-2.5">Total Cost</th>
                        <th className="text-right px-3 py-2.5">Paid</th>
                        <th className="text-center px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {viewing.purchases.map((p: any) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2.5 font-mono font-semibold text-[#245C3A]">{p.purchaseNumber}</td>
                          <td className="px-3 py-2.5">{formatDate(p.purchaseDate)}</td>
                          <td className="px-3 py-2.5 text-right">{formatNumber(p.tobaccoQuantity)} {p.quantityUnit}</td>
                          <td className="px-3 py-2.5 text-right">{formatCurrency(p.ratePerUnit)}</td>
                          <td className="px-3 py-2.5 text-right font-semibold">{formatCurrency(p.totalPurchaseCost)}</td>
                          <td className="px-3 py-2.5 text-right text-emerald-700">{formatCurrency(p.amountPaid)}</td>
                          <td className="px-3 py-2.5 text-center"><PaymentStatusBadge status={p.paymentStatus} /></td>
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
    </AppLayout>
  );
}

