'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import {
  WorkerCard,
  WorkerPageHeading,
  WorkerKpiCard,
  WorkerStatusBadge,
  WorkerEmptyState,
  WorkerTableSkeleton,
} from '@/components/worker/WorkerPortalUi';
import { AlertBanner, TablePagination } from '@/components/ui';
import { ClipboardList, IndianRupee, Calendar } from 'lucide-react';

const LOGS_PAGE_SIZE = 10;

export default function WorkerWorkLogsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [datePreset, setDatePreset] = useState<'THIS_WEEK' | 'THIS_MONTH' | 'ALL' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(toInputDate());
  const [page, setPage] = useState(1);
  const [pageDirection, setPageDirection] = useState<'next' | 'prev'>('next');

  const fetchLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { datePreset };
      if (datePreset === 'CUSTOM' && startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }
      const res = await api.get('/worker-portal/work-logs', { params });
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    if (datePreset !== 'CUSTOM' || (startDate && endDate)) {
      fetchLogs();
    }
  }, [datePreset, startDate, endDate]);

  const workLogs: any[] = data?.workLogs || [];
  const summary = data?.summary || { totalWorkDays: 0, totalUnits: 0, earned: 0 };
  const isPieceRate = data?.worker?.wageCalculationType === 'PUDI_COUNT';

  const totalPages = Math.max(1, Math.ceil(workLogs.length / LOGS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedLogs = workLogs.slice(
    (currentPage - 1) * LOGS_PAGE_SIZE,
    currentPage * LOGS_PAGE_SIZE
  );

  return (
    <WorkerLayout pageTitle="My Work Log">
      <WorkerPageHeading
        title="My Work Log History"
        description="Read-only record of your daily tobacco processing work, units completed, rates, and earnings."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <WorkerKpiCard
          title="Work Days Logged"
          value={summary.totalWorkDays || 0}
          numericValue={Number(summary.totalWorkDays) || 0}
          formatter={(v) => String(Math.round(v))}
          icon={Calendar}
          tone="charcoal"
          delay={0.05}
        />
        <WorkerKpiCard
          title={isPieceRate ? 'Total Units Completed' : 'Total Days Worked'}
          value={
            isPieceRate
              ? `${formatNumber(summary.totalUnits)} pudi`
              : `${formatNumber(summary.totalUnits)} days`
          }
          numericValue={Number(summary.totalUnits) || 0}
          formatter={(v) =>
            isPieceRate
              ? `${formatNumber(Math.round(v))} pudi`
              : `${formatNumber(Math.round(v))} days`
          }
          icon={ClipboardList}
          tone="stone"
          delay={0.1}
        />
        <WorkerKpiCard
          title="Total Earned Amount"
          value={formatCurrency(summary.earned || 0)}
          numericValue={Number(summary.earned) || 0}
          formatter={formatCurrency}
          icon={IndianRupee}
          tone="bronze"
          delay={0.15}
        />
      </div>

      {/* Date Range Filters */}
      <WorkerCard className="p-4 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          {(['THIS_WEEK', 'THIS_MONTH', 'ALL', 'CUSTOM'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setDatePreset(preset)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors duration-250 ${
                datePreset === preset
                  ? 'bg-[#171A18] text-[#F5F3ED] border-[#171A18]'
                  : 'bg-[#F5F3ED] text-[#242923] border-[#E8E3D9] hover:border-[#D8C29A] hover:bg-[#EFECE4]'
              }`}
            >
              {preset === 'THIS_WEEK'
                ? 'This Week'
                : preset === 'THIS_MONTH'
                ? 'This Month'
                : preset === 'ALL'
                ? 'All Time'
                : 'Custom Dates'}
            </button>
          ))}

          {datePreset === 'CUSTOM' && (
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[#E8E3D9] rounded-xl bg-[#FFFEFA] text-[#242923] focus:outline-none focus:border-[#B08D57]"
              />
              <span className="text-xs text-[#85877F]">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[#E8E3D9] rounded-xl bg-[#FFFEFA] text-[#242923] focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          )}
        </div>
      </WorkerCard>

      <WorkerCard className="overflow-hidden">
        {loading ? (
          <WorkerTableSkeleton rows={5} />
        ) : workLogs.length === 0 ? (
          <WorkerEmptyState
            title="No work records found"
            description="No work entries were recorded for the selected date filter."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[13.5px]">
                <thead className="bg-[#171A18] text-[10.5px] uppercase tracking-[0.14em] text-[#D8C29A] border-b border-[#B08D57]/60">
                  <tr>
                    <th className="text-left px-5 py-3.5 font-semibold">Date</th>
                    <th className="text-left px-5 py-3.5 font-semibold">Processing Work Type</th>
                    <th className="text-right px-5 py-3.5 font-semibold">Units / Days Worked</th>
                    <th className="text-right px-5 py-3.5 font-semibold">Rate</th>
                    <th className="text-right px-5 py-3.5 font-semibold">Earned Amount</th>
                    <th className="text-center px-5 py-3.5 font-semibold">Salary Status</th>
                  </tr>
                </thead>
                <tbody
                  key={`wlogs-page-${currentPage}`}
                  className={`divide-y divide-[#EFECE4] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedLogs.map((log: any, idx: number) => (
                    <tr
                      key={log.id}
                      style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                      className="jv-stagger-row even:bg-[#FAF8F4] hover:bg-[#F5F3ED]/85 transition-colors duration-200"
                    >
                      <td className="px-5 py-4 text-[#85877F] whitespace-nowrap">
                        {formatDate(log.date)}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#F5F3ED] text-[#242923] border border-[#E8E3D9]">
                          {log.workType}
                        </span>
                        {log.notes && (
                          <p className="text-xs text-[#85877F] mt-1">{log.notes}</p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right font-medium text-[#242923] tabular-nums">
                        {formatNumber(log.unitsCount)} {isPieceRate ? 'pudi' : 'day(s)'}
                      </td>
                      <td className="px-5 py-4 text-right text-[#85877F] tabular-nums">
                        {formatCurrency(log.rateApplied)}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-[#242923] tabular-nums">
                        {formatCurrency(log.totalEarnings)}
                      </td>
                      <td className="px-5 py-4 text-center">
                        {log.isLocked || log.salaryNumber ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#171A18]/[0.05] text-[#242923] border border-[#D8C29A] whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" />
                            Settled {log.salaryNumber ? `(${log.salaryNumber})` : ''}
                          </span>
                        ) : (
                          <WorkerStatusBadge status="PENDING" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              currentPage={currentPage}
              totalItems={workLogs.length}
              pageSize={LOGS_PAGE_SIZE}
              itemLabel="work records"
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
