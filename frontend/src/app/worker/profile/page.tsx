'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { useLanguage } from '@/context/LanguageContext';
import {
  WorkerCard,
  WorkerPageHeading,
  WorkerStatusBadge,
  WorkerTableSkeleton,
} from '@/components/worker/WorkerPortalUi';
import { AlertBanner } from '@/components/ui';
import { UserCheck, Phone, Wallet, Calendar, ShieldCheck, IndianRupee } from 'lucide-react';

export default function WorkerProfilePage() {
  const { t, tStatus } = useLanguage();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/worker-portal/dashboard');
        setProfile(res.data.data?.profile);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const wageLabel =
    profile?.wageCalculationType === 'PUDI_COUNT'
      ? t('workerPortal.pieceRatePerPudi')
      : profile?.wageCalculationType === 'DAILY_WAGE'
      ? t('common.dailyWage')
      : t('common.customRate');

  const categoryLabel =
    profile?.workerType === 'MALE'
      ? t('workerPortal.maleWorker')
      : profile?.workerType === 'FEMALE'
      ? t('workerPortal.femaleWorker')
      : t('common.other');

  return (
    <WorkerLayout pageTitle={t('nav.workerProfile')}>
      <WorkerPageHeading
        title={t('workerPortal.profileTitle')}
        description={t('workerPortal.profileDesc')}
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <WorkerCard className="p-6">
          <WorkerTableSkeleton rows={4} />
        </WorkerCard>
      ) : !profile ? null : (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <WorkerCard className="overflow-hidden">
            <div className="p-6 sm:p-8 bg-[#171A18] text-[#F5F3ED] border-b border-[#B08D57]/45 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl border border-[#B08D57]/60 bg-[#242923] text-[#D8C29A] flex items-center justify-center text-xl font-semibold">
                  {profile.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-mono text-xs font-medium text-[#D8C29A]">{profile.workerCode}</p>
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.015em] text-[#F5F3ED]">
                    {profile.name}
                  </h2>
                  {profile.username && (
                    <p className="text-xs text-[#B4B6AE] mt-0.5">
                      {t('workerPortal.loginUsername')}: @{profile.username}
                    </p>
                  )}
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-[#D8C29A]/50 bg-white/[0.06] text-[#F5F3ED]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" />
                {tStatus(profile.status)}
              </span>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#F5F3ED] border border-[#E8E3D9]">
                  <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#85877F] flex items-center gap-1.5 font-semibold">
                    <UserCheck className="w-3.5 h-3.5 text-[#B08D57]" /> {t('workerPortal.workerId')}
                  </p>
                  <p className="text-base font-semibold font-mono text-[#242923] mt-1.5">
                    {profile.workerCode}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F3ED] border border-[#E8E3D9]">
                  <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#85877F] flex items-center gap-1.5 font-semibold">
                    <Phone className="w-3.5 h-3.5 text-[#B08D57]" /> {t('workerPortal.phoneNumber')}
                  </p>
                  <p className="text-base font-semibold text-[#242923] mt-1.5">{profile.phone}</p>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F3ED] border border-[#E8E3D9]">
                  <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#85877F] flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#B08D57]" /> {t('workerPortal.category')}
                  </p>
                  <p className="text-base font-semibold text-[#242923] mt-1.5">{categoryLabel}</p>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F3ED] border border-[#E8E3D9]">
                  <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#85877F] flex items-center gap-1.5 font-semibold">
                    <Wallet className="w-3.5 h-3.5 text-[#B08D57]" /> {t('workerPortal.wageStructure')}
                  </p>
                  <p className="text-base font-semibold text-[#242923] mt-1.5">{wageLabel}</p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#D8C29A]">
                  <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#B08D57] flex items-center gap-1.5 font-semibold">
                    <IndianRupee className="w-3.5 h-3.5" /> {t('workerPortal.agreedWageRate')}
                  </p>
                  <p className="text-base font-semibold text-[#242923] mt-1.5 tabular-nums">
                    {formatCurrency(profile.defaultRate)}
                    {profile.wageCalculationType === 'PUDI_COUNT' ? ` /${t('common.pudi')}` : ` /${t('common.day')}`}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F3ED] border border-[#E8E3D9]">
                  <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#85877F] flex items-center gap-1.5 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-[#B08D57]" /> {t('workerPortal.joiningDate')}
                  </p>
                  <p className="text-base font-semibold text-[#242923] mt-1.5">
                    {formatDate(profile.joiningDate)}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8E3D9] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#85877F]">
                  {t('workerPortal.contactAdminNote')}
                </p>
                <WorkerStatusBadge status={profile.status} />
              </div>
            </div>
          </WorkerCard>
        </motion.div>
      )}
    </WorkerLayout>
  );
}
