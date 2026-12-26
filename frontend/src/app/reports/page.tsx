'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, exportToCSV, toInputDate } from '@/lib/utils';
import { downloadReportPdf, type PdfReportTab } from '@/lib/reportPdf';
import { useActiveBatch } from '@/context/BatchContext';
import { useLanguage } from '@/context/LanguageContext';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  PageHeader,
  Button,
  Input,
  Modal,
  LoadingState,
  AlertBanner,
  Badge,
  PaymentStatusBadge,
  StatCard,
} from '@/components/ui';
import {
  Download,
  FileDown,
  Printer,
  BarChart3,
  IndianRupee,
  TrendingUp,
  Warehouse,
  Wallet,
  Trash2,
  BookOpen,
  Calendar,
} from 'lucide-react';

type ReportTab = PdfReportTab;

const TAB_DETAILS: Record<
  ReportTab,
  { label: string; headline: string; description: string }
> = {
  pnl: {
    label: 'Profit & Loss',
    headline: 'Business Income vs. All Expenses',
    description:
      'See how much revenue your tobacco sales generated compared to raw leaf buying, processing wages, worker salaries, karuppatti, and daily overheads.',
  },
  batches: {
    label: 'Batch Traceability & P&L',
    headline: 'Batch-by-Batch Profit & Stock Traceability',
    description:
      'Follow each warehouse batch from farmer purchase through processing and expenses to customer sales and final margin.',
  },
  purchases: {
    label: 'Purchases',
    headline: 'Farmer Tobacco Leaf Procurement Summary',
    description:
      'Review every farmer purchase bill, net tobacco weight after cloth deduction, total amount spent, payments made, and remaining farmer balance.',
  },
  sales: {
    label: 'Sales',
    headline: 'Wholesale Sales & Buyer Payment Tracking',
    description:
      'Check every customer invoice, quantity sold in kilograms, cash collected, and any remaining payment due from buyers.',
  },
  inventory: {
    label: 'Inventory Valuation',
    headline: 'Current Warehouse Stock & Estimated Asset Value',
    description:
      'Understand how many kilograms of tobacco stock remain in storage right now and what that stock is worth at purchase rates.',
  },
  processing: {
    label: 'Processing Costs',
    headline: 'Stage-Wise Leaf Processing & Labour Expenses',
    description:
      'Inspect processing dates, batch numbers, stage names (Urikkaradhu to Muttai Kattudhal), quantities processed, and worker labour costs.',
  },
  salaries: {
    label: 'Salaries & Advances',
    headline: 'Weekly Worker Wages & Advance Recovery',
    description:
      'View worker gross wages earned, manual advance deductions recovered, actual salary paid out, and remaining open advance balances.',
  },
  karuppatti: {
    label: 'Karuppatti',
    headline: 'Palm Jaggery (Karuppatti) Supplier Orders',
    description:
      'Track all Karuppatti supplier bills, muttai counts purchased, total amount billed, and payment completion status.',
  },
};

