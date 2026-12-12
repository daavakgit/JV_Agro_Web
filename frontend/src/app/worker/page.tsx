'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import {
  Card,
  StatCard,
  LoadingState,
  AlertBanner,
  Badge,
  PaymentStatusBadge,
  Button,
  Modal,
} from '@/components/ui';
import {
  Wallet,
  HandCoins,
  IndianRupee,
  Clock,
  ClipboardList,
  Printer,
  ArrowRight,
  UserCheck,
} from 'lucide-react';

export default function WorkerDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<any>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/worker-portal/dashboard');
        setData(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const openReceipt = async (salaryId: string) => {
    try {
      const res = await api.get(`/worker-portal/salaries/${salaryId}`);
      setReceipt(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const profile = data?.profile;
  const cards = data?.cards || {};
  const isPieceRate = profile?.wageCalculationType === 'PUDI_COUNT';

  return (
    <WorkerLayout pageTitle="My Dashboard">
      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <LoadingState message="Loading your salary and work summary..." />
      ) : !data ? null : (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <Card className="p-5 sm:p-6 bg-white border-[#E5E9E2]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#245C3A]">
                  Welcome Back • {profile.workerCode}
                </p>
                <h2 className="text-2xl font-bold text-[#173F2A] mt-0.5">{profile.name}</h2>
                <p className="text-sm text-[#7A857D] mt-1">
                  Current Week: <strong className="text-[#202B24]">{data.currentWeek?.periodLabel}</strong>
                  {' • '}
                  {isPieceRate ? 'Piece Rate' : 'Daily Wage'} ({formatCurrency(profile.defaultRate)}
                  {isPieceRate ? '/pudi' : '/day'})
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/worker/salaries">
                  <Button size="sm" variant="secondary">
                    <Wallet className="w-4 h-4" /> My Salary History
                  </Button>
                </Link>
                <Link href="/worker/profile">
                  <Button size="sm" variant="outline">
                    <UserCheck className="w-4 h-4" /> My Profile
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          {/* 5 Worker Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <StatCard
              title="This Week's Earned Salary"
              value={formatCurrency(cards.thisWeekEarnedSalary)}
              subtitle={data.currentWeek?.periodLabel}
              icon={IndianRupee}
              accent="green"
            />
            <StatCard
              title="Total Salary Received"
              value={formatCurrency(cards.totalSalaryReceived)}
              subtitle="All paid statements"
              icon={Wallet}
              accent="dark"
            />
            <StatCard
              title="Outstanding Advance"
              value={formatCurrency(cards.currentOutstandingAdvance)}
              subtitle="Remaining advance balance"
              icon={HandCoins}
              accent="gold"
            />
            <StatCard
              title={isPieceRate ? "This Week's Work Units" : "This Week's Work Days"}
              value={
                isPieceRate
                  ? `${formatNumber(cards.thisWeekWorkUnits)} pudi`
                  : `${formatNumber(cards.thisWeekWorkDays)} days`
              }
              subtitle={`${cards.thisWeekWorkDays || 0} day(s) logged this week`}
              icon={ClipboardList}
              accent="green"
            />
            <StatCard
              title="Pending Salary"
              value={formatCurrency(cards.pendingSalary)}
              subtitle={
                cards.pendingSalary > 0 ? 'Unsettled / balance due' : 'All settled'
              }
              icon={Clock}
              accent={cards.pendingSalary > 0 ? 'red' : 'green'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* B. This Week's Work Logs */}
            <Card className="overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5E9E2] bg-[#F8F7F0] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#173F2A]">This Week&apos;s Work Log</h3>
                  <p className="text-xs text-[#7A857D]">{data.currentWeek?.periodLabel}</p>
                </div>
                <Link
                  href="/worker/work-logs"
                  className="text-xs font-semibold text-[#245C3A] hover:underline inline-flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {!data.thisWeekLogs?.length ? (
                <div className="p-8 text-center text-sm text-[#7A857D]">
                  No daily work records logged yet for this week.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F0]/60 text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                      <tr>
                        <th className="text-left px-4 py-2.5">Date</th>
                        <th className="text-left px-4 py-2.5">Work Type</th>
                        <th className="text-right px-4 py-2.5">Units</th>
                        <th className="text-right px-4 py-2.5">Earned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {data.thisWeekLogs.map((log: any) => (
                        <tr key={log.id}>
                          <td className="px-4 py-3 text-[#7A857D] whitespace-nowrap">
                            {formatDate(log.date)}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#202B24]">{log.workType}</td>
                          <td className="px-4 py-3 text-right">
                            {formatNumber(log.unitsCount)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#245C3A]">
                            {formatCurrency(log.totalEarnings)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* C. Recent Weekly Salary Statements */}
            <Card className="overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5E9E2] bg-[#F8F7F0] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#173F2A]">My Recent Salary Statements</h3>
                  <p className="text-xs text-[#7A857D]">Finalized weekly payouts &amp; receipts</p>
                </div>
                <Link
                  href="/worker/salaries"
                  className="text-xs font-semibold text-[#245C3A] hover:underline inline-flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {!data.recentSalaries?.length ? (
                <div className="p-8 text-center text-sm text-[#7A857D]">
                  No weekly salary statements finalized yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E9E2]">
                  {data.recentSalaries.map((sal: any) => (
                    <div
                      key={sal.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-mono text-xs font-bold text-[#245C3A]">
                          {sal.salaryNumber}
                        </p>
                        <p className="text-xs text-[#7A857D]">{sal.periodLabel}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-[#173F2A]">
                          Paid {formatCurrency(sal.amountPaid)}
                        </p>
                        <p className="text-[11px] text-[#7A857D]">
                          Gross {formatCurrency(sal.grossSalary)} • Deducted{' '}
                          {formatCurrency(sal.advanceDeduction)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <PaymentStatusBadge status={sal.paymentStatus} />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openReceipt(sal.id)}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Receipt
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Printable Worker Salary Receipt */}
      <Modal
        isOpen={!!receipt}
        onClose={() => setReceipt(null)}
        title="My Weekly Salary Receipt"
        subtitle={receipt?.salaryNumber}
        size="md"
      >
        {receipt && (
          <div className="space-y-4 print-container">
            <div className="text-center border-b border-[#E5E9E2] pb-3">
              <h2 className="text-lg font-bold text-[#173F2A]">J&amp;V AGRO INDUSTRIES</h2>
              <p className="text-[11px] text-[#D4A84B] font-semibold uppercase tracking-widest">
                Rooted in Tradition. Built on Trust.
              </p>
              <p className="text-xs text-[#7A857D] mt-1">Worker Salary Payment Receipt</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8F7F0] p-3.5 rounded-xl border border-[#E5E9E2]">
              <div>
                <span className="text-[#7A857D] block">Receipt #</span>
                <strong className="font-mono text-[#245C3A]">{receipt.salaryNumber}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Payment Date</span>
                <strong>{formatDate(receipt.paymentDate || receipt.createdAt)}</strong>
              </div>
              <div>
                <span className="text-[#7A857D] block">Worker Name</span>
                <strong>{receipt.workerName}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Salary Week</span>
                <strong>{receipt.periodLabel}</strong>
              </div>
            </div>

            <div className="border border-[#E5E9E2] rounded-xl overflow-hidden text-sm">
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2]">
                <span>Gross Salary</span>
                <strong>{formatCurrency(receipt.grossSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2]">
                <span>Total Advance</span>
                <strong>{formatCurrency(receipt.totalAdvance)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-[#9B7523]">
                <span>Advance Deduction</span>
                <strong>-{formatCurrency(receipt.advanceDeduction)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] font-semibold">
                <span>Net Salary</span>
                <strong>{formatCurrency(receipt.netSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#245C3A]/10 font-bold text-[#173F2A] border-b border-[#E5E9E2]">
                <span>Amount Paid</span>
                <span>{formatCurrency(receipt.amountPaid)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-red-700">
                <span>Remaining Advance Balance</span>
                <strong>{formatCurrency(receipt.outstandingAdvance)}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setReceipt(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </WorkerLayout>
  );
}

