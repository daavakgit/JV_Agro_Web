'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { Card, PageHeader, LoadingState, AlertBanner, Badge } from '@/components/ui';
import { UserCheck, Phone, Wallet, Calendar, ShieldCheck } from 'lucide-react';

export default function WorkerProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
      ? 'Piece Rate (Per Pudi)'
      : profile?.wageCalculationType === 'DAILY_WAGE'
      ? 'Daily Wage'
      : 'Custom Rate';

  const categoryLabel =
    profile?.workerType === 'MALE'
      ? 'Male Worker'
      : profile?.workerType === 'FEMALE'
      ? 'Female Worker'
      : 'Other';

  return (
    <WorkerLayout pageTitle="My Profile">
      <PageHeader
        title="My Worker Profile"
        description="Read-only personal and wage information registered with J&V Agro Industries."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <LoadingState message="Loading your profile..." />
      ) : !profile ? null : (
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5E9E2]">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#245C3A] text-white flex items-center justify-center text-xl font-bold shadow-sm">
                {profile.name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-[#245C3A]">{profile.workerCode}</p>
                <h2 className="text-xl font-bold text-[#202B24]">{profile.name}</h2>
                {profile.username && (
                  <p className="text-xs text-[#7A857D]">Login Username: @{profile.username}</p>
                )}
              </div>
            </div>
            <Badge variant={profile.status === 'ACTIVE' ? 'success' : 'danger'}>
              Account Status: {profile.status}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <p className="text-xs text-[#7A857D] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#245C3A]" /> Worker ID
              </p>
              <p className="text-base font-bold font-mono text-[#245C3A] mt-1">
                {profile.workerCode}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <p className="text-xs text-[#7A857D] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#245C3A]" /> Phone Number
              </p>
              <p className="text-base font-bold text-[#202B24] mt-1">{profile.phone}</p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <p className="text-xs text-[#7A857D] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#245C3A]" /> Category
              </p>
              <p className="text-base font-bold text-[#202B24] mt-1">{categoryLabel}</p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <p className="text-xs text-[#7A857D] flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-[#245C3A]" /> Wage Structure
              </p>
              <p className="text-base font-bold text-[#202B24] mt-1">{wageLabel}</p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <p className="text-xs text-[#7A857D]">Agreed Wage Rate</p>
              <p className="text-base font-bold text-[#245C3A] mt-1">
                {formatCurrency(profile.defaultRate)}
                {profile.wageCalculationType === 'PUDI_COUNT' ? ' /pudi' : ' /day'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <p className="text-xs text-[#7A857D] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#245C3A]" /> Joining Date
              </p>
              <p className="text-base font-bold text-[#202B24] mt-1">
                {formatDate(profile.joiningDate)}
              </p>
            </div>
          </div>

          <p className="text-xs text-[#7A857D]">
            To update your phone number, wage rate, or employment details, please contact the Managing Director / Administrator.
          </p>
        </Card>
      )}
    </WorkerLayout>
  );
}