export default function ReportsPage() {
  const { selectedBatchId, batchVersion } = useActiveBatch();
  const { t, tStage } = useLanguage();
  const [activeTab, setActiveTab] = useState<ReportTab>('pnl');
  const [datePreset, setDatePreset] = useState('THIS_MONTH');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(toInputDate());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deletePurchase, setDeletePurchase] = useState<any>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const fetchReport = async () => {
    setLoading(true);
    setError('');
    try {
      const params: any = { datePreset };
      if (selectedBatchId) params.batchId = selectedBatchId;
      if (datePreset === 'CUSTOM' && startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }

      const endpointMap: Record<ReportTab, string> = {
        pnl: '/reports/profit-and-loss',
        batches: '/reports/batches',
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

  const handleConfirmDeletePurchase = async () => {
    if (!deletePurchase) return;
    setDeleteSubmitting(true);
    setError('');
    try {
      await api.delete(`/purchases/${deletePurchase.id}?force=true`);
      setSuccess(`Purchase ${deletePurchase.purchaseNumber} deleted successfully.`);
      setDeletePurchase(null);
      fetchReport();
    } catch (err) {
      setError(getErrorMessage(err));
      setDeletePurchase(null);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  useEffect(() => {
    setData(null);
    fetchReport();
  }, [activeTab, datePreset, selectedBatchId, batchVersion]);

  const tabLabelMap: Record<ReportTab, string> = {
    pnl: t('reports.tabPnl'),
    batches: t('reports.tabBatches'),
    purchases: t('reports.tabPurchases'),
    sales: t('reports.tabSales'),
    inventory: t('reports.tabInventory'),
    processing: t('reports.tabProcessing'),
    salaries: t('reports.tabSalaries'),
    karuppatti: t('reports.tabKaruppatti'),
  };

  const tabs: { id: ReportTab; label: string }[] = (Object.keys(TAB_DETAILS) as ReportTab[]).map(
    (id) => ({ id, label: tabLabelMap[id] })
  );

  const presets = [
    { value: 'TODAY', label: t('common.today') },
    { value: 'YESTERDAY', label: t('common.yesterday') },
    { value: 'THIS_WEEK', label: t('common.thisWeek') },
    { value: 'THIS_MONTH', label: t('common.thisMonth') },
    { value: 'LAST_MONTH', label: t('common.lastMonth') },
    { value: 'CUSTOM', label: t('common.customDates') },
  ];

  const getPeriodLabel = () => {
    if (data?.period?.startDate && data?.period?.endDate) {
      return `${formatDate(data.period.startDate)} to ${formatDate(data.period.endDate)}`;
    }
    if (activeTab === 'batches' || activeTab === 'inventory') {
      return `Live Snapshot (${formatDate(new Date())})`;
    }
    return presets.find((p) => p.value === datePreset)?.label || datePreset;
  };

  const handleDownloadPdf = () => {
    if (!data) return;
    setPdfDownloading(true);
    setError('');
    try {
      downloadReportPdf(activeTab, data, getPeriodLabel());
      setSuccess(`${TAB_DETAILS[activeTab].label} PDF downloaded cleanly.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleExportCSV = () => {
    if (!data) return;
    if (activeTab === 'batches' && data.batches) {
      exportToCSV('JV_Agro_Batch_Traceability_Report', data.batches);
    } else if (activeTab === 'purchases' && data.purchases) {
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

  const activeMeta = TAB_DETAILS[activeTab];
  const tableHeadClass =
    'bg-gradient-to-r from-[#0B2B20] to-[#124A35] text-xs uppercase tracking-wider text-[#F7F5EE] border-b-2 border-[#C5A46D]';

  return (
    <AppLayout pageTitle={t('reports.pageTitle')} backdrop="luxury-ivory">
      <PageHeader
        title={t('reports.title')}
        description={t('reports.description')}
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button
              onClick={handleDownloadPdf}
              disabled={loading || !data}
              loading={pdfDownloading}
              className="bg-gradient-to-r from-[#176B45] to-[#0B2B20] hover:from-[#125537] hover:to-[#081F17] text-white shadow-[0_8px_20px_-6px_rgba(23,107,69,0.5)] px-4"
            >
              <FileDown className="w-4 h-4 text-[#F6E6C6]" />
              {t('common.downloadPdf')}
            </Button>
            <Button
              variant="outline"
              onClick={handleExportCSV}
              disabled={loading || !data}
              className="border-[#C5A46D]/60 text-[#0B2B20] hover:bg-[#F7F5EE]"
            >
              <Download className="w-4 h-4 text-[#176B45]" />
              {t('common.exportCsv')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => window.print()}
              disabled={loading || !data}
            >
              <Printer className="w-4 h-4" />
              {t('common.print')}
            </Button>
          </div>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* Executive Report Tabs */}
      <div className="flex flex-wrap gap-2 mb-5 no-print">
        {tabs.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white border-[#0B2B20] shadow-[0_6px_16px_-4px_rgba(11,43,32,0.38)]'
                  : 'bg-white text-[#26342D] border-[#DFDCD0] hover:bg-[#F7F5EE] hover:border-[#C5A46D]/60'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Date Filter Bar */}
      {activeTab !== 'inventory' && activeTab !== 'batches' && (
        <Card className="p-4 mb-5 border-[#DFDCD0] bg-white/95 no-print">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setDatePreset(p.value)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    datePreset === p.value
                      ? 'bg-[#C5A46D]/20 text-[#0B2B20] border-[#C5A46D] shadow-sm'
                      : 'bg-[#F7F5EE] text-[#5C6B62] border-[#E4E7DF] hover:text-[#0B2B20] hover:border-[#C5A46D]/50'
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

      {/* Printable & Styled Report Container */}
      <div className="print-container space-y-5">
        {/* Executive Print Header (visible when browser printing) */}
        <div className="hidden print:block rounded-2xl bg-[#0B2B20] text-white px-6 py-5 border-b-4 border-[#C5A46D] mb-5">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">J&amp;V AGRO INDUSTRIES</h1>
              <p className="text-xs uppercase tracking-widest text-[#E8D2A6] font-semibold mt-0.5">
                Rooted in Tradition. Built on Trust.
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wider text-[#C5A46D] font-bold">
                {activeMeta.label} Report
              </p>
              <p className="text-xs text-white/90 mt-0.5">{getPeriodLabel()}</p>
            </div>
          </div>
        </div>

        {/* User-Friendly Report Context Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0B2B20] via-[#10382A] to-[#176B45] text-white px-5 py-4 shadow-[0_10px_28px_-10px_rgba(11,43,32,0.45)] border border-[#C5A46D]/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#C5A46D]/40 flex items-center justify-center shrink-0 mt-0.5">
                <BookOpen className="w-5 h-5 text-[#F6E6C6]" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-white">
                  {activeMeta.headline}
                </h2>
                <p className="text-xs sm:text-sm text-[#D7E6DD] mt-0.5 leading-relaxed">
                  {activeMeta.description}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-[#F6E6C6] whitespace-nowrap self-start sm:self-center">
              <Calendar className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>{getPeriodLabel()}</span>
            </div>
          </div>
        </div>

        {loading || !data ? (
          <LoadingState message={t('reports.loadingReport')} />
        ) : (
          <div className="space-y-6">
            {/* 1. PROFIT & LOSS REPORT */}
            {activeTab === 'pnl' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Total Sales Income"
                    value={formatCurrency(data.totalRevenue)}
                    subtitle="Total billed customer sales"
                    icon={TrendingUp}
                    accent="dark"
                  />
                  <StatCard
                    title="Total Business Costs"
                    value={formatCurrency(data.totalExpenses)}
                    subtitle="Leaves + processing + salaries"
                    icon={IndianRupee}
                    accent="gold"
                  />
                  <StatCard
                    title={data.netProfit >= 0 ? 'Net Profit Earned' : 'Net Loss'}
                    value={formatCurrency(data.netProfit)}
                    subtitle="Income minus all expenses"
                    icon={BarChart3}
                    accent={data.netProfit >= 0 ? 'green' : 'red'}
                  />
                  <StatCard
                    title="Net Cash Flow"
                    value={formatCurrency(data.netCashFlow)}
                    subtitle={`In: ${formatCurrency(data.cashInflow)} | Out: ${formatCurrency(data.cashOutflow)}`}
                    icon={Wallet}
                    accent={data.netCashFlow >= 0 ? 'green' : 'red'}
                  />
                </div>

                <Card className="overflow-hidden border-[#DFDCD0]">
                  <div className="px-6 py-4 bg-[#F7F5EE] border-b border-[#E4E7DF] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#0B2B20]">
                        Step-by-Step Profit &amp; Loss Breakdown
                      </h3>
                      <p className="text-xs text-[#5C6B62]">
                        Every Rupee in and out for {formatDate(data.period?.startDate)} to{' '}
                        {formatDate(data.period?.endDate)}
                      </p>
                    </div>
                    <Badge variant={data.netProfit >= 0 ? 'green' : 'danger'}>
                      {data.netProfit >= 0 ? 'Profitable Period' : 'Expenses Exceeded Income'}
                    </Badge>
                  </div>

                  <div className="p-6 divide-y divide-[#EAECE6] text-sm">
                    <div className="py-3.5 flex items-start justify-between gap-4">
                      <div>
                        <p className="font-bold text-[#176B45] text-base">
                          A. Operating Sales Income
                        </p>
                        <p className="text-xs text-[#6A7870] mt-0.5">
                          Total wholesale tobacco sales billed to buyers in this period
                        </p>
                      </div>
                      <span className="font-bold text-[#176B45] text-base tabular-nums whitespace-nowrap">
                        {formatCurrency(data.totalRevenue)}
                      </span>
                    </div>

                    <div className="py-3 pl-5 flex items-center justify-between gap-4 bg-[#F9FAF8]">
                      <div>
                        <p className="font-medium text-[#26342D]">Cash / Bank Collected from Buyers</p>
                        <p className="text-xs text-[#6A7870]">Money already received in hand</p>
                      </div>
                      <span className="font-semibold text-[#176B45] tabular-nums whitespace-nowrap">
                        {formatCurrency(data.breakdown?.totalCashReceived)}
                      </span>
                    </div>

                    <div className="py-3 pl-5 flex items-center justify-between gap-4 bg-[#F9FAF8]">
                      <div>
                        <p className="font-medium text-[#26342D]">Pending Customer Receivables</p>
                        <p className="text-xs text-[#6A7870]">Balance buyers still owe us</p>
                      </div>
                      <span className="font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(data.breakdown?.salesReceivables)}
                      </span>
                    </div>

                    <div className="py-3.5 pt-5 flex items-start justify-between gap-4">
                      <div>
                        <p className="font-bold text-[#0B2B20] text-base">
                          B. Total Procurement &amp; Operating Costs
                        </p>
                        <p className="text-xs text-[#6A7870] mt-0.5">
                          Sum of raw leaf purchases, processing wages, worker salaries, karuppatti, and overheads
                        </p>
                      </div>
                      <span className="font-bold text-[#0B2B20] text-base tabular-nums whitespace-nowrap">
                        {formatCurrency(data.totalExpenses)}
                      </span>
                    </div>

                    <div className="py-3 pl-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#26342D]">Tobacco Leaf Purchases</p>
                        <p className="text-xs text-[#6A7870]">
                          Farmer leaf cost plus truck rent, loading labour &amp; buying expenses
                        </p>
                      </div>
                      <span className="font-semibold text-[#26342D] tabular-nums whitespace-nowrap">
                        {formatCurrency(data.breakdown?.rawPurchaseCost)}
                      </span>
                    </div>

                    <div className="py-3 pl-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#26342D]">Stage-wise Processing Labour</p>
                        <p className="text-xs text-[#6A7870]">
                          Stage processing wages &amp; stage operating expenses
                        </p>
                      </div>
                      <span className="font-semibold text-[#26342D] tabular-nums whitespace-nowrap">
                        {formatCurrency(data.breakdown?.totalProcessingCost)}
                      </span>
                    </div>

                    <div className="py-3 pl-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#26342D]">Karuppatti (Palm Jaggery) Purchases</p>
                        <p className="text-xs text-[#6A7870]">Supplier palm jaggery procurement bills</p>
                      </div>
                      <span className="font-semibold text-[#26342D] tabular-nums whitespace-nowrap">
                        {formatCurrency(data.breakdown?.totalKaruppattiCost)}
                      </span>
                    </div>

                    <div className="py-3 pl-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#26342D]">Worker Weekly Salaries Paid</p>
                        <p className="text-xs text-[#6A7870]">
                          Actual weekly net salary paid to male &amp; female workers
                        </p>
                      </div>
                      <span className="font-semibold text-[#26342D] tabular-nums whitespace-nowrap">
                        {formatCurrency(data.breakdown?.totalWorkerSalaries)}
                      </span>
                    </div>

                    <div className="py-3 pl-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#26342D]">Direct Operating Overheads</p>
                        <p className="text-xs text-[#6A7870]">
                          Warehouse rent, electricity bills, packaging &amp; daily direct expenses
                        </p>
                      </div>
                      <span className="font-semibold text-[#26342D] tabular-nums whitespace-nowrap">
                        {formatCurrency(data.breakdown?.totalDirectExpenses)}
                      </span>
                    </div>

                    <div className="mt-4 py-4 px-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-[#0B2B20] to-[#176B45] text-white shadow-sm">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-[#E8D2A6] font-semibold">
                          Final Summary (A minus B)
                        </p>
                        <p className="text-lg font-bold">Net Realized Profit / (Loss)</p>
                      </div>
                      <span
                        className={`text-2xl font-bold tabular-nums ${
                          data.netProfit >= 0 ? 'text-[#F6E6C6]' : 'text-red-300'
                        }`}
                      >
                        {formatCurrency(data.netProfit)}
                      </span>
                    </div>
                  </div>
                </Card>
              </>
            )}

            {/* 1B. SHARED BATCH TRACEABILITY & P&L REPORT */}
            {activeTab === 'batches' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Total Shared Batches"
                    value={data.totalBatches}
                    subtitle={`${data.openBatches} Open • ${data.completedBatches} Completed`}
                    icon={Warehouse}
                    accent="dark"
                  />
                  <StatCard
                    title="Total Batch Expenses"
                    value={formatCurrency(
                      (data.totalPurchaseCost || 0) +
                        (data.totalProcessingCost || 0) +
                        (data.totalDirectExpenses || 0)
                    )}
                    subtitle="Purchases + processing + overheads"
                    icon={IndianRupee}
                    accent="gold"
                  />
                  <StatCard
                    title="Batch Sales Income"
                    value={formatCurrency(data.totalSalesRevenue || 0)}
                    subtitle="Revenue generated from batches"
                    icon={TrendingUp}
                    accent="green"
                  />
                  <StatCard
                    title="Estimated Net Margin"
                    value={formatCurrency(data.totalEstimatedProfit || 0)}
                    subtitle="Sales minus batch cost"
                    icon={BarChart3}
                    accent={(data.totalEstimatedProfit || 0) >= 0 ? 'green' : 'red'}
                  />
                </div>

                <Card className="overflow-hidden border-[#DFDCD0]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className="text-left px-4 py-3.5">Batch #</th>
                          <th className="text-left px-4 py-3.5">Source Farmers &amp; Activity</th>
                          <th className="text-right px-4 py-3.5">Stock (Left / Bought)</th>
                          <th className="text-right px-4 py-3.5">Total Cost</th>
                          <th className="text-right px-4 py-3.5">Sales Revenue</th>
                          <th className="text-right px-4 py-3.5">Net Margin</th>
                          <th className="text-center px-4 py-3.5">Batch Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAECE6] bg-white">
                        {(data.batches || []).map((b: any) => (
                          <tr key={b.id} className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/40 transition-colors">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#176B45]">
                              {b.batchNumber}
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-semibold text-[#0B2B20]">{b.farmerName}</p>
                              <p className="text-xs text-[#6A7870]">
                                {b.purchaseCount} purchase(s) • {b.processingLogsCount} processing log(s) • {b.salesCount} sale(s)
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-[#26342D]">
                              <span className="font-semibold">{formatNumber(b.currentQuantity)}</span> / {formatNumber(b.totalPurchasedQty || b.currentQuantity)} {b.quantityUnit}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-medium text-[#26342D]">
                              {formatCurrency(b.totalBatchCost)}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-[#176B45]">
                              {formatCurrency(b.totalSalesRevenue)}
                            </td>
                            <td
                              className={`px-4 py-3.5 text-right tabular-nums font-bold ${
                                b.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {formatCurrency(b.estimatedProfit)}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <Badge variant={b.isCompleted ? 'success' : 'gold'}>
                                {b.isCompleted ? 'Completed' : 'Open'}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}

            {/* 2. PURCHASES REPORT */}
            {activeTab === 'purchases' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Purchase Bills"
                    value={data.totalPurchases}
                    subtitle="Total entries recorded"
                    accent="green"
                  />
                  <StatCard
                    title="Net Tobacco Bought"
                    value={`${formatNumber(data.totalQuantity)} Kg`}
                    subtitle="After 2 kg/muttai cloth deduction"
                    accent="gold"
                  />
                  <StatCard
                    title="Total Purchase Outlay"
                    value={formatCurrency(data.totalCost)}
                    subtitle={`Paid so far: ${formatCurrency(data.totalPaid)}`}
                    accent="dark"
                  />
                  <StatCard
                    title="Pending Farmer Dues"
                    value={formatCurrency(data.totalPending)}
                    subtitle="Balance payable to farmers"
                    accent={data.totalPending > 0 ? 'red' : 'green'}
                  />
                </div>
                <Card className="overflow-hidden border-[#DFDCD0]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className="text-left px-4 py-3.5">Ref #</th>
                          <th className="text-left px-4 py-3.5">Date</th>
                          <th className="text-left px-4 py-3.5">Farmer Name</th>
                          <th className="text-right px-4 py-3.5">Net Qty</th>
                          <th className="text-right px-4 py-3.5">Total Cost</th>
                          <th className="text-right px-4 py-3.5">Paid</th>
                          <th className="text-center px-4 py-3.5">Status</th>
                          <th className="text-center px-4 py-3.5 no-print">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAECE6] bg-white">
                        {(data.purchases || []).map((p: any) => (
                          <tr key={p.id} className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/40 transition-colors">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#176B45]">{p.purchaseNumber}</td>
                            <td className="px-4 py-3.5 text-[#5C6B62] whitespace-nowrap">{formatDate(p.purchaseDate)}</td>
                            <td className="px-4 py-3.5 font-semibold text-[#0B2B20]">{p.farmerName}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums">{formatNumber(p.tobaccoQuantity)} {p.quantityUnit}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-bold text-[#0B2B20]">{formatCurrency(p.totalPurchaseCost)}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-[#176B45]">{formatCurrency(p.amountPaid)}</td>
                            <td className="px-4 py-3.5 text-center"><PaymentStatusBadge status={p.paymentStatus} /></td>
                            <td className="px-4 py-3.5 text-center no-print">
                              <button
                                type="button"
                                onClick={() => setDeletePurchase(p)}
                                className="p-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200/80 hover:bg-red-600 hover:text-white transition-colors"
                                title="Delete Purchase"
                                aria-label="Delete Purchase"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard title="Sales Invoices" value={data.totalSalesCount} subtitle="Completed orders" accent="green" />
                  <StatCard title="Total Weight Sold" value={`${formatNumber(data.totalQuantity)} Kg`} subtitle="Total dispatched volume" accent="gold" />
                  <StatCard title="Total Sales Revenue" value={formatCurrency(data.totalRevenue)} subtitle={`Collected: ${formatCurrency(data.totalReceived)}`} accent="dark" />
                  <StatCard title="Pending Receivables" value={formatCurrency(data.totalBalanceDue)} subtitle="Due from customers" accent={data.totalBalanceDue > 0 ? 'red' : 'green'} />
                </div>
                <Card className="overflow-hidden border-[#DFDCD0]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className="text-left px-4 py-3.5">Invoice #</th>
                          <th className="text-left px-4 py-3.5">Date</th>
                          <th className="text-left px-4 py-3.5">Buyer / Customer</th>
                          <th className="text-left px-4 py-3.5">Batch #</th>
                          <th className="text-right px-4 py-3.5">Qty Sold</th>
                          <th className="text-right px-4 py-3.5">Invoice Amount</th>
                          <th className="text-right px-4 py-3.5">Received</th>
                          <th className="text-center px-4 py-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAECE6] bg-white">
                        {(data.sales || []).map((s: any) => (
                          <tr key={s.id} className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/40 transition-colors">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#176B45]">{s.invoiceNumber}</td>
                            <td className="px-4 py-3.5 text-[#5C6B62] whitespace-nowrap">{formatDate(s.saleDate)}</td>
                            <td className="px-4 py-3.5 font-semibold text-[#0B2B20]">{s.customerName}</td>
                            <td className="px-4 py-3.5 font-mono text-xs text-[#5C6B62]">{s.batchNumber || '-'}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums">{formatNumber(s.quantitySold)} {s.quantityUnit}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-bold text-[#0B2B20]">{formatCurrency(s.totalSaleAmount)}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-[#176B45]">{formatCurrency(s.amountPaid)}</td>
                            <td className="px-4 py-3.5 text-center"><PaymentStatusBadge status={s.paymentStatus} /></td>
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
                  <StatCard title="Active Batches" value={data.totalBatches} subtitle="Tracked stock lots" icon={Warehouse} accent="green" />
                  <StatCard title="Available Stock Qty" value={`${formatNumber(data.totalStockQuantity)} Kg`} subtitle="Total tobacco in storage" accent="gold" />
                  <StatCard title="Estimated Stock Asset Value" value={formatCurrency(data.totalValuation)} subtitle="At purchase cost rate" icon={IndianRupee} accent="dark" />
                </div>
                <Card className="overflow-hidden border-[#DFDCD0]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className="text-left px-4 py-3.5">Batch #</th>
                          <th className="text-left px-4 py-3.5">Source Farmer(s)</th>
                          <th className="text-left px-4 py-3.5">Current Stage</th>
                          <th className="text-right px-4 py-3.5">Available Qty</th>
                          <th className="text-right px-4 py-3.5">Cost Rate / Kg</th>
                          <th className="text-right px-4 py-3.5">Estimated Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAECE6] bg-white">
                        {(data.batches || []).map((b: any) => (
                          <tr key={b.id} className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/40 transition-colors">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#176B45]">{b.batchNumber}</td>
                            <td className="px-4 py-3.5 font-semibold text-[#0B2B20]">{b.farmerName}</td>
                            <td className="px-4 py-3.5"><Badge variant="green">{tStage(b.processingStatus)}</Badge></td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-semibold">{formatNumber(b.currentQuantity)} {b.quantityUnit}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-[#5C6B62]">{formatCurrency(b.estimatedRate)}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-bold text-[#0B2B20]">{formatCurrency(b.estimatedValue)}</td>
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
              <Card className="overflow-hidden border-[#DFDCD0]">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className={tableHeadClass}>
                      <tr>
                        <th className="text-left px-4 py-3.5">Date</th>
                        <th className="text-left px-4 py-3.5">Batch #</th>
                        <th className="text-left px-4 py-3.5">Processing Stage</th>
                        <th className="text-right px-4 py-3.5">Qty Processed</th>
                        <th className="text-right px-4 py-3.5">Labour Cost</th>
                        <th className="text-right px-4 py-3.5">Other Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE6] bg-white">
                      {(data.records || []).map((r: any) => (
                        <tr key={r.id} className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/40 transition-colors">
                          <td className="px-4 py-3.5 text-[#5C6B62] whitespace-nowrap">{formatDate(r.processingDate)}</td>
                          <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#176B45]">{r.batchNumber || '-'}</td>
                          <td className="px-4 py-3.5"><Badge variant="green">{tStage(r.processingStage)}</Badge></td>
                          <td className="px-4 py-3.5 text-right tabular-nums">{formatNumber(r.quantity)} Kg</td>
                          <td className="px-4 py-3.5 text-right tabular-nums font-bold text-[#0B2B20]">{formatCurrency(r.totalLabourCost)}</td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-[#5C6B62]">{formatCurrency(r.otherExpenses)}</td>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard title="Gross Wages Earned" value={formatCurrency(data.totalGross)} subtitle="Before advance deduction" accent="dark" />
                  <StatCard title="Advance Recovered" value={formatCurrency(data.totalDeductions)} subtitle={`New advances: ${formatCurrency(data.totalNewAdvancesGiven || 0)}`} accent="gold" />
                  <StatCard title="Net Salary Paid" value={formatCurrency(data.totalPaid)} subtitle="Cash / UPI / Bank paid out" accent="green" />
                  <StatCard title="Open Worker Advances" value={formatCurrency(data.currentOutstandingAdvanceAllWorkers)} subtitle="Pending across all workers" accent={data.currentOutstandingAdvanceAllWorkers > 0 ? 'red' : 'green'} />
                </div>
                <Card className="overflow-hidden border-[#DFDCD0]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className="text-left px-4 py-3.5">Slip #</th>
                          <th className="text-left px-4 py-3.5">Worker Name</th>
                          <th className="text-right px-4 py-3.5">Gross Wage</th>
                          <th className="text-right px-4 py-3.5">Adv. Deducted</th>
                          <th className="text-right px-4 py-3.5">Net Paid</th>
                          <th className="text-right px-4 py-3.5">Remaining Adv.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAECE6] bg-white">
                        {(data.salaries || []).map((s: any) => (
                          <tr key={s.id} className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/40 transition-colors">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#176B45]">{s.salaryNumber}</td>
                            <td className="px-4 py-3.5 font-semibold text-[#0B2B20]">{s.workerName}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums">{formatCurrency(s.grossSalary)}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-[#8E6C32] font-medium">-{formatCurrency(s.advanceDeduction)}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-bold text-emerald-700">{formatCurrency(s.amountPaid)}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-red-700 font-semibold">{formatCurrency(s.outstandingAdvance)}</td>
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
                  <StatCard title="Total Orders" value={data.recordsCount} subtitle="Palm jaggery supplier bills" accent="green" />
                  <StatCard title="Total Muttai Ordered" value={formatNumber(data.totalMuttai)} subtitle="Bundles purchased" accent="gold" />
                  <StatCard title="Total Expenditure" value={formatCurrency(data.totalAmount)} subtitle="Billed supplier cost" accent="dark" />
                </div>
                <Card className="overflow-hidden border-[#DFDCD0]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className={tableHeadClass}>
                        <tr>
                          <th className="text-left px-4 py-3.5">Ref #</th>
                          <th className="text-left px-4 py-3.5">Date</th>
                          <th className="text-left px-4 py-3.5">Supplier Name</th>
                          <th className="text-right px-4 py-3.5">Muttai Count</th>
                          <th className="text-right px-4 py-3.5">Total Amount</th>
                          <th className="text-center px-4 py-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAECE6] bg-white">
                        {(data.records || []).map((k: any) => (
                          <tr key={k.id} className="even:bg-[#F7F5EE]/50 hover:bg-[#E8EFE9]/40 transition-colors">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#176B45]">{k.purchaseNumber}</td>
                            <td className="px-4 py-3.5 text-[#5C6B62] whitespace-nowrap">{formatDate(k.purchaseDate)}</td>
                            <td className="px-4 py-3.5 font-semibold text-[#0B2B20]">{k.supplierName}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums">{formatNumber(k.numberOfMuttai)}</td>
                            <td className="px-4 py-3.5 text-right tabular-nums font-bold text-[#0B2B20]">{formatCurrency(k.totalAmount)}</td>
                            <td className="px-4 py-3.5 text-center"><PaymentStatusBadge status={k.paymentStatus} /></td>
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

      <Modal
        isOpen={!!deletePurchase}
        onClose={() => !deleteSubmitting && setDeletePurchase(null)}
        title={`Delete Purchase — ${deletePurchase?.purchaseNumber || ''}`}
        subtitle={deletePurchase?.farmerName}
        headerIcon={<Trash2 className="w-5 h-5" />}
        size="sm"
      >
        {deletePurchase && (
          <div className="space-y-4">
            <p className="text-sm text-[#202B24]">
              Are you sure you want to permanently delete purchase{' '}
              <span className="font-semibold text-[#0B2B20]">{deletePurchase.purchaseNumber}</span>?
              This will also remove or adjust its linked inventory batch and expenses.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={deleteSubmitting}
                onClick={() => setDeletePurchase(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deleteSubmitting}
                onClick={handleConfirmDeletePurchase}
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
