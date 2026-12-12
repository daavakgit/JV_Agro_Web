'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import api, { getErrorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { Card, PageHeader, Button, AlertBanner } from '@/components/ui';
import { KeyRound, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

export default function WorkerChangePasswordPage() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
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
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and Confirm password do not match.');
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
      setSuccess('Your password has been updated successfully! Redirecting to My Dashboard...');
      setTimeout(() => {
        router.push('/worker');
      }, 900);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkerLayout pageTitle="Change Password">
      <PageHeader
        title="Change Password"
        description={
          user?.mustChangePassword
            ? 'Replace your temporary password with a private password you can remember.'
            : 'Update your J&V Agro Worker Portal login password.'
        }
      />

      <div className="max-w-lg">
        <Card className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
            {success && (
              <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />
            )}

            <div>
              <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
                {user?.mustChangePassword ? 'Temporary Password' : 'Current Password'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current / temporary password"
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm border border-[#E5E9E2] rounded-xl bg-white focus:outline-none focus:border-[#245C3A]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A857D] hover:text-[#202B24]"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
                New Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm border border-[#E5E9E2] rounded-xl bg-white focus:outline-none focus:border-[#245C3A]"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A857D] hover:text-[#202B24]"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
                Confirm New Password <span className="text-red-500">*</span>
              </label>
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5E9E2] rounded-xl bg-white focus:outline-none focus:border-[#245C3A]"
              />
            </div>

            <div className="pt-2">
              <Button type="submit" loading={submitting} className="w-full justify-center py-2.5">
                {user?.mustChangePassword ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Save New Password &amp; Open My Dashboard
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" /> Update Password
                  </>
                )}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </WorkerLayout>
  );
}

