'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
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
  PaymentStatusBadge,
  Badge,
  StatCard,
} from '@/components/ui';
import { Plus, Printer, Trash2, TrendingUp, IndianRupee, Scale, Search } from 'lucide-react';

export default function SalesPage() {
  const [sales, setSales] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    batchId: '',
    saleDate: toInputDate(),
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    quantitySold: '',
    ratePerUnit: '',
    amountPaid: '',
    paymentMethod: 'BANK_TRANSFER',
    notes: '',
  });

  // Printable Invoice Modal
  const [invoice, setInvoice] = useState<any>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (search) params.customerName = search;
      if (statusFilter) params.paymentStatus = statusFilter;
      const [saleRes, batRes] = await Promise.all([
        api.get('/sales', { params }),
        api.get('/inventory', { params: { inStockOnly: true } }),
      ]);
      setSales(saleRes.data.data || []);
      setBatches(batRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const selectedBatch = batches.find((b) => b.id === form.batchId);
  const qty = Number(form.quantitySold) || 0;
  const rate = Number(form.ratePerUnit) || 0;
  const totalSaleAmount = qty * rate;
  const exceedsStock = selectedBatch ? qty > Number(selectedBatch.currentQuantity) : false;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exceedsStock) {
      setError(`Quantity sold (${qty}) exceeds available stock (${selectedBatch.currentQuantity}) in batch ${selectedBatch.batchNumber}.`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const paidVal = form.amountPaid !== '' ? Number(form.amountPaid) : totalSaleAmount;
      await api.post('/sales', {
        batchId: form.batchId,
        saleDate: form.saleDate,
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        customerAddress: form.customerAddress,
        quantitySold: Number(form.quantitySold),
        ratePerUnit: Number(form.ratePerUnit),
        amountPaid: paidVal,
        paymentMethod: form.paymentMethod,
        notes: form.notes,
      });
      setSuccess('Sale recorded, inventory stock updated safely, and commercial invoice generated.');
      setFormOpen(false);
      setForm({
        batchId: '',
        saleDate: toInputDate(),
        customerName: '',
        customerPhone: '',
        customerAddress: '',
        quantitySold: '',
        ratePerUnit: '',
        amountPaid: '',
        paymentMethod: 'BANK_TRANSFER',
        notes: '',
      });
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (s: any) => {
    if (!confirm(`Cancel sale ${s.invoiceNumber}? Sold quantity (${s.quantitySold} ${s.quantityUnit}) will be restored to batch ${s.batchNumber}.`)) return;
    try {
      await api.delete(`/sales/${s.id}`);
      setSuccess(`Sale ${s.invoiceNumber} cancelled and stock restored.`);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const totalRevenue = sales.reduce((s, x) => s + (Number(x.totalSaleAmount) || 0), 0);
  const totalQtySold = sales.reduce((s, x) => s + (Number(x.quantitySold) || 0), 0);
  const totalReceivables = sales.reduce((s, x) => s + (Number(x.balanceDue) || 0), 0);

  return (
    <AppLayout pageTitle="Sales & Invoicing">
      <PageHeader
        title="Tobacco Sales & Dispatch"
        description="Manage wholesale tobacco sales, enforce atomic warehouse stock deductions, and print customer invoices."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Sale Invoice
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard title="Sales Invoices" value={sales.length} icon={TrendingUp} accent="green" />
        <StatCard title="Total Volume Sold" value={`${formatNumber(totalQtySold)} Kg`} icon={Scale} accent="gold" />
        <StatCard title="Total Sales Revenue" value={formatCurrency(totalRevenue)} icon={IndianRupee} accent="dark" />
        <StatCard title="Pending Receivables" value={formatCurrency(totalReceivables)} icon={IndianRupee} accent="red" />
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
              placeholder="Search customer name..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E5E9E2] rounded-lg focus:outline-none focus:border-[#245C3A]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-sm border border-[#E5E9E2] rounded-lg bg-white text-[#202B24]"
          >
            <option value="">All Payment Status</option>
            <option value="PAID">Paid</option>
            <option value="PARTIAL">Partial</option>
            <option value="PENDING">Pending</option>
          </select>
          <Button variant="secondary" onClick={fetchData}>Filter</Button>
        </div>
      </Card>

      {/* Sales Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading sales invoices..." />
        ) : sales.length === 0 ? (
          <EmptyState
            title="No sales recorded yet"
            description="Create a sale invoice against any available tobacco inventory batch."
            action={<Button onClick={() => setFormOpen(true)}><Plus className="w-4 h-4" /> Create Sale</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-4 py-3.5 font-semibold">Invoice #</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Customer</th>
                  <th className="text-left px-4 py-3.5 font-semibold">Batch #</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Qty Sold</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Total Sale</th>
                  <th className="text-right px-4 py-3.5 font-semibold">Due</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Status</th>
                  <th className="text-center px-4 py-3.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">{s.invoiceNumber}</td>
                    <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">{formatDate(s.saleDate)}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#202B24]">{s.customerName}</p>
                      <p className="text-xs text-[#7A857D]">{s.paymentMethod?.replace(/_/g, ' ')}</p>
                    </td>
                    <td className="px-4 py-3.5"><Badge variant="green">{s.batchNumber}</Badge></td>
                    <td className="px-4 py-3.5 text-right font-medium">{formatNumber(s.quantitySold)} {s.quantityUnit}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#245C3A]">{formatCurrency(s.totalSaleAmount)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-red-700">
                      {s.balanceDue > 0 ? formatCurrency(s.balanceDue) : '₹0'}
                    </td>
                    <td className="px-4 py-3.5 text-center"><PaymentStatusBadge status={s.paymentStatus} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button onClick={() => setInvoice(s)} className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10" title="Print Commercial Invoice">
                          <Printer className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(s)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Cancel & Restore Stock">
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

      {/* Create Sale Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Record Tobacco Sale"
        subtitle="Inventory stock is automatically validated and deducted atomically"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Select Available Batch"
              required
              placeholder="-- Choose In-Stock Batch --"
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              options={batches.map((b) => ({
                value: b.id,
                label: `${b.batchNumber} — ${b.processingStatus} (${b.currentQuantity} ${b.quantityUnit} avail)`,
              }))}
            />
            <Input
              label="Sale Date"
              type="date"
              required
              value={form.saleDate}
              onChange={(e) => setForm({ ...form, saleDate: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Customer / Buyer Name"
              required
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              placeholder="e.g. Sri Murugan Distributors"
            />
            <Input
              label="Customer Phone"
              value={form.customerPhone}
              onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              placeholder="+91 ..."
            />
          </div>

          <Input
            label="Customer Delivery Address"
            value={form.customerAddress}
            onChange={(e) => setForm({ ...form, customerAddress: e.target.value })}
            placeholder="Market, City, State"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={`Quantity Sold (${selectedBatch?.quantityUnit || 'Kg'})`}
              type="number"
              step="0.01"
              min="0.1"
              max={selectedBatch ? selectedBatch.currentQuantity : undefined}
              required
              value={form.quantitySold}
              onChange={(e) => setForm({ ...form, quantitySold: e.target.value })}
              error={exceedsStock ? `Max available: ${selectedBatch?.currentQuantity}` : undefined}
              helperText={selectedBatch ? `Available stock: ${selectedBatch.currentQuantity} ${selectedBatch.quantityUnit}` : undefined}
            />
            <Input
              label="Sale Rate Per Unit (₹)"
              type="number"
              step="0.01"
              min="1"
              required
              value={form.ratePerUnit}
              onChange={(e) => setForm({ ...form, ratePerUnit: e.target.value })}
              placeholder="e.g. 295"
            />
            <Select
              label="Payment Method"
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              options={[
                { value: 'BANK_TRANSFER', label: 'Bank Transfer / NEFT' },
                { value: 'CASH', label: 'Cash' },
                { value: 'UPI', label: 'UPI' },
                { value: 'CHEQUE', label: 'Cheque' },
              ]}
            />
          </div>

          <div className="p-4 rounded-xl bg-[#245C3A]/10 border border-[#245C3A]/20 flex items-center justify-between">
            <span className="text-sm font-semibold text-[#173F2A]">Total Sale Invoice Amount</span>
            <span className="text-xl font-bold text-[#173F2A]">{formatCurrency(totalSaleAmount)}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Amount Received (₹)"
              type="number"
              min="0"
              max={totalSaleAmount || undefined}
              value={form.amountPaid}
              onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
              placeholder={String(totalSaleAmount)}
            />
            <Input
              label="Dispatch / Lorry Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Vehicle #, delivery terms..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting} disabled={exceedsStock}>Finalize Sale &amp; Deduct Stock</Button>
          </div>
        </form>
      </Modal>

      {/* Printable Invoice Modal */}
      <Modal
        isOpen={!!invoice}
        onClose={() => setInvoice(null)}
        title="Commercial Sales Invoice"
        subtitle={invoice?.invoiceNumber}
        size="md"
      >
        {invoice && (
          <div className="space-y-5 print-container">
            <div className="flex justify-between items-start border-b border-[#E5E9E2] pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#173F2A]">J&V AGRO INDUSTRIES</h2>
                <p className="text-xs text-[#D4A84B] font-semibold uppercase tracking-widest">
                  Rooted in Tradition. Built on Trust.
                </p>
                <p className="text-xs text-[#7A857D] mt-1">Tobacco Market Complex, Main Road, Tamil Nadu</p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase font-bold text-[#7A857D]">Invoice</p>
                <p className="font-mono font-bold text-[#245C3A] text-base">{invoice.invoiceNumber}</p>
                <p className="text-xs text-[#7A857D]">{formatDate(invoice.saleDate)}</p>
              </div>
            </div>

            <div className="bg-[#F8F7F0] p-3.5 rounded-xl border border-[#E5E9E2] text-xs">
              <p className="text-[#7A857D] uppercase font-semibold mb-1">Billed To</p>
              <p className="text-sm font-bold text-[#202B24]">{invoice.customerName}</p>
              {invoice.customerPhone && <p className="text-[#7A857D]">{invoice.customerPhone}</p>}
              {invoice.customerAddress && <p className="text-[#7A857D]">{invoice.customerAddress}</p>}
            </div>

            <table className="w-full text-xs border border-[#E5E9E2] rounded-xl overflow-hidden">
              <thead className="bg-[#F8F7F0] text-[#7A857D] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Item / Batch</th>
                  <th className="text-right px-3 py-2.5">Quantity</th>
                  <th className="text-right px-3 py-2.5">Rate</th>
                  <th className="text-right px-3 py-2.5">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-[#E5E9E2]">
                  <td className="px-3 py-3 font-medium">Processed Tobacco Leaf (Batch {invoice.batchNumber})</td>
                  <td className="px-3 py-3 text-right">{formatNumber(invoice.quantitySold)} {invoice.quantityUnit}</td>
                  <td className="px-3 py-3 text-right">{formatCurrency(invoice.ratePerUnit)}</td>
                  <td className="px-3 py-3 text-right font-bold">{formatCurrency(invoice.totalSaleAmount)}</td>
                </tr>
              </tbody>
            </table>

            <div className="space-y-1.5 text-sm border-t border-[#E5E9E2] pt-3">
              <div className="flex justify-between font-bold text-[#173F2A] text-base">
                <span>Grand Total</span>
                <span>{formatCurrency(invoice.totalSaleAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 text-xs">
                <span>Amount Paid ({invoice.paymentMethod?.replace(/_/g, ' ')})</span>
                <strong>{formatCurrency(invoice.amountPaid)}</strong>
              </div>
              <div className="flex justify-between text-red-700 text-xs">
                <span>Balance Due</span>
                <strong>{formatCurrency(invoice.balanceDue)}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setInvoice(null)}>Close</Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Invoice
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}

