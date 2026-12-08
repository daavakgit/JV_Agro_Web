'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  StatCard,
  PageHeader,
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

const CHART_COLORS = ['#245C3A', '#D4A84B', '#173F2A', '#5B8A6E', '#9B7523', '#7A857D', '#A3483B'];

export default function DashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [recent, setRecent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, chartRes, recRes] = await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/dashboard/charts'),
        api.get('/dashboard/recent'),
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
  }, []);

  return (
    <AppLayout pageTitle="Executive Dashboard">
      <PageHeader
        title="Business Overview"
        description="Live operational metrics and financial performance calculated directly from business records."
        actions={
          <Button variant="secondary" size="sm" onClick={fetchDashboard} loading={loading}>
            <RefreshCw className="w-4 h-4" />
            Refresh Data
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {loading || !summary ? (
        <LoadingState message="Calculating live financial & operational overview..." />
      ) : (
        <div className="space-y-6">
          {/* Row 1: Primary Financial Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Revenue"
              value={formatCurrency(summary.totalRevenue)}
              subtitle={`${summary.totalSalesCount} sales (${formatNumber(summary.totalQuantitySold)} Kg)`}
              icon={IndianRupee}
              accent="dark"
            />
            <StatCard
              title="Total Business Expenses"
              value={formatCurrency(summary.totalBusinessExpenses)}
              subtitle="Procurement, Labour, Salaries & Overhead"
              icon={Receipt}
              accent="gold"
            />
            <StatCard
              title="Net Profit"
              value={formatCurrency(summary.netProfit)}
              subtitle={summary.netProfit >= 0 ? 'Operating Surplus' : 'Net Investment / Deficit'}
              icon={LineChartIcon}
              accent={summary.netProfit >= 0 ? 'green' : 'red'}
            />
            <StatCard
              title="Current Inventory"
              value={`${formatNumber(summary.currentInventory)} Kg`}
              subtitle={`Out of ${formatNumber(summary.totalPurchasedQuantity)} Kg procured`}
              icon={Warehouse}
              accent="green"
            />
          </div>

          {/* Row 2: Operational Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              title="Total Farmers"
              value={formatNumber(summary.totalFarmers)}
              subtitle="Registered tobacco growers"
              icon={Users}
              accent="green"
            />
            <StatCard
              title="Tobacco Purchases"
              value={formatNumber(summary.totalTobaccoPurchases)}
              subtitle={`Total cost ${formatCurrency(summary.totalPurchaseCost)}`}
              icon={ShoppingBag}
              accent="gold"
            />
            <StatCard
              title="Purchased Quantity"
              value={`${formatNumber(summary.totalPurchasedQuantity)} Kg`}
              subtitle="Cumulative leaf procured"
              icon={Scale}
              accent="neutral"
            />
            <StatCard
              title="Total Sales Orders"
              value={formatNumber(summary.totalSalesCount)}
              subtitle={`Dispatched ${formatNumber(summary.totalQuantitySold)} Kg`}
              icon={TrendingUp}
              accent="green"
            />
          </div>

          {/* Row 3: Cost Centers & Payroll */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Processing Expenses"
              value={formatCurrency(summary.totalProcessingExpenses)}
              subtitle="All 6 processing stages"
              icon={Factory}
              accent="neutral"
            />
            <StatCard
              title="Worker Salaries Paid"
              value={formatCurrency(summary.totalWorkerSalaries)}
              subtitle={`Pending: ${formatCurrency(summary.pendingWorkerSalaries)}`}
              icon={Wallet}
              accent="green"
            />
            <StatCard
              title="Karuppatti Expenses"
              value={formatCurrency(summary.totalKaruppattiExpenses)}
              subtitle="Palm jaggery for Ambram"
              icon={Package}
              accent="gold"
            />
            <StatCard
              title="Outstanding Advances"
              value={formatCurrency(summary.totalOutstandingAdvance)}
              subtitle="Recoverable from weekly wages"
              icon={AlertTriangle}
              accent="red"
            />
          </div>

          {/* Charts Grid: 6 Required Business Visualizations */}
          {charts && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 1. Profit & Loss Trend Chart */}
              <Card className="p-5">
                <div className="mb-4">
                  <h3 className="text-base font-bold text-[#202B24]">
                    Profit &amp; Loss Overview (Monthly)
                  </h3>
                  <p className="text-xs text-[#7A857D]">
                    Sales Revenue vs Purchases &amp; Expenses vs Net Profit
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={charts.monthlyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E2" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <Tooltip formatter={(v: any) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="sales" name="Sales Revenue" stroke="#245C3A" strokeWidth={2.5} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="purchases" name="Purchases" stroke="#D4A84B" strokeWidth={2} />
                      <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#173F2A" strokeWidth={2} strokeDasharray="4 4" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 2. Daily Tobacco Purchase Chart */}
              <Card className="p-5">
                <div className="mb-4">
                  <h3 className="text-base font-bold text-[#202B24]">
                    Daily Tobacco Purchases (Last 14 Days)
                  </h3>
                  <p className="text-xs text-[#7A857D]">
                    Daily procurement quantity (Kg)
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts.dailyPurchases}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E2" />
                      <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <Tooltip formatter={(v: any, name: any) => (name === 'Quantity (Kg)' ? `${formatNumber(v)} Kg` : formatCurrency(v))} />
                      <Area type="monotone" dataKey="quantity" name="Quantity (Kg)" stroke="#245C3A" fill="#245C3A" fillOpacity={0.18} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 3. Monthly Purchases vs Sales Chart */}
              <Card className="p-5">
                <div className="mb-4">
                  <h3 className="text-base font-bold text-[#202B24]">
                    Monthly Purchases &amp; Sales Comparison
                  </h3>
                  <p className="text-xs text-[#7A857D]">
                    Procurement outlay compared with realized sales revenue
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.monthlyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E2" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <Tooltip formatter={(v: any) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="purchases" name="Monthly Purchases" fill="#D4A84B" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="sales" name="Monthly Sales" fill="#245C3A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 4. Inventory Status Chart */}
              <Card className="p-5">
                <div className="mb-4">
                  <h3 className="text-base font-bold text-[#202B24]">
                    Inventory Stock by Processing Stage
                  </h3>
                  <p className="text-xs text-[#7A857D]">
                    Current stock quantity (Kg) across warehouse lifecycle stages
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.inventoryStatusBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E2" />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <YAxis dataKey="status" type="category" width={130} tick={{ fontSize: 11, fill: '#202B24' }} />
                      <Tooltip formatter={(v: any) => `${formatNumber(v)} Kg`} />
                      <Bar dataKey="totalQuantity" name="Stock (Kg)" fill="#173F2A" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 5. Monthly Operational Expense Trend */}
              <Card className="p-5">
                <div className="mb-4">
                  <h3 className="text-base font-bold text-[#202B24]">
                    Monthly Operational Expenses
                  </h3>
                  <p className="text-xs text-[#7A857D]">
                    Processing labour, salaries, karuppatti, and overhead trends
                  </p>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.monthlyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E9E2" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#7A857D' }} />
                      <Tooltip formatter={(v: any) => formatCurrency(v)} />
                      <Bar dataKey="expenses" name="Operating Expenses" fill="#9B7523" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* 6. Expense Category Breakdown */}
              <Card className="p-5">
                <div className="mb-4">
                  <h3 className="text-base font-bold text-[#202B24]">
                    Expense Distribution by Category
                  </h3>
                  <p className="text-xs text-[#7A857D]">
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
                        innerRadius={55}
                        outerRadius={95}
                        paddingAngle={2}
                      >
                        {charts.expenseCategoryBreakdown.map((_: any, idx: number) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: any) => formatCurrency(v)} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          )}

          {/* Operational Activity Tables */}
          {recent && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Purchases */}
              <Card className="overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E9E2] flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#202B24]">Recent Tobacco Purchases</h3>
                  <Link href="/purchases" className="text-xs font-semibold text-[#245C3A] flex items-center gap-1 hover:underline">
                    View All <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F0] text-xs text-[#7A857D] uppercase">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold">Farmer</th>
                        <th className="text-left px-4 py-2.5 font-semibold">Date</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Qty</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Total Cost</th>
                        <th className="text-center px-4 py-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {recent.recentPurchases.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center py-6 text-xs text-[#7A857D]">No purchases recorded yet.</td>
                        </tr>
                      ) : (
                        recent.recentPurchases.map((p: any) => (
                          <tr key={p.id} className="hover:bg-[#F8F7F0]/50">
                            <td className="px-4 py-3 font-medium text-[#202B24]">{p.farmerName}</td>
                            <td className="px-4 py-3 text-[#7A857D]">{formatDate(p.purchaseDate)}</td>
                            <td className="px-4 py-3 text-right">{formatNumber(p.tobaccoQuantity)} {p.quantityUnit}</td>
                            <td className="px-4 py-3 text-right font-semibold">{formatCurrency(p.totalPurchaseCost)}</td>
                            <td className="px-4 py-3 text-center"><PaymentStatusBadge status={p.paymentStatus} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Recent Sales */}
              <Card className="overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E9E2] flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#202B24]">Recent Tobacco Sales</h3>
                  <Link href="/sales" className="text-xs font-semibold text-[#245C3A] flex items-center gap-1 hover:underline">
                    View All <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F0] text-xs text-[#7A857D] uppercase">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold">Customer</th>
                        <th className="text-left px-4 py-2.5 font-semibold">Batch</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Qty Sold</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Revenue</th>
                        <th className="text-center px-4 py-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {recent.recentSales.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center py-6 text-xs text-[#7A857D]">No sales recorded yet.</td>
                        </tr>
                      ) : (
                        recent.recentSales.map((s: any) => (
                          <tr key={s.id} className="hover:bg-[#F8F7F0]/50">
                            <td className="px-4 py-3 font-medium text-[#202B24]">{s.customerName}</td>
                            <td className="px-4 py-3 text-xs font-mono text-[#245C3A]">{s.batchNumber}</td>
                            <td className="px-4 py-3 text-right">{formatNumber(s.quantitySold)} {s.quantityUnit}</td>
                            <td className="px-4 py-3 text-right font-semibold text-[#245C3A]">{formatCurrency(s.totalSaleAmount)}</td>
                            <td className="px-4 py-3 text-center"><PaymentStatusBadge status={s.paymentStatus} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Inventory Overview */}
              <Card className="overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E9E2] flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#202B24]">Active Inventory Batches</h3>
                  <Link href="/inventory" className="text-xs font-semibold text-[#245C3A] flex items-center gap-1 hover:underline">
                    Manage Stock <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F0] text-xs text-[#7A857D] uppercase">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold">Batch #</th>
                        <th className="text-left px-4 py-2.5 font-semibold">Farmer</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Available</th>
                        <th className="text-left px-4 py-2.5 font-semibold">Stage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {recent.recentBatches.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center py-6 text-xs text-[#7A857D]">No warehouse batches found.</td>
                        </tr>
                      ) : (
                        recent.recentBatches.map((b: any) => (
                          <tr key={b.id} className="hover:bg-[#F8F7F0]/50">
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#245C3A]">{b.batchNumber}</td>
                            <td className="px-4 py-3 text-[#202B24]">{b.farmerName}</td>
                            <td className="px-4 py-3 text-right font-semibold">{formatNumber(b.currentQuantity)} / {formatNumber(b.initialQuantity)} {b.quantityUnit}</td>
                            <td className="px-4 py-3"><Badge variant="green">{b.processingStatus}</Badge></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Outstanding Worker Advances & Pending Salaries */}
              <Card className="overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E9E2] flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#202B24]">Outstanding Worker Advances</h3>
                  <Link href="/advances" className="text-xs font-semibold text-[#245C3A] flex items-center gap-1 hover:underline">
                    View Ledger <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F0] text-xs text-[#7A857D] uppercase">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold">Worker</th>
                        <th className="text-left px-4 py-2.5 font-semibold">Category</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Advance Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {recent.topOutstandingAdvances.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-center py-6 text-xs text-[#7A857D]">All worker advances are settled.</td>
                        </tr>
                      ) : (
                        recent.topOutstandingAdvances.map((w: any) => (
                          <tr key={w.id} className="hover:bg-[#F8F7F0]/50">
                            <td className="px-4 py-3 font-medium text-[#202B24]">{w.name}</td>
                            <td className="px-4 py-3"><Badge variant="gold">{w.workerType}</Badge></td>
                            <td className="px-4 py-3 text-right font-bold text-red-700">{formatCurrency(w.outstandingAdvance)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}

