'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useActiveBatch } from '@/context/BatchContext';
import { useLanguage } from '@/context/LanguageContext';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  StatCard,
  LoadingState,
  AlertBanner,
  Badge,
  PaymentStatusBadge,
  Button,
} from '@/components/ui';
import {
  Users,
  ShoppingBag,
  Scale,
  Warehouse,
  Factory,
  Wallet,
  Package,
  TrendingUp,
  IndianRupee,
  Receipt,
  LineChart as LineChartIcon,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Leaf,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

const CHART_COLORS = ['#176B45', '#C5A46D', '#0B2B20', '#4A8B6B', '#9D7B43', '#6E8579', '#A84B3E'];

const LUXURY_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(255, 255, 255, 0.96)',
  borderColor: '#E4E7DF',
  borderRadius: '12px',
  boxShadow: '0 14px 32px -10px rgba(11, 43, 32, 0.2)',
  fontSize: '12px',
  color: '#26342D',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { selectedBatchId, batchVersion } = useActiveBatch();
  const { t, tStage, tCategory } = useLanguage();
  const prefersReduced = useReducedMotion();
  const [summary, setSummary] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [recent, setRecent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const params = selectedBatchId ? { batchId: selectedBatchId } : undefined;
      const [sumRes, chartRes, recRes] = await Promise.all([
        api.get('/dashboard/summary', { params }),
        api.get('/dashboard/charts', { params }),
        api.get('/dashboard/recent', { params }),
      ]);
      setSummary(sumRes.data.data);
      setCharts(chartRes.data.data);
      setRecent(recRes.data.data);
    } catch (err: any) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [selectedBatchId, batchVersion]);

  const sectionAnim = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppLayout pageTitle={t('dashboard.pageTitle')} immersive>
      {/* Floating Hero Greeting directly over the panoramic sunrise farm backdrop */}
      <motion.div
        {...sectionAnim(0)}
        className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2 pb-6"
      >
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2B20]/65 backdrop-blur-md border border-[#C5A46D]/55 text-[11px] font-semibold text-[#F6E6C6] tracking-wide shadow-sm">
            <Sparkles className="w-3 h-3 text-[#C5A46D]" />
            <span>{t('dashboard.liveOverviewBadge')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
            {t('dashboard.welcomeHeading', { name: user?.name || t('common.roleAdmin') })}
          </h2>
          <p className="text-xs sm:text-sm text-[#E8EFE9]/95 max-w-2xl drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]">
            {t('dashboard.welcomeSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Button
            variant="gold"
            size="sm"
            onClick={fetchDashboard}
            loading={loading}
            className="rounded-xl px-4 py-2 shadow-[0_8px_20px_rgba(197,164,109,0.35)]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('common.refreshData')}
          </Button>
        </div>
      </motion.div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {loading || !summary ? (
        <Card glass className="py-6">
          <LoadingState message={t('dashboard.loadingMessage')} />
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Row 1: Primary Financial Highlights */}
          <motion.div {...sectionAnim(0.05)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title={t('dashboard.totalRevenue')}
              value={formatCurrency(summary.totalRevenue)}
              numericValue={Number(summary.totalRevenue || 0)}
              formatter={formatCurrency}
              subtitle={t('dashboard.salesSummary', { count: summary.totalSalesCount, qty: formatNumber(summary.totalQuantitySold) })}
              icon={IndianRupee}
              accent="gold"
              variant="emerald"
              showSparkline
            />
            <StatCard
              title={t('dashboard.totalBusinessExpenses')}
              value={formatCurrency(summary.totalBusinessExpenses)}
              numericValue={Number(summary.totalBusinessExpenses || 0)}
              formatter={formatCurrency}
              subtitle={t('dashboard.expensesSubtitle')}
              icon={Receipt}
              accent="green"
              variant="deep-emerald"
              showSparkline
            />
            <StatCard
              title={t('dashboard.netProfit')}
              value={formatCurrency(summary.netProfit)}
              numericValue={Number(summary.netProfit || 0)}
              formatter={formatCurrency}
              subtitle={summary.netProfit >= 0 ? t('dashboard.operatingSurplus') : t('dashboard.netInvestmentDeficit')}
              icon={LineChartIcon}
              accent="gold"
              variant="gold"
              showSparkline
            />
            <StatCard
              title={t('dashboard.currentInventory')}
              value={`${formatNumber(summary.currentInventory)} ${t('common.kg')}`}
              numericValue={Number(summary.currentInventory || 0)}
              formatter={(v) => `${formatNumber(Math.round(v))} ${t('common.kg')}`}
              subtitle={t('dashboard.outOfProcured', { qty: formatNumber(summary.totalPurchasedQuantity) })}
              icon={Warehouse}
              accent="green"
              variant="emerald"
              showSparkline
            />
          </motion.div>

          {/* Row 2: Operational Breakdown Cards */}
          <motion.div {...sectionAnim(0.1)} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              glass
              title={t('dashboard.totalFarmers')}
              value={formatNumber(summary.totalFarmers)}
              numericValue={Number(summary.totalFarmers || 0)}
              formatter={(v) => formatNumber(Math.round(v))}
              subtitle={t('dashboard.registeredSuppliers')}
              icon={Users}
              accent="green"
            />
            <StatCard
              glass
              title={t('dashboard.tobaccoPurchases')}
              value={formatNumber(summary.totalTobaccoPurchases)}
              numericValue={Number(summary.totalTobaccoPurchases || 0)}
              formatter={(v) => formatNumber(Math.round(v))}
              subtitle={`${t('common.total')}: ${formatCurrency(summary.totalPurchaseCost)}`}
              icon={ShoppingBag}
              accent="gold"
            />
            <StatCard
              glass
              title={t('dashboard.purchasedQuantity')}
              value={`${formatNumber(summary.totalPurchasedQuantity)} ${t('common.kg')}`}
              numericValue={Number(summary.totalPurchasedQuantity || 0)}
              formatter={(v) => `${formatNumber(Math.round(v))} ${t('common.kg')}`}
              subtitle={t('dashboard.netWeightProcured')}
              icon={Scale}
              accent="neutral"
            />
            <StatCard
              glass
              title={t('dashboard.totalSalesOrders')}
              value={formatNumber(summary.totalSalesCount)}
              numericValue={Number(summary.totalSalesCount || 0)}
              formatter={(v) => formatNumber(Math.round(v))}
              subtitle={t('dashboard.invoicesIssued')}
              icon={TrendingUp}
              accent="green"
            />
          </motion.div>

          {/* Row 3: Cost Centers & Payroll */}
          <motion.div {...sectionAnim(0.15)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              glass
              title={t('dashboard.processingExpenses')}
              value={formatCurrency(summary.totalProcessingExpenses)}
              numericValue={Number(summary.totalProcessingExpenses || 0)}
              formatter={formatCurrency}
              subtitle={t('nav.processing')}
              icon={Factory}
              accent="neutral"
            />
            <StatCard
              glass
              title={t('dashboard.workerSalaries')}
              value={formatCurrency(summary.totalWorkerSalaries)}
              numericValue={Number(summary.totalWorkerSalaries || 0)}
              formatter={formatCurrency}
              subtitle={`${t('common.pending')}: ${formatCurrency(summary.pendingWorkerSalaries)}`}
              icon={Wallet}
              accent="green"
            />
            <StatCard
              glass
              title={t('dashboard.karuppattiExpenses')}
              value={formatCurrency(summary.totalKaruppattiExpenses)}
              numericValue={Number(summary.totalKaruppattiExpenses || 0)}
              formatter={formatCurrency}
              subtitle={t('stages.ambram')}
              icon={Package}
              accent="gold"
            />
            <StatCard
              glass
              title={t('dashboard.outstandingAdvances')}
              value={formatCurrency(summary.totalOutstandingAdvance)}
              numericValue={Number(summary.totalOutstandingAdvance || 0)}
              formatter={formatCurrency}
              subtitle={t('nav.advances')}
              icon={AlertTriangle}
              accent="red"
            />
          </motion.div>

          {/* Charts Grid: 6 Required Business Visualizations */}
          {charts && (
            <motion.div {...sectionAnim(0.2)} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 1. Profit & Loss Trend Chart */}
              <Card glass className="p-6">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#0B2B20] tracking-tight">
                      {t('dashboard.monthlyTrends')}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#F7F5EE] border border-[#E4E7DF] text-[11px] font-semibold text-[#176B45]">
                    Monthly Trend
                  </span>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={charts.monthlyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAEDE6" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={LUXURY_TOOLTIP_STYLE} formatter={(v: any) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="sales" name="Sales Revenue" stroke="#176B45" strokeWidth={2.75} dot={{ r: 3.5, fill: '#176B45' }} activeDot={{ r: 5 }} />
                      <Line type="monotone" dataKey="purchases" name="Purchases" stroke="#C5A46D" strokeWidth={2.25} dot={{ r: 3, fill: '#C5A46D' }} />
                      <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#0B2B20" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 2. Daily Tobacco Purchase Chart */}
              <Card glass className="p-6">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#0B2B20] tracking-tight">
                      {t('dashboard.dailyPurchases')}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#F7F5EE] border border-[#E4E7DF] text-[11px] font-semibold text-[#176B45]">
                    14 Days
                  </span>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts.dailyPurchases}>
                      <defs>
                        <linearGradient id="dailyPurchaseGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#176B45" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#176B45" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAEDE6" vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={LUXURY_TOOLTIP_STYLE} formatter={(v: any, name: any) => (name === 'Quantity (Kg)' ? `${formatNumber(v)} Kg` : formatCurrency(v))} />
                      <Area type="monotone" dataKey="quantity" name="Quantity (Kg)" stroke="#176B45" fill="url(#dailyPurchaseGrad)" strokeWidth={2.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 3. Monthly Purchases vs Sales Chart */}
              <Card glass className="p-6">
                <div className="mb-5">
                  <h3 className="text-base font-bold text-[#0B2B20] tracking-tight">
                    Monthly Purchases &amp; Sales Comparison
                  </h3>
                  <p className="text-xs text-[#6A7870] mt-0.5">
                    Procurement outlay compared with realized sales revenue
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.monthlyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAEDE6" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={LUXURY_TOOLTIP_STYLE} formatter={(v: any) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="purchases" name="Monthly Purchases" fill="#C5A46D" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="sales" name="Monthly Sales" fill="#176B45" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 4. Inventory Status Chart */}
              <Card glass className="p-6">
                <div className="mb-5">
                  <h3 className="text-base font-bold text-[#0B2B20] tracking-tight">
                    {t('dashboard.inventoryStatus')}
                  </h3>
                  <p className="text-xs text-[#6A7870] mt-0.5">
                    Current stock quantity (Kg) across warehouse lifecycle stages
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.inventoryStatusBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAEDE6" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="status" type="category" width={130} tick={{ fontSize: 11, fill: '#26342D' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={LUXURY_TOOLTIP_STYLE} formatter={(v: any) => `${formatNumber(v)} Kg`} />
                      <Bar dataKey="totalQuantity" name="Stock (Kg)" fill="#0B2B20" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 5. Monthly Operational Expense Trend */}
              <Card glass className="p-6">
                <div className="mb-5">
                  <h3 className="text-base font-bold text-[#0B2B20] tracking-tight">
                    Monthly Operational Expenses
                  </h3>
                  <p className="text-xs text-[#6A7870] mt-0.5">
                    Processing labour, salaries, karuppatti, and overhead trends
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.monthlyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAEDE6" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#6A7870' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={LUXURY_TOOLTIP_STYLE} formatter={(v: any) => formatCurrency(v)} />
                      <Bar dataKey="expenses" name="Operating Expenses" fill="#B59050" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 6. Expense Category Breakdown */}
              <Card glass className="p-6">
                <div className="mb-5">
                  <h3 className="text-base font-bold text-[#0B2B20] tracking-tight">
                    {t('dashboard.expenseBreakdown')}
                  </h3>
                  <p className="text-xs text-[#6A7870] mt-0.5">
                    Proportion of operational costs across categories
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.expenseCategoryBreakdown}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={96}
                        paddingAngle={2.5}
                      >
                        {charts.expenseCategoryBreakdown.map((_: any, idx: number) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={LUXURY_TOOLTIP_STYLE} formatter={(v: any) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </motion.div>
          )}

          {/* Operational Activity Tables */}
          {recent && (
            <motion.div {...sectionAnim(0.25)} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Purchases */}
              <Card glass className="overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E4E7DF] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Leaf className="w-4 h-4 text-[#176B45]" />
                    <h3 className="text-sm font-bold text-[#0B2B20]">{t('dashboard.recentPurchases')}</h3>
                  </div>
                  <Link href="/purchases" className="text-xs font-semibold text-[#176B45] flex items-center gap-1 hover:underline">
                    {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F7F5EE] text-[11px] text-[#6A7870] uppercase tracking-wider">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">{t('purchases.farmer')}</th>
                        <th className="text-left px-5 py-3 font-semibold">{t('common.date')}</th>
                        <th className="text-right px-5 py-3 font-semibold">{t('purchases.quantity')}</th>
                        <th className="text-right px-5 py-3 font-semibold">{t('common.total')}</th>
                        <th className="text-center px-5 py-3 font-semibold">{t('common.status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE6]">
                      {recent.recentPurchases.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center py-7 text-xs text-[#6A7870]">{t('dashboard.noDataYet')}</td>
                        </tr>
                      ) : (
                        recent.recentPurchases.map((p: any) => (
                          <tr key={p.id} className="hover:bg-[#F7F5EE]/75 transition-colors">
                            <td className="px-5 py-3.5 font-medium text-[#0B2B20]">{p.farmerName}</td>
                            <td className="px-5 py-3.5 text-[#6A7870]">{formatDate(p.purchaseDate)}</td>
                            <td className="px-5 py-3.5 text-right tabular-nums">{formatNumber(p.tobaccoQuantity)} {p.quantityUnit}</td>
                            <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#0B2B20]">{formatCurrency(p.totalPurchaseCost)}</td>
                            <td className="px-5 py-3.5 text-center"><PaymentStatusBadge status={p.paymentStatus} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Recent Sales */}
              <Card glass className="overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E4E7DF] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#176B45]" />
                    <h3 className="text-sm font-bold text-[#0B2B20]">{t('dashboard.recentSales')}</h3>
                  </div>
                  <Link href="/sales" className="text-xs font-semibold text-[#176B45] flex items-center gap-1 hover:underline">
                    {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F7F5EE] text-[11px] text-[#6A7870] uppercase tracking-wider">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">{t('sales.buyer')}</th>
                        <th className="text-left px-5 py-3 font-semibold">{t('inventory.batchCol')}</th>
                        <th className="text-right px-5 py-3 font-semibold">{t('sales.totalWeight')}</th>
                        <th className="text-right px-5 py-3 font-semibold">{t('common.amount')}</th>
                        <th className="text-center px-5 py-3 font-semibold">{t('common.status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE6]">
                      {recent.recentSales.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center py-7 text-xs text-[#6A7870]">{t('dashboard.noDataYet')}</td>
                        </tr>
                      ) : (
                        recent.recentSales.map((s: any) => (
                          <tr key={s.id} className="hover:bg-[#F7F5EE]/75 transition-colors">
                            <td className="px-5 py-3.5 font-medium text-[#0B2B20]">{s.customerName}</td>
                            <td className="px-5 py-3.5 text-xs font-mono text-[#176B45]">{s.batchNumber}</td>
                            <td className="px-5 py-3.5 text-right tabular-nums">{formatNumber(s.quantitySold)} {s.quantityUnit}</td>
                            <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#176B45]">{formatCurrency(s.totalSaleAmount)}</td>
                            <td className="px-5 py-3.5 text-center"><PaymentStatusBadge status={s.paymentStatus} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Inventory Overview */}
              <Card glass className="overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E4E7DF] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Warehouse className="w-4 h-4 text-[#176B45]" />
                    <h3 className="text-sm font-bold text-[#0B2B20]">{t('dashboard.recentBatches')}</h3>
                  </div>
                  <Link href="/inventory" className="text-xs font-semibold text-[#176B45] flex items-center gap-1 hover:underline">
                    {t('nav.inventory')} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F7F5EE] text-[11px] text-[#6A7870] uppercase tracking-wider">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">{t('inventory.batchCol')}</th>
                        <th className="text-left px-5 py-3 font-semibold">{t('purchases.farmer')}</th>
                        <th className="text-right px-5 py-3 font-semibold">{t('common.currentStock')}</th>
                        <th className="text-left px-5 py-3 font-semibold">{t('common.stage')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE6]">
                      {recent.recentBatches.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center py-7 text-xs text-[#6A7870]">{t('dashboard.noDataYet')}</td>
                        </tr>
                      ) : (
                        recent.recentBatches.map((b: any) => (
                          <tr key={b.id} className="hover:bg-[#F7F5EE]/75 transition-colors">
                            <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#176B45]">{b.batchNumber}</td>
                            <td className="px-5 py-3.5 text-[#0B2B20]">{b.farmerName}</td>
                            <td className="px-5 py-3.5 text-right font-semibold tabular-nums">{formatNumber(b.currentQuantity)} / {formatNumber(b.initialQuantity)} {b.quantityUnit}</td>
                            <td className="px-5 py-3.5"><Badge variant="green">{tStage(b.processingStatus)}</Badge></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Outstanding Worker Advances & Pending Salaries */}
              <Card glass className="overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E4E7DF] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#C5A46D]" />
                    <h3 className="text-sm font-bold text-[#0B2B20]">{t('dashboard.topOutstandingAdvances')}</h3>
                  </div>
                  <Link href="/advances" className="text-xs font-semibold text-[#176B45] flex items-center gap-1 hover:underline">
                    {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F7F5EE] text-[11px] text-[#6A7870] uppercase tracking-wider">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">{t('workers.workerName')}</th>
                        <th className="text-left px-5 py-3 font-semibold">{t('workers.category')}</th>
                        <th className="text-right px-5 py-3 font-semibold">{t('salaries.advanceBalance')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE6]">
                      {recent.topOutstandingAdvances.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-center py-7 text-xs text-[#6A7870]">{t('dashboard.noDataYet')}</td>
                        </tr>
                      ) : (
                        recent.topOutstandingAdvances.map((w: any) => (
                          <tr key={w.id} className="hover:bg-[#F7F5EE]/75 transition-colors">
                            <td className="px-5 py-3.5 font-medium text-[#0B2B20]">{w.name}</td>
                            <td className="px-5 py-3.5"><Badge variant="gold">{tCategory(w.workerType)}</Badge></td>
                            <td className="px-5 py-3.5 text-right font-bold tabular-nums text-red-700">{formatCurrency(w.outstandingAdvance)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </motion.div>
          )}
        </div>
      )}
    </AppLayout>
  );
}

