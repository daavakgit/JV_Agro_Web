'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import api, { getErrorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { useLanguage } from '@/context/LanguageContext';
import { WorkerCard, WorkerPageHeading } from '@/components/worker/WorkerPortalUi';
import { AlertBanner } from '@/components/ui';
import { KeyRound, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function WorkerChangePasswordPage() {
  const { refreshUser } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError(t('workerPortal.passwordMinLength'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('workerPortal.passwordMismatch'));
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/worker-portal/change-password', {
        currentPassword,
        newPassword,
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(t('workerPortal.passwordUpdated'));
      setTimeout(() => {
        router.push('/worker/dashboard');
      }, 900);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkerLayout pageTitle={t('nav.workerChangePassword')}>
      <WorkerPageHeading
        title={t('workerPortal.changePasswordTitle')}
        description={t('workerPortal.changePasswordDesc')}
      />

      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-lg"
      >
        <WorkerCard className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
            {success && (
              <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#85877F] mb-2">
                {t('workerPortal.currentPassword')} <span className="text-[#8F6532]">*</span>
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t('workerPortal.currentPasswordPlaceholder')}
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm border border-[#E8E3D9] rounded-xl bg-[#F5F3ED]/60 text-[#242923] placeholder:text-[#85877F]/70 focus:outline-none focus:bg-[#FFFEFA] focus:border-[#B08D57] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#85877F] hover:text-[#242923] transition-colors"
                  aria-label="Toggle current password visibility"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#85877F] mb-2">
                {t('workerPortal.newPassword')} <span className="text-[#8F6532]">*</span>
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t('workerPortal.newPasswordPlaceholder')}
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm border border-[#E8E3D9] rounded-xl bg-[#F5F3ED]/60 text-[#242923] placeholder:text-[#85877F]/70 focus:outline-none focus:bg-[#FFFEFA] focus:border-[#B08D57] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#85877F] hover:text-[#242923] transition-colors"
                  aria-label="Toggle new password visibility"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#85877F] mb-2">
                {t('workerPortal.confirmNewPassword')} <span className="text-[#8F6532]">*</span>
              </label>
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('workerPortal.confirmNewPasswordPlaceholder')}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E8E3D9] rounded-xl bg-[#F5F3ED]/60 text-[#242923] placeholder:text-[#85877F]/70 focus:outline-none focus:bg-[#FFFEFA] focus:border-[#B08D57] transition-colors"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-[13.5px] font-medium text-[#F5F3ED] bg-[#171A18] hover:bg-[#242923] disabled:opacity-60 transition-colors active:scale-[0.99]"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#D8C29A]" />
                ) : (
                  <KeyRound className="w-4 h-4 text-[#D8C29A]" />
                )}
                {t('workerPortal.updatePasswordBtn')}
              </button>
            </div>
          </form>
        </WorkerCard>
      </motion.div>
    </WorkerLayout>
  );
}
