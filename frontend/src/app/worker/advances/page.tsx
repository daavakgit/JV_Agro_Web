'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import {
  WorkerCard,
  WorkerPageHeading,
  WorkerKpiCard,
  WorkerEmptyState,
  WorkerTableSkeleton,
} from '@/components/worker/WorkerPortalUi';
import { AlertBanner, TablePagination } from '@/components/ui';
import { HandCoins, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

const ADV_PAGE_SIZE = 10;

export default function WorkerAdvancesPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/worker-portal/advances');
        setData(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const summary = data?.summary || {};
  const events: any[] = data?.ledger || [];
  const totalPages = Math.max(1, Math.ceil(events.length / ADV_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedEvents = events.slice(
    (currentPage - 1) * ADV_PAGE_SIZE,
    currentPage * ADV_PAGE_SIZE
  );

  return (
    <WorkerLayout pageTitle="My Advances">
      <WorkerPageHeading
        title="My Advance Ledger"
        description="Track every advance you received and every deduction recovered through weekly salary statements."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <WorkerKpiCard
          title="Total Advance Received"
          value={formatCurrency(summary.totalAdvancesIssued || 0)}
          numericValue={Number(summary.totalAdvancesIssued) || 0}
          formatter={formatCurrency}
          icon={HandCoins}
          tone="bronze"
          delay={0.05}
        />
        <WorkerKpiCard
          title="Total Advance Recovered"
          value={formatCurrency(summary.totalRecoveredFromSalary || 0)}
          numericValue={Number(summary.totalRecoveredFromSalary) || 0}
          formatter={formatCurrency}
          icon={HandCoins}
          tone="charcoal"
          delay={0.1}
        />
        <WorkerKpiCard
          title="Remaining Advance Balance"
          value={formatCurrency(summary.currentOutstandingAdvance || 0)}
          numericValue={Number(summary.currentOutstandingAdvance) || 0}
          formatter={formatCurrency}
          icon={HandCoins}
          tone={Number(summary.currentOutstandingAdvance) > 0 ? 'alert' : 'stone'}
          delay={0.15}
        />
      </div>

      <WorkerCard className="overflow-hidden">
        {loading ? (
          <WorkerTableSkeleton rows={5} />
        ) : events.length === 0 ? (
          <WorkerEmptyState
            title="No advance transactions"
            description="You have no recorded salary advances or advance deductions."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[13.5px]">
                <thead className="bg-[#171A18] text-[10.5px] uppercase tracking-[0.14em] text-[#D8C29A] border-b border-[#B08D57]/60">
                  <tr>
                    <th className="text-left px-5 py-3.5 font-semibold">Date</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Transaction Type</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Reference #</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Method</th>
                    <th className="text-right px-5 py-3.5 font-semibold">Amount</th>
                    <th className="text-right px-5 py-3.5 font-semibold">Balance After</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody
                  key={`wadv-page-${currentPage}`}
                  className={`divide-y divide-[#EFECE4] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedEvents.map((ev: any, idx: number) => (
                    <tr
                      key={ev.id || idx}
                      style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                      className="jv-stagger-row even:bg-[#FAF8F4] hover:bg-[#F5F3ED]/85 transition-colors duration-200"
                    >
                      <td className="px-5 py-4 text-[#85877F] whitespace-nowrap">
                        {formatDate(ev.date)}
                      </td>
                      <td className="px-5 py-4">
                        {ev.entryType === 'ADVANCE_GIVEN' ? (
                          <span className="inline-flex items-center gap-1 font-medium text-[#8F6532]">
                            <ArrowUpRight className="w-4 h-4 text-[#B08D57]" /> Advance Received
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-[#242923]">
                            <ArrowDownLeft className="w-4 h-4 text-[#85877F]" /> Deducted from Salary
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs font-semibold text-[#B08D57]">
                        {ev.referenceNumber}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#F5F3ED] text-[#242923] border border-[#E8E3D9]">
                          {ev.paymentMethod || 'CASH'}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-4 text-right font-semibold tabular-nums ${
                          ev.entryType === 'ADVANCE_GIVEN' ? 'text-[#8F6532]' : 'text-[#242923]'
                        }`}
                      >
                        {ev.entryType === 'ADVANCE_GIVEN' ? '+' : '-'}
                        {formatCurrency(Math.abs(Number(ev.amount) || 0))}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-[#242923] tabular-nums">
                        {formatCurrency(ev.runningBalance || 0)}
                      </td>
                      <td className="px-5 py-4 text-xs text-[#85877F]">{ev.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              currentPage={currentPage}
              totalItems={events.length}
              pageSize={ADV_PAGE_SIZE}
              itemLabel="advance transactions"
              onPageChange={(nextPage, direction) => {
                setPageDirection(direction);
                setPage(nextPage);
              }}
            />
          </>
        )}
      </WorkerCard>
    </WorkerLayout>
  );
}
