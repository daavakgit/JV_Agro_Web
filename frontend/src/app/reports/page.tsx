'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, exportToCSV, toInputDate } from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  PageHeader,
  Button,
  Input,
  LoadingState,
  AlertBanner,
  Badge,
  PaymentStatusBadge,
  StatCard,
} from '@/components/ui';
import { Download, Printer, BarChart3, IndianRupee, TrendingUp, Warehouse, Wallet } from 'lucide-react';

type ReportTab = 'pnl' | 'purchases' | 'sales' | 'inventory' | 'processing' | 'salaries' | 'karuppatti';

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>('pnl');
  const [datePreset, setDatePreset] = useState('THIS_MONTH');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(toInputDate());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = async () => {
    setLoading(true);
    setError('');
    try {
      const params: any = { datePreset };
      if (datePreset === 'CUSTOM' && startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }

      const endpointMap: Record<ReportTab, string> = {
        pnl: '/reports/profit-and-loss',
        purchases: '/reports/purchases',
        sales: '/reports/sales',
        inventory: '/reports/inventory',
        processing: '/reports/processing',
        salaries: '/reports/salaries',
        karuppatti: '/reports/karuppatti',
      };

      const res = await api.get(endpointMap[activeTab], { params });
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [activeTab, datePreset]);

  const handleExportCSV = () => {
    if (!data) return;
    if (activeTab === 'purchases' && data.purchases) {
      exportToCSV('JV_Agro_Purchases_Report', data.purchases);
    } else if (activeTab === 'sales' && data.sales) {
      exportToCSV('JV_Agro_Sales_Report', data.sales);
    } else if (activeTab === 'inventory' && data.batches) {
      exportToCSV('JV_Agro_Inventory_Valuation', data.batches);
    } else if (activeTab === 'processing' && data.records) {
      exportToCSV('JV_Agro_Processing_Report', data.records);
    } else if (activeTab === 'salaries' && data.salaries) {
      exportToCSV('JV_Agro_Worker_Salaries_Report', data.salaries);
    } else if (activeTab === 'karuppatti' && data.records) {
      exportToCSV('JV_Agro_Karuppatti_Report', data.records);
    } else if (activeTab === 'pnl' && data.breakdown) {
      exportToCSV('JV_Agro_Profit_And_Loss', [
        { Metric: 'Total Sales Revenue', Amount: data.totalRevenue },
        { Metric: 'Raw Tobacco Purchases', Amount: data.breakdown.rawPurchaseCost },
        { Metric: 'Processing Labour Costs', Amount: data.breakdown.totalProcessingCost },
        { Metric: 'Worker Salaries Paid', Amount: data.breakdown.totalWorkerSalaries },
        { Metric: 'Karuppatti Procurement', Amount: data.breakdown.totalKaruppattiCost },
        { Metric: 'Direct Operating Expenses', Amount: data.breakdown.totalDirectExpenses },
        { Metric: 'Total Expenses', Amount: data.totalExpenses },
        { Metric: 'Net Profit / Loss', Amount: data.netProfit },
        { Metric: 'Cash Inflow', Amount: data.cashInflow },
        { Metric: 'Cash Outflow', Amount: data.cashOutflow },
      ]);
    }
  };

  const tabs: { id: ReportTab; label: string }[] = [
    { id: 'pnl', label: 'Profit & Loss' },
    { id: 'purchases', label: 'Purchases' },
    { id: 'sales', label: 'Sales' },
    { id: 'inventory', label: 'Inventory Valuation' },
    { id: 'processing', label: 'Processing Costs' },
    { id: 'salaries', label: 'Salaries & Advances' },
    { id: 'karuppatti', label: 'Karuppatti' },
  ];

  const presets = [
    { value: 'TODAY', label: 'Today' },
    { value: 'YESTERDAY', label: 'Yesterday' },
    { value: 'THIS_WEEK', label: 'This Week' },
    { value: 'THIS_MONTH', label: 'This Month' },
    { value: 'LAST_MONTH', label: 'Last Month' },
    { value: 'CUSTOM', label: 'Custom Range' },
  ];

  return (
    <AppLayout pageTitle="Reports & Financial Analytics">
      <PageHeader
        title="Business Reports & Accounting Statements"
        description="Accurate financial statements with zero double-counting, date filtering, Excel/CSV export, and PDF printing."
        actions={
          <div className="flex items-center gap-2 no-print">
            <Button variant="outline" onClick={handleExportCSV}>
              <Download className="w-4 h-4" />
              Export Excel (CSV)
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </Button>
          </div>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-2 mb-5 no-print">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              activeTab === t.id
                ? 'bg-[#245C3A] text-white border-[#173F2A]'
                : 'bg-white text-[#202B24] border-[#E5E9E2] hover:bg-[#F8F7F0]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Date Filter Bar */}
      {activeTab !== 'inventory' && (
        <Card className="p-4 mb-6 no-print">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setDatePreset(p.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    datePreset === p.value
                      ? 'bg-[#D4A84B]/20 text-[#173F2A] border-[#D4A84B] font-semibold'
                      : 'bg-[#F8F7F0] text-[#7A857D] border-[#E5E9E2] hover:text-[#202B24]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {datePreset === 'CUSTOM' && (
              <div className="flex flex-wrap items-end gap-2 ml-auto">
                <Input label="From" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-40" />
                <Input label="To" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-40" />
                <Button size="sm" onClick={fetchReport}>Apply Range</Button>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Printable Report Header */}
      <div className="print-container">
        <div className="hidden print:block text-center border-b-2 border-[#173F2A] pb-4 mb-6">
          <h1 className="text-2xl font-bold text-[#173F2A]">J&V AGRO INDUSTRIES</h1>
          <p className="text-xs uppercase tracking-widest text-[#D4A84B] font-semibold">Rooted in Tradition. Built on Trust.</p>
          <p className="text-sm font-semibold mt-2 uppercase">{tabs.find((t) => t.id === activeTab)?.label} Report</p>
        </div>

        {loading || !data ? (
          <LoadingState message="Compiling report from live database..." />
        ) : (
          <div className="space-y-6">
            {/* 1. PROFIT & LOSS REPORT */}
            {activeTab === 'pnl' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard title="Total Revenue" value={formatCurrency(data.totalRevenue)} icon={TrendingUp} accent="dark" />
                  <StatCard title="Total Expenses" value={formatCurrency(data.totalExpenses)} icon={IndianRupee} accent="gold" />
                  <StatCard title="Net Profit / Loss" value={formatCurrency(data.netProfit)} icon={BarChart3} accent={data.netProfit >= 0 ? 'green' : 'red'} />
                  <StatCard title="Net Cash Flow" value={formatCurrency(data.netCashFlow)} subtitle={`In: ${formatCurrency(data.cashInflow)} | Out: ${formatCurrency(data.cashOutflow)}`} icon={Wallet} accent="green" />
                </div>

                <Card className="p-6">
                  <h3 className="text-base font-bold text-[#202B24] mb-4">
                    Profit &amp; Loss Financial Statement
                    <span className="text-xs font-normal text-[#7A857D] ml-2">
                      ({formatDate(data.period?.startDate)} to {formatDate(data.period?.endDate)})
                    </span>
                  </h3>
                  <div className="divide-y divide-[#E5E9E2] text-sm">
                    <div className="py-3 flex justify-between font-bold text-[#245C3A]">
                      <span>A. Operating Sales Revenue</span>
                      <span>{formatCurrency(data.totalRevenue)}</span>
                    </div>
                    <div className="py-2.5 pl-4 flex justify-between text-[#7A857D]">
                      <span>Cash Received from Sales</span>
                      <span>{formatCurrency(data.breakdown?.totalCashReceived)}</span>
                    </div>
                    <div className="py-2.5 pl-4 flex justify-between text-[#7A857D]">
                      <span>Pending Customer Receivables</span>
                      <span>{formatCurrency(data.breakdown?.salesReceivables)}</span>
                    </div>

                    <div className="py-3 flex justify-between font-bold text-[#202B24] pt-4">
                      <span>B. Procurement &amp; Production Costs</span>
                      <span>{formatCurrency(data.totalExpenses)}</span>
                    </div>
                    <div className="py-2.5 pl-4 flex justify-between">
                      <span>Tobacco Leaf Purchases (incl. transport &amp; truck rent)</span>
                      <span>{formatCurrency(data.breakdown?.rawPurchaseCost)}</span>
                    </div>
                    <div className="py-2.5 pl-4 flex justify-between">
                      <span>Stage-wise Processing Labour</span>
                      <span>{formatCurrency(data.breakdown?.totalProcessingCost)}</span>
                    </div>
                    <div className="py-2.5 pl-4 flex justify-between">
                      <span>Karuppatti (Palm Jaggery) Purchases</span>
                      <span>{formatCurrency(data.breakdown?.totalKaruppattiCost)}</span>
                    </div>
                    <div className="py-2.5 pl-4 flex justify-between">
                      <span>Worker Weekly Salaries Disbursed</span>
                      <span>{formatCurrency(data.breakdown?.totalWorkerSalaries)}</span>
                    </div>
                    <div className="py-2.5 pl-4 flex justify-between">
                      <span>Direct Operating Overheads (Warehouse, EB, Packaging)</span>
                      <span>{formatCurrency(data.breakdown?.totalDirectExpenses)}</span>
                    </div>

                    <div className="py-4 flex justify-between text-lg font-bold bg-[#F8F7F0] px-4 rounded-xl mt-3">
                      <span className="text-[#173F2A]">Net Realized Profit / (Loss)</span>
                      <span className={data.netProfit >= 0 ? 'text-[#245C3A]' : 'text-red-700'}>
                        {formatCurrency(data.netProfit)}
                      </span>
                    </div>
                  </div>
                </Card>
              </>
            )}

            {/* 2. PURCHASES REPORT */}
            {activeTab === 'purchases' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <StatCard title="Purchases Count" value={data.totalPurchases} accent="green" />
                  <StatCard title="Total Leaf Procured" value={`${formatNumber(data.totalQuantity)} Kg`} accent="gold" />
                  <StatCard title="Total Outlay" value={formatCurrency(data.totalCost)} accent="dark" />
                  <StatCard title="Pending Farmer Dues" value={formatCurrency(data.totalPending)} accent="red" />
                </div>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                        <tr>
                          <th className="text-left px-4 py-3">Ref #</th>
                          <th className="text-left px-4 py-3">Date</th>
                          <th className="text-left px-4 py-3">Farmer</th>
                          <th className="text-right px-4 py-3">Qty</th>
                          <th className="text-right px-4 py-3">Total Cost</th>
                          <th className="text-center px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9E2]">
                        {(data.purchases || []).map((p: any) => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">{p.purchaseNumber}</td>
                            <td className="px-4 py-3">{formatDate(p.purchaseDate)}</td>
                            <td className="px-4 py-3 font-medium">{p.farmerName}</td>
                            <td className="px-4 py-3 text-right">{formatNumber(p.tobaccoQuantity)} {p.quantityUnit}</td>
                            <td className="px-4 py-3 text-right font-semibold">{formatCurrency(p.totalPurchaseCost)}</td>
                            <td className="px-4 py-3 text-center"><PaymentStatusBadge status={p.paymentStatus} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}

            {/* 3. SALES REPORT */}
            {activeTab === 'sales' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <StatCard title="Invoices" value={data.totalSalesCount} accent="green" />
                  <StatCard title="Volume Sold" value={`${formatNumber(data.totalQuantity)} Kg`} accent="gold" />
                  <StatCard title="Total Sales Revenue" value={formatCurrency(data.totalRevenue)} accent="dark" />
                  <StatCard title="Receivables Due" value={formatCurrency(data.totalBalanceDue)} accent="red" />
                </div>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                        <tr>
                          <th className="text-left px-4 py-3">Invoice #</th>
                          <th className="text-left px-4 py-3">Date</th>
                          <th className="text-left px-4 py-3">Customer</th>
                          <th className="text-left px-4 py-3">Batch</th>
                          <th className="text-right px-4 py-3">Qty Sold</th>
                          <th className="text-right px-4 py-3">Amount</th>
                          <th className="text-center px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9E2]">
                        {(data.sales || []).map((s: any) => (
                          <tr key={s.id}>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">{s.invoiceNumber}</td>
                            <td className="px-4 py-3">{formatDate(s.saleDate)}</td>
                            <td className="px-4 py-3 font-medium">{s.customerName}</td>
                            <td className="px-4 py-3 font-mono text-xs">{s.batchNumber}</td>
                            <td className="px-4 py-3 text-right">{formatNumber(s.quantitySold)} {s.quantityUnit}</td>
                            <td className="px-4 py-3 text-right font-semibold text-[#245C3A]">{formatCurrency(s.totalSaleAmount)}</td>
                            <td className="px-4 py-3 text-center"><PaymentStatusBadge status={s.paymentStatus} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}

            {/* 4. INVENTORY VALUATION */}
            {activeTab === 'inventory' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard title="Total Batches" value={data.totalBatches} icon={Warehouse} accent="green" />
                  <StatCard title="Current Stock Quantity" value={`${formatNumber(data.totalStockQuantity)} Kg`} accent="gold" />
                  <StatCard title="Estimated Inventory Asset Value" value={formatCurrency(data.totalValuation)} icon={IndianRupee} accent="dark" />
                </div>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                        <tr>
                          <th className="text-left px-4 py-3">Batch #</th>
                          <th className="text-left px-4 py-3">Farmer</th>
                          <th className="text-left px-4 py-3">Stage</th>
                          <th className="text-right px-4 py-3">Current Qty</th>
                          <th className="text-right px-4 py-3">Cost Rate</th>
                          <th className="text-right px-4 py-3">Estimated Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9E2]">
                        {(data.batches || []).map((b: any) => (
                          <tr key={b.id}>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">{b.batchNumber}</td>
                            <td className="px-4 py-3">{b.farmerName}</td>
                            <td className="px-4 py-3"><Badge variant="green">{b.processingStatus}</Badge></td>
                            <td className="px-4 py-3 text-right font-semibold">{formatNumber(b.currentQuantity)} {b.quantityUnit}</td>
                            <td className="px-4 py-3 text-right">{formatCurrency(b.estimatedRate)}</td>
                            <td className="px-4 py-3 text-right font-bold text-[#173F2A]">{formatCurrency(b.estimatedValue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}

            {/* 5. PROCESSING REPORT */}
            {activeTab === 'processing' && (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                      <tr>
                        <th className="text-left px-4 py-3">Date</th>
                        <th className="text-left px-4 py-3">Batch #</th>
                        <th className="text-left px-4 py-3">Stage</th>
                        <th className="text-right px-4 py-3">Quantity</th>
                        <th className="text-right px-4 py-3">Labour Cost</th>
                        <th className="text-right px-4 py-3">Other Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {(data.records || []).map((r: any) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3">{formatDate(r.processingDate)}</td>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">{r.batchNumber}</td>
                          <td className="px-4 py-3"><Badge variant="green">{r.processingStage}</Badge></td>
                          <td className="px-4 py-3 text-right">{formatNumber(r.quantity)} Kg</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatCurrency(r.totalLabourCost)}</td>
                          <td className="px-4 py-3 text-right">{formatCurrency(r.otherExpenses)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* 6. SALARIES & ADVANCES REPORT */}
            {activeTab === 'salaries' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <StatCard title="Gross Wages" value={formatCurrency(data.totalGross)} accent="dark" />
                  <StatCard title="Advance Recovered" value={formatCurrency(data.totalDeductions)} accent="gold" />
                  <StatCard title="Net Paid" value={formatCurrency(data.totalPaid)} accent="green" />
                  <StatCard title="Total Open Advances" value={formatCurrency(data.currentOutstandingAdvanceAllWorkers)} accent="red" />
                </div>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                        <tr>
                          <th className="text-left px-4 py-3">Slip #</th>
                          <th className="text-left px-4 py-3">Worker</th>
                          <th className="text-right px-4 py-3">Gross</th>
                          <th className="text-right px-4 py-3">Adv. Deducted</th>
                          <th className="text-right px-4 py-3">Net Paid</th>
                          <th className="text-right px-4 py-3">Carry-Fwd Adv.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9E2]">
                        {(data.salaries || []).map((s: any) => (
                          <tr key={s.id}>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">{s.salaryNumber}</td>
                            <td className="px-4 py-3 font-medium">{s.workerName}</td>
                            <td className="px-4 py-3 text-right">{formatCurrency(s.grossSalary)}</td>
                            <td className="px-4 py-3 text-right text-[#9B7523]">-{formatCurrency(s.advanceDeduction)}</td>
                            <td className="px-4 py-3 text-right font-bold text-emerald-700">{formatCurrency(s.amountPaid)}</td>
                            <td className="px-4 py-3 text-right text-red-700 font-semibold">{formatCurrency(s.outstandingAdvance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}

            {/* 7. KARUPPATTI REPORT */}
            {activeTab === 'karuppatti' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard title="Total Orders" value={data.recordsCount} accent="green" />
                  <StatCard title="Total Muttai" value={formatNumber(data.totalMuttai)} accent="gold" />
                  <StatCard title="Total Expenditure" value={formatCurrency(data.totalAmount)} accent="dark" />
                </div>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                        <tr>
                          <th className="text-left px-4 py-3">Ref #</th>
                          <th className="text-left px-4 py-3">Date</th>
                          <th className="text-left px-4 py-3">Supplier</th>
                          <th className="text-right px-4 py-3">Muttai</th>
                          <th className="text-right px-4 py-3">Total Amount</th>
                          <th className="text-center px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9E2]">
                        {(data.records || []).map((k: any) => (
                          <tr key={k.id}>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">{k.purchaseNumber}</td>
                            <td className="px-4 py-3">{formatDate(k.purchaseDate)}</td>
                            <td className="px-4 py-3 font-medium">{k.supplierName}</td>
                            <td className="px-4 py-3 text-right">{formatNumber(k.numberOfMuttai)}</td>
                            <td className="px-4 py-3 text-right font-bold">{formatCurrency(k.totalAmount)}</td>
                            <td className="px-4 py-3 text-center"><PaymentStatusBadge status={k.paymentStatus} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

