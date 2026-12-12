'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate, toInputDate } from '@/lib/utils';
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
      <PageHeader
        title="My Work Log History"
        description="Read-only record of your daily tobacco processing work, units completed, rates, and earnings."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Work Days Logged"
          value={summary.totalWorkDays || 0}
          icon={Calendar}
          accent="dark"
        />
        <StatCard
          title={isPieceRate ? 'Total Units Completed' : 'Total Days Worked'}
          value={
            isPieceRate
              ? `${formatNumber(summary.totalUnits)} pudi`
              : `${formatNumber(summary.totalUnits)} days`
          }
          icon={ClipboardList}
          accent="gold"
        />
        <StatCard
          title="Total Earned Amount"
          value={formatCurrency(summary.earned || 0)}
          icon={IndianRupee}
          accent="green"
        />
      </div>

      {/* Date Range Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          {(['THIS_WEEK', 'THIS_MONTH', 'ALL', 'CUSTOM'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setDatePreset(preset)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                datePreset === preset
                  ? 'bg-[#245C3A] text-white border-[#245C3A]'
                  : 'bg-white text-[#202B24] border-[#E5E9E2] hover:bg-[#F8F7F0]'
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
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[#E5E9E2] rounded-lg bg-white"
              />
              <span className="text-xs text-[#7A857D]">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 text-xs border border-[#E5E9E2] rounded-lg bg-white"
              />
            </div>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message="Loading your daily work records..." />
        ) : workLogs.length === 0 ? (
          <EmptyState
            title="No work records found"
            description="No work entries were recorded for the selected date filter."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                  <tr>
                    <th className="text-left px-4 py-3.5 font-semibold">Date</th>
                    <th className="text-left px-4 py-3.5 font-semibold">Processing Work Type</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Units / Days Worked</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Rate</th>
                    <th className="text-right px-4 py-3.5 font-semibold">Earned Amount</th>
                    <th className="text-center px-4 py-3.5 font-semibold">Salary Status</th>
                  </tr>
                </thead>
                <tbody
                  key={`wlogs-page-${currentPage}`}
                  className={`divide-y divide-[#E5E9E2] ${
                    pageDirection === 'next' ? 'jv-page-next' : 'jv-page-prev'
                  }`}
                >
                  {paginatedLogs.map((log: any, idx: number) => (
                    <tr
                      key={log.id}
                      style={{ '--row-delay': `${idx * 22}ms` } as React.CSSProperties}
                      className="jv-stagger-row hover:bg-[#F8F7F0]/60"
                    >
                      <td className="px-4 py-3.5 text-[#7A857D] whitespace-nowrap">
                        {formatDate(log.date)}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="green">{log.workType}</Badge>
                        {log.notes && (
                          <p className="text-xs text-[#7A857D] mt-0.5">{log.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium">
                        {formatNumber(log.unitsCount)} {isPieceRate ? 'pudi' : 'day(s)'}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[#7A857D]">
                        {formatCurrency(log.rateApplied)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-[#173F2A]">
                        {formatCurrency(log.totalEarnings)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {log.isLocked || log.salaryNumber ? (
                          <Badge variant="success">
                            Settled {log.salaryNumber ? `(${log.salaryNumber})` : ''}
                          </Badge>
                        ) : (
                          <Badge variant="gold">Pending Settlement</Badge>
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
      </Card>
    </WorkerLayout>
  );
}

