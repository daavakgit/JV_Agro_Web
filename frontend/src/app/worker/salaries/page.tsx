'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import {
  WorkerCard,
  WorkerPageHeading,
  WorkerKpiCard,
  WorkerStatusBadge,
  WorkerEmptyState,
  WorkerTableSkeleton,
} from '@/components/worker/WorkerPortalUi';
import { AlertBanner, Modal, TablePagination } from '@/components/ui';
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
      <WorkerPageHeading
        title="My Weekly Salary History"
        description="View your weekly salary statements, advance deductions, and print official J&V Agro salary receipts."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <WorkerKpiCard
          title="Total Gross Salary"
          value={formatCurrency(summary.totalGrossEarned || 0)}
          numericValue={Number(summary.totalGrossEarned) || 0}
          formatter={formatCurrency}
          icon={IndianRupee}
          tone="charcoal"
          delay={0.05}
        />
        <WorkerKpiCard
          title="Total Amount Paid"
          value={formatCurrency(summary.totalAmountPaid || 0)}
          numericValue={Number(summary.totalAmountPaid) || 0}
          formatter={formatCurrency}
          icon={Wallet}
          tone="bronze"
          delay={0.1}
        />
        <WorkerKpiCard
          title="Advance Deducted"
          value={formatCurrency(summary.totalAdvanceDeducted || 0)}
          numericValue={Number(summary.totalAdvanceDeducted) || 0}
          formatter={formatCurrency}
          icon={HandCoins}
          tone="stone"
          delay={0.15}
        />
        <WorkerKpiCard
          title="Current Advance Balance"
          value={formatCurrency(summary.currentOutstandingAdvance || 0)}
          numericValue={Number(summary.currentOutstandingAdvance) || 0}
          formatter={formatCurrency}
          icon={HandCoins}
          tone={Number(summary.currentOutstandingAdvance) > 0 ? 'alert' : 'stone'}
          delay={0.2}
        />
      </div>

      <WorkerCard className="overflow-hidden">
        {loading ? (
          <WorkerTableSkeleton rows={5} />
        ) : salaries.length === 0 ? (
          <WorkerEmptyState
            title="No salary slips yet"
            description="Your weekly salary statements will appear here once finalized by the Managing Director."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[13.5px]">
                <thead className="bg-[#171A18] text-[10.5px] uppercase tracking-[0.14em] text-[#D8C29A] border-b border-[#B08D57]/60">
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
                  className={`divide-y divide-[#EFECE4] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedSalaries.map((sal: any, idx: number) => (
                    <tr
                      key={sal.id}
                      style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                      className="jv-stagger-row even:bg-[#FAF8F4] hover:bg-[#F5F3ED]/85 transition-colors duration-200"
                    >
                      <td className="px-4 py-4 font-medium text-[#242923] whitespace-nowrap">
                        {sal.periodLabel}
                      </td>
                      <td className="px-4 py-4 font-mono text-xs font-semibold text-[#B08D57]">
                        {sal.salaryNumber}
                      </td>
                      <td className="px-4 py-4 text-right font-medium text-[#242923] tabular-nums">
                        {formatCurrency(sal.grossSalary)}
                      </td>
                      <td className="px-4 py-4 text-right text-[#8F6532] font-medium tabular-nums">
                        -{formatCurrency(sal.advanceDeduction)}
                      </td>
                      <td className="px-4 py-4 text-right font-medium text-[#242923] tabular-nums">
                        {formatCurrency(sal.netSalary)}
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-[#242923] tabular-nums">
                        {formatCurrency(sal.amountPaid)}
                      </td>
                      <td className="px-4 py-4 text-right text-[#7C4A22] font-medium tabular-nums">
                        {formatCurrency(sal.remainingSalary)}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <WorkerStatusBadge status={sal.paymentStatus} />
                      </td>
                      <td className="px-4 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => openReceipt(sal.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#D8C29A] bg-[#FFFEFA] text-[#242923] hover:bg-[#171A18] hover:text-[#F5F3ED] hover:border-[#171A18] transition-colors duration-250 whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          View / Print
                        </button>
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
      </WorkerCard>

      {/* Printable Salary Receipt Modal */}
      <Modal
        isOpen={!!receipt}
        onClose={() => setReceipt(null)}
        title="Weekly Salary Receipt"
        subtitle={receipt?.salaryNumber}
        size="md"
        variant="worker"
        headerIcon={<Printer className="w-4 h-4" />}
      >
        {receipt && (
          <div className="space-y-4 print-container">
            <div className="text-center border-b border-[#E8E3D9] pb-3.5">
              <h2 className="text-lg font-semibold tracking-[0.06em] text-[#242923] uppercase">
                J&amp;V Agro Industries
              </h2>
              <p className="text-[10.5px] text-[#B08D57] font-medium uppercase tracking-[0.22em] mt-0.5">
                Rooted in Tradition. Built on Trust.
              </p>
              <p className="text-xs text-[#85877F] mt-1">Official Worker Salary Receipt</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F5F3ED] p-4 rounded-xl border border-[#E8E3D9]">
              <div>
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  Receipt #
                </span>
                <strong className="font-mono text-[#B08D57] mt-0.5 block">
                  {receipt.salaryNumber}
                </strong>
              </div>
              <div className="text-right">
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  Payment Date
                </span>
                <strong className="text-[#242923] mt-0.5 block">
                  {formatDate(receipt.paymentDate || receipt.createdAt)}
                </strong>
              </div>
              <div>
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  Worker Name
                </span>
                <strong className="text-[#242923] mt-0.5 block">{receipt.workerName}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  Salary Week
                </span>
                <strong className="text-[#242923] mt-0.5 block">{receipt.periodLabel}</strong>
              </div>
              <div>
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  Payment Method
                </span>
                <strong className="text-[#242923] mt-0.5 block">
                  {receipt.paymentMethod || 'CASH'}
                </strong>
              </div>
              <div className="text-right">
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  Status
                </span>
                <strong className="text-[#B08D57] mt-0.5 block">{receipt.paymentStatus}</strong>
              </div>
            </div>

            <div className="border border-[#E8E3D9] rounded-xl overflow-hidden text-sm bg-[#FFFEFA]">
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4]">
                <span className="text-[#85877F]">Gross Salary</span>
                <strong className="text-[#242923] tabular-nums">
                  {formatCurrency(receipt.grossSalary)}
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4]">
                <span className="text-[#85877F]">Total Advance</span>
                <strong className="text-[#242923] tabular-nums">
                  {formatCurrency(receipt.totalAdvance)}
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4] text-[#8F6532]">
                <span>Advance Deduction</span>
                <strong className="tabular-nums">-{formatCurrency(receipt.advanceDeduction)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4] font-medium text-[#242923]">
                <span>Net Salary</span>
                <strong className="tabular-nums">{formatCurrency(receipt.netSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#171A18] font-semibold text-[#F5F3ED] border-b border-[#2B302C]">
                <span>Amount Paid</span>
                <span className="text-[#D8C29A] tabular-nums">
                  {formatCurrency(receipt.amountPaid)}
                </span>
              </div>
              {Number(receipt.remainingSalary) > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4] text-[#8F6532]">
                  <span>Remaining Salary</span>
                  <strong className="tabular-nums">{formatCurrency(receipt.remainingSalary)}</strong>
                </div>
              )}
              <div className="flex justify-between px-4 py-2.5 text-[#7C4A22]">
                <span>Remaining Advance Balance</span>
                <strong className="tabular-nums">{formatCurrency(receipt.outstandingAdvance)}</strong>
              </div>
            </div>

            {Array.isArray(receipt.workLogs) && receipt.workLogs.length > 0 && (
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#85877F] mb-1.5">
                  Included Work Records ({receipt.workLogs.length})
                </p>
                <div className="border border-[#E8E3D9] rounded-xl overflow-hidden bg-[#FFFEFA]">
                  <table className="w-full text-xs">
                    <thead className="bg-[#171A18] text-[#D8C29A]">
                      <tr>
                        <th className="text-left px-3 py-2">Date</th>
                        <th className="text-left px-3 py-2">Work</th>
                        <th className="text-right px-3 py-2">Units</th>
                        <th className="text-right px-3 py-2">Earned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {receipt.workLogs.map((l: any) => (
                        <tr key={l.id}>
                          <td className="px-3 py-2 text-[#85877F]">{formatDate(l.date)}</td>
                          <td className="px-3 py-2 text-[#242923]">{l.workType}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{l.unitsCount}</td>
                          <td className="px-3 py-2 text-right font-semibold text-[#242923] tabular-nums">
                            {formatCurrency(l.totalEarnings)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E8E3D9] no-print">
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[#F5F3ED] border border-[#E8E3D9] hover:border-[#D8C29A] text-[#242923] transition-colors"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[#171A18] text-[#F5F3ED] hover:bg-[#242923] transition-colors"
              >
                <Printer className="w-4 h-4 text-[#D8C29A]" />
                Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </WorkerLayout>
  );
}
