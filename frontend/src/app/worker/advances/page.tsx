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
  Badge,
  StatCard,
  TablePagination,
} from '@/components/ui';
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
      <PageHeader
        title="My Advance Ledger"
        description="Track every advance you received and every deduction recovered through weekly salary statements."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Total Advance Received"
          value={formatCurrency(summary.totalAdvancesIssued || 0)}
          icon={HandCoins}
          accent="gold"
        />
        <StatCard
          title="Total Advance Recovered"
          value={formatCurrency(summary.totalRecoveredFromSalary || 0)}
          icon={HandCoins}
          accent="green"
        />
        <StatCard
          title="Remaining Advance Balance"
          value={formatCurrency(summary.currentOutstandingAdvance || 0)}
          icon={HandCoins}
          accent="red"
        />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading your advance transactions..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No advance transactions"
            description="You have no recorded salary advances or advance deductions."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                  <tr>
                    <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Transaction Type</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Reference #</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Method</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Amount</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Balance After</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody
                  key={`wadv-page-${currentPage}`}
                  className={`divide-y divide-[#E5E9E2] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedEvents.map((ev: any, idx: number) => (
                    <tr
                      key={ev.id || idx}
                      style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                      className="jv-stagger-row hover:bg-[#F8F7F0]/60"
                    >
                      <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">
                        {formatDate(ev.date)}
                      </td>
                      <td className="px-4 py-3.5">
                        {ev.entryType === 'ADVANCE_GIVEN' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#9B7523]">
                            <ArrowUpRight className="w-4 h-4" /> Advance Received
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <ArrowDownLeft className="w-4 h-4" /> Deducted from Salary
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#245C3A]">
                        {ev.referenceNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="neutral">{ev.paymentMethod || 'CASH'}</Badge>
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-bold ${
                          ev.entryType === 'ADVANCE_GIVEN' ? 'text-[#9B7523]' : 'text-emerald-700'
                        }`}
                      >
                        {ev.entryType === 'ADVANCE_GIVEN' ? '+' : '-'}
                        {formatCurrency(Math.abs(Number(ev.amount) || 0))}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#202B24]">
                        {formatCurrency(ev.runningBalance || 0)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#7A857D]">{ev.notes}</td>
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
      </Card>
    </WorkerLayout>
  );
}
