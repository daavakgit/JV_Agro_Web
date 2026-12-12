'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import {
  Card,
  PageHeader,
  LoadingState,
  EmptyState,
  AlertBanner,
  PaymentStatusBadge,
  StatCard,
  Button,
  Modal,
  TablePagination,
} from '@/components/ui';
import { Wallet, IndianRupee, HandCoins, Printer } from 'lucide-react';

const SAL_PAGE_SIZE = 10;

export default function WorkerSalariesPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/worker-portal/salaries');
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

  const salaries: any[] = data?.salaries || [];
  const summary = data?.summary || {};
  const totalPages = Math.max(1, Math.ceil(salaries.length / SAL_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedSalaries = salaries.slice(
    (currentPage - 1) * SAL_PAGE_SIZE,
    currentPage * SAL_PAGE_SIZE
  );

  return (
    <WorkerLayout pageTitle="My Salary">
      <PageHeader
        title="My Weekly Salary History"
        description="View your weekly salary statements, advance deductions, and print official J&V Agro salary receipts."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Total Gross Salary"
          value={formatCurrency(summary.totalGrossEarned || 0)}
          icon={IndianRupee}
          accent="dark"
        />
        <StatCard
          title="Total Amount Paid"
          value={formatCurrency(summary.totalAmountPaid || 0)}
          icon={Wallet}
          accent="green"
        />
        <StatCard
          title="Advance Deducted"
          value={formatCurrency(summary.totalAdvanceDeducted || 0)}
          icon={HandCoins}
          accent="gold"
        />
        <StatCard
          title="Current Advance Balance"
          value={formatCurrency(summary.currentOutstandingAdvance || 0)}
          icon={HandCoins}
          accent="red"
        />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading your salary statements..." />
        ) : salaries.length === 0 ? (
          <EmptyState
            title="No salary slips yet"
            description="Your weekly salary statements will appear here once finalized by the Managing Director."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                  <tr>
                    <th className="text-left px-4 py-3.5 font-semibold">Salary Week</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Slip #</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Gross Salary</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Advance Deducted</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Net Salary</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Amount Paid</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Remaining Salary</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Payment Status</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Receipt</th>
                  </tr>
                </thead>
                <tbody
                  key={`wsal-page-${currentPage}`}
                  className={`divide-y divide-[#E5E9E2] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedSalaries.map((sal: any, idx: number) => (
                    <tr
                      key={sal.id}
                      style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                      className="jv-stagger-row hover:bg-[#F8F7F0]/60"
                    >
                      <td className="px-4 py-3.5 font-medium text-[#202B24] whitespace-nowrap">
                        {sal.periodLabel}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">
                        {sal.salaryNumber}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold">
                        {formatCurrency(sal.grossSalary)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[#9B7523] font-semibold">
                        -{formatCurrency(sal.advanceDeduction)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold">
                        {formatCurrency(sal.netSalary)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-[#173F2A]">
                        {formatCurrency(sal.amountPaid)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-red-700 font-semibold">
                        {formatCurrency(sal.remainingSalary)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <PaymentStatusBadge status={sal.paymentStatus} />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Button size="sm" variant="outline" onClick={() => openReceipt(sal.id)}>
                          <Printer className="w-3.5 h-3.5" />
                          View / Print
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              currentPage={currentPage}
              totalItems={salaries.length}
              pageSize={SAL_PAGE_SIZE}
              itemLabel="salary slips"
              onPageChange={(nextPage, direction) => {
                setPageDirection(direction);
                setPage(nextPage);
              }}
            />
          </>
        )}
      </Card>

      {/* Printable Salary Receipt Modal */}
      <Modal
        isOpen={!!receipt}
        onClose={() => setReceipt(null)}
        title="Weekly Salary Receipt"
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
              <p className="text-xs text-[#7A857D] mt-1">Official Worker Salary Receipt</p>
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
              <div>
                <span className="text-[#7A857D] block">Payment Method</span>
                <strong>{receipt.paymentMethod || 'CASH'}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#7A857D] block">Status</span>
                <strong className="text-emerald-700">{receipt.paymentStatus}</strong>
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
              {Number(receipt.remainingSalary) > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#E5E9E2] text-amber-700">
                  <span>Remaining Salary</span>
                  <strong>{formatCurrency(receipt.remainingSalary)}</strong>
                </div>
              )}
              <div className="flex justify-between px-4 py-2.5 text-red-700">
                <span>Remaining Advance Balance</span>
                <strong>{formatCurrency(receipt.outstandingAdvance)}</strong>
              </div>
            </div>

            {Array.isArray(receipt.workLogs) && receipt.workLogs.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase text-[#7A857D] mb-1.5">
                  Included Work Records ({receipt.workLogs.length})
                </p>
                <div className="border border-[#E5E9E2] rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8F7F0] text-[#7A857D]">
                      <tr>
                        <th className="text-left px-3 py-2">Date</th>
                        <th className="text-left px-3 py-2">Work</th>
                        <th className="text-right px-3 py-2">Units</th>
                        <th className="text-right px-3 py-2">Earned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9E2]">
                      {receipt.workLogs.map((l: any) => (
                        <tr key={l.id}>
                          <td className="px-3 py-1.5">{formatDate(l.date)}</td>
                          <td className="px-3 py-1.5">{l.workType}</td>
                          <td className="px-3 py-1.5 text-right">{l.unitsCount}</td>
                          <td className="px-3 py-1.5 text-right font-semibold">
                            {formatCurrency(l.totalEarnings)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2] no-print">
              <Button variant="secondary" onClick={() => setReceipt(null)}>
                Done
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

