'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { useLanguage } from '@/context/LanguageContext';
import {
  WorkerCard,
  WorkerKpiCard,
  WorkerStatusBadge,
  WorkerSkeleton,
  WorkerEmptyState,
} from '@/components/worker/WorkerPortalUi';
import { AlertBanner, Modal } from '@/components/ui';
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
  const { t, tStage } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<any>(null);
  const prefersReduced = useReducedMotion();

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
    <WorkerLayout pageTitle={t('nav.workerDashboard')}>
      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <WorkerSkeleton rows={5} />
      ) : !data ? null : (
        <div className="space-y-6">
          {/* Executive Warm Ivory Welcome Panel */}
          <motion.section
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-2xl bg-[#FFFEFA] border border-[#E8E3D9] p-6 sm:p-8 shadow-[0_6px_26px_-18px_rgba(23,26,24,0.2)]"
          >
            {/* Subtle architectural bronze corner accent lines */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent via-[#B08D57]/60 to-transparent"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-5 right-5 w-10 h-10 border-t border-r border-[#D8C29A]/70 rounded-tr-lg"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-5 left-5 w-10 h-10 border-b border-l border-[#D8C29A]/50 rounded-bl-lg"
            />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#B08D57]">
                    {t('workerPortal.welcomeBack')}
                  </span>
                  <span className="w-1 h-1 rounded-full bg-[#D8C29A]" />
                  <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#F5F3ED] border border-[#E8E3D9] text-[#242923]">
                    {profile.workerCode}
                  </span>
                </div>

                <h2 className="text-3xl sm:text-[34px] font-semibold tracking-[-0.025em] text-[#242923] leading-tight">
                  {profile.name}
                </h2>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[13px] text-[#85877F]">
                  <span>
                    {t('workerPortal.currentWeek')}{' '}
                    <span className="mx-1 text-[#D8C29A]">—</span>
                    <strong className="font-medium text-[#242923]">
                      {data.currentWeek?.periodLabel}
                    </strong>
                  </span>
                  <span>
                    {isPieceRate ? t('common.pieceRate') : t('common.dailyWage')}{' '}
                    <span className="mx-1 text-[#D8C29A]">—</span>
                    <strong className="font-semibold text-[#242923] tabular-nums">
                      {formatCurrency(profile.defaultRate)}
                      {isPieceRate ? `/${t('common.pudi')}` : `/${t('common.day')}`}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Link
                  href="/worker/salaries"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#171A18] text-[#F5F3ED] hover:bg-[#242923] border border-[#171A18] text-[13px] font-medium transition-all duration-250 active:scale-[0.985]"
                >
                  <Wallet className="w-4 h-4 text-[#D8C29A] stroke-[1.7]" />
                  {t('workerPortal.mySalaryHistory')}
                </Link>
                <Link
                  href="/worker/profile"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFFEFA] text-[#242923] hover:bg-[#F5F3ED] border border-[#D8C29A] text-[13px] font-medium transition-all duration-250 active:scale-[0.985]"
                >
                  <UserCheck className="w-4 h-4 text-[#B08D57] stroke-[1.7]" />
                  {t('workerPortal.myProfile')}
                </Link>
              </div>
            </div>
          </motion.section>

          {/* 5 Financial KPI Cards (Unified Obsidian/Bronze/Ivory Palette) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <WorkerKpiCard
              title={t('workerPortal.thisWeekEarnedSalary')}
              value={formatCurrency(cards.thisWeekEarnedSalary)}
              numericValue={Number(cards.thisWeekEarnedSalary) || 0}
              formatter={formatCurrency}
              subtitle={data.currentWeek?.periodLabel}
              icon={IndianRupee}
              tone="bronze"
              delay={0.05}
            />
            <WorkerKpiCard
              title={t('workerPortal.totalSalaryReceived')}
              value={formatCurrency(cards.totalSalaryReceived)}
              numericValue={Number(cards.totalSalaryReceived) || 0}
              formatter={formatCurrency}
              subtitle={t('workerPortal.allPaidStatements')}
              icon={Wallet}
              tone="charcoal"
              delay={0.1}
            />
            <WorkerKpiCard
              title={t('workerPortal.outstandingAdvance')}
              value={formatCurrency(cards.currentOutstandingAdvance)}
              numericValue={Number(cards.currentOutstandingAdvance) || 0}
              formatter={formatCurrency}
              subtitle={t('workerPortal.remainingAdvanceBalance')}
              icon={HandCoins}
              tone={Number(cards.currentOutstandingAdvance) > 0 ? 'alert' : 'stone'}
              delay={0.15}
            />
            <WorkerKpiCard
              title={isPieceRate ? t('workerPortal.thisWeekWorkUnits') : t('workerPortal.thisWeekWorkDays')}
              value={
                isPieceRate
                  ? `${formatNumber(cards.thisWeekWorkUnits)} ${t('common.pudi')}`
                  : `${formatNumber(cards.thisWeekWorkDays)} ${t('common.days')}`
              }
              numericValue={
                isPieceRate
                  ? Number(cards.thisWeekWorkUnits) || 0
                  : Number(cards.thisWeekWorkDays) || 0
              }
              formatter={(v) =>
                isPieceRate
                  ? `${formatNumber(Math.round(v))} ${t('common.pudi')}`
                  : `${formatNumber(Math.round(v))} ${t('common.days')}`
              }
              subtitle={t('workerPortal.daysLoggedThisWeek', { count: cards.thisWeekWorkDays || 0 })}
              icon={ClipboardList}
              tone="stone"
              delay={0.2}
            />
            <WorkerKpiCard
              title={t('workerPortal.pendingSalary')}
              value={formatCurrency(cards.pendingSalary)}
              numericValue={Number(cards.pendingSalary) || 0}
              formatter={formatCurrency}
              subtitle={cards.pendingSalary > 0 ? t('workerPortal.unsettledBalanceDue') : t('workerPortal.allSettled')}
              icon={Clock}
              tone={cards.pendingSalary > 0 ? 'alert' : 'charcoal'}
              delay={0.25}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* B. This Week's Work Logs */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: prefersReduced ? 0 : 0.22 }}
            >
              <WorkerCard className="overflow-hidden h-full flex flex-col">
                <div className="px-6 py-4 border-b border-[#E8E3D9] bg-[#FAF8F4] flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#242923] tracking-[-0.01em]">
                      {t('workerPortal.thisWeekWorkLog')}
                    </h3>
                    <p className="text-xs text-[#85877F] mt-0.5">{data.currentWeek?.periodLabel}</p>
                  </div>
                  <Link
                    href="/worker/work-logs"
                    className="text-xs font-medium text-[#B08D57] hover:text-[#242923] transition-colors inline-flex items-center gap-1 shrink-0"
                  >
                    {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {!data.thisWeekLogs?.length ? (
                  <WorkerEmptyState
                    title={t('workerPortal.noWorkLoggedYet')}
                    description={t('workerPortal.noWorkLoggedDesc')}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[13.5px]">
                      <thead className="bg-[#F5F3ED]/70 text-[10.5px] uppercase tracking-[0.14em] text-[#85877F] border-b border-[#E8E3D9]">
                        <tr>
                          <th className="text-left px-5 py-3.5 font-semibold">{t('common.date')}</th>
                          <th className="text-left px-5 py-3.5 font-semibold">{t('workerPortal.processingWorkType')}</th>
                          <th className="text-right px-5 py-3.5 font-semibold">{t('workerPortal.unitsDaysWorked')}</th>
                          <th className="text-right px-5 py-3.5 font-semibold">{t('workerPortal.earnedAmount')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE4]">
                        {data.thisWeekLogs.map((log: any, idx: number) => (
                          <tr
                            key={log.id}
                            style={{ '--row-delay': `${idx * 25}ms` } as React.CSSProperties}
                            className="jv-stagger-row hover:bg-[#F5F3ED]/65 transition-colors duration-200"
                          >
                            <td className="px-5 py-3.5 text-[#85877F] whitespace-nowrap">
                              {formatDate(log.date)}
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#F5F3ED] text-[#242923] border border-[#E8E3D9]">
                                {tStage(log.workType)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right text-[#242923] tabular-nums">
                              {formatNumber(log.unitsCount)}
                            </td>
                            <td className="px-5 py-3.5 text-right font-semibold text-[#242923] tabular-nums">
                              {formatCurrency(log.totalEarnings)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </WorkerCard>
            </motion.div>

            {/* C. Recent Weekly Salary Statements */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: prefersReduced ? 0 : 0.28 }}
            >
              <WorkerCard className="overflow-hidden h-full flex flex-col">
                <div className="px-6 py-4 border-b border-[#E8E3D9] bg-[#FAF8F4] flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#242923] tracking-[-0.01em]">
                      {t('workerPortal.recentSalaryStatements')}
                    </h3>
                    <p className="text-xs text-[#85877F] mt-0.5">
                      {t('workerPortal.finalizedWeeklyPayouts')}
                    </p>
                  </div>
                  <Link
                    href="/worker/salaries"
                    className="text-xs font-medium text-[#B08D57] hover:text-[#242923] transition-colors inline-flex items-center gap-1 shrink-0"
                  >
                    {t('common.viewAll')} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {!data.recentSalaries?.length ? (
                  <WorkerEmptyState
                    title={t('workerPortal.noSalaryStatementsYet')}
                    description={t('workerPortal.noSalaryStatementsDesc')}
                  />
                ) : (
                  <div className="divide-y divide-[#EFECE4]">
                    {data.recentSalaries.map((sal: any, idx: number) => (
                      <div
                        key={sal.id}
                        style={{ '--row-delay': `${idx * 25}ms` } as React.CSSProperties}
                        className="jv-stagger-row px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F5F3ED]/60 transition-colors duration-200"
                      >
                        <div>
                          <p className="font-mono text-xs font-semibold text-[#B08D57]">
                            {sal.salaryNumber}
                          </p>
                          <p className="text-xs text-[#85877F] mt-0.5">{sal.periodLabel}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[14px] font-semibold text-[#242923] tabular-nums">
                            {t('common.paid')} {formatCurrency(sal.amountPaid)}
                          </p>
                          <p className="text-[11px] text-[#85877F] tabular-nums mt-0.5">
                            {t('workerPortal.grossSalary')} {formatCurrency(sal.grossSalary)} • {t('workerPortal.advanceDeducted')}{' '}
                            {formatCurrency(sal.advanceDeduction)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <WorkerStatusBadge status={sal.paymentStatus} />
                          <button
                            type="button"
                            onClick={() => openReceipt(sal.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#D8C29A] bg-[#FFFEFA] text-[#242923] hover:bg-[#171A18] hover:text-[#F5F3ED] hover:border-[#171A18] transition-colors duration-250"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            {t('common.receipt')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </WorkerCard>
            </motion.div>
          </div>
        </div>
      )}

      {/* Printable Worker Salary Receipt Modal (Obsidian & Ivory Theme) */}
      <Modal
        isOpen={!!receipt}
        onClose={() => setReceipt(null)}
        title={t('workerPortal.myWeeklySalaryReceipt')}
        subtitle={receipt?.salaryNumber}
        size="md"
        variant="worker"
        headerIcon={<Printer className="w-4 h-4" />}
      >
        {receipt && (
          <div className="space-y-4 print-container">
            <div className="text-center border-b border-[#E8E3D9] pb-3.5">
              <h2 className="text-lg font-semibold tracking-[0.06em] text-[#242923] uppercase">
                {t('brand.name')}
              </h2>
              <p className="text-[10.5px] text-[#B08D57] font-medium uppercase tracking-[0.22em] mt-0.5">
                {t('brand.tagline')}
              </p>
              <p className="text-xs text-[#85877F] mt-1">{t('workerPortal.workerSalaryPaymentReceipt')}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F5F3ED] p-4 rounded-xl border border-[#E8E3D9]">
              <div>
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  {t('workerPortal.receiptNo')}
                </span>
                <strong className="font-mono text-[#B08D57] mt-0.5 block">
                  {receipt.salaryNumber}
                </strong>
              </div>
              <div className="text-right">
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  {t('workerPortal.paymentDate')}
                </span>
                <strong className="text-[#242923] mt-0.5 block">
                  {formatDate(receipt.paymentDate || receipt.createdAt)}
                </strong>
              </div>
              <div>
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  {t('workerPortal.workerName')}
                </span>
                <strong className="text-[#242923] mt-0.5 block">{receipt.workerName}</strong>
              </div>
              <div className="text-right">
                <span className="text-[#85877F] uppercase tracking-wider text-[10px] block">
                  {t('workerPortal.salaryWeek')}
                </span>
                <strong className="text-[#242923] mt-0.5 block">{receipt.periodLabel}</strong>
              </div>
            </div>

            <div className="border border-[#E8E3D9] rounded-xl overflow-hidden text-sm bg-[#FFFEFA]">
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4]">
                <span className="text-[#85877F]">{t('workerPortal.grossSalary')}</span>
                <strong className="text-[#242923] tabular-nums">
                  {formatCurrency(receipt.grossSalary)}
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4]">
                <span className="text-[#85877F]">{t('workerPortal.totalAdvance')}</span>
                <strong className="text-[#242923] tabular-nums">
                  {formatCurrency(receipt.totalAdvance)}
                </strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4] text-[#8F6532]">
                <span>{t('workerPortal.advanceDeduction')}</span>
                <strong className="tabular-nums">-{formatCurrency(receipt.advanceDeduction)}</strong>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-b border-[#EFECE4] font-medium text-[#242923]">
                <span>{t('workerPortal.netSalary')}</span>
                <strong className="tabular-nums">{formatCurrency(receipt.netSalary)}</strong>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#171A18] font-semibold text-[#F5F3ED] border-b border-[#2B302C]">
                <span>{t('workerPortal.amountPaid')}</span>
                <span className="text-[#D8C29A] tabular-nums">
                  {formatCurrency(receipt.amountPaid)}
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5 text-[#7C4A22]">
                <span>{t('workerPortal.remainingAdvanceBalance')}</span>
                <strong className="tabular-nums">{formatCurrency(receipt.outstandingAdvance)}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E8E3D9] no-print">
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[#F5F3ED] border border-[#E8E3D9] hover:border-[#D8C29A] text-[#242923] transition-colors"
              >
                {t('common.close')}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[#171A18] text-[#F5F3ED] hover:bg-[#242923] transition-colors"
              >
                <Printer className="w-4 h-4 text-[#D8C29A]" />
                {t('common.printReceipt')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </WorkerLayout>
  );
}
