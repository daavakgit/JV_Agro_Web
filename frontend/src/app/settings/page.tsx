'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { PROCESSING_STAGES } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  PageHeader,
  Button,
  Input,
  Select,
  LoadingState,
  AlertBanner,
} from '@/components/ui';
import { Save, Plus, X, KeyRound, Building2, Sliders, Tags } from 'lucide-react';

export default function SettingsPage() {
  const { isAdmin } = useAuth();
  const { t, tStage } = useLanguage();
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [newCategory, setNewCategory] = useState('');

  // Change Password Form
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwLoading, setPwLoading] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings');
      setSettings(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setError('Only administrators can modify system settings.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.put('/settings', {
        businessName: settings.businessName,
        tagline: settings.tagline,
        address: settings.address,
        contactNumber: settings.contactNumber,
        email: settings.email,
        currency: settings.currency,
        currencySymbol: settings.currencySymbol,
        dateFormat: settings.dateFormat,
        defaultMalePudiRate: Number(settings.defaultMalePudiRate),
        defaultFemaleDailyWage: Number(settings.defaultFemaleDailyWage),
        payrollWeekStartDay: settings.payrollWeekStartDay || 'MONDAY',
        processingRates: settings.processingRates,
        expenseCategories: settings.expenseCategories,
      });
      setSettings(res.data.data);
      setSuccess(t('settings.settingsSaved'));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    if (settings.expenseCategories.includes(trimmed)) return;
    setSettings({
      ...settings,
      expenseCategories: [...settings.expenseCategories, trimmed],
    });
    setNewCategory('');
  };

  const handleRemoveCategory = (cat: string) => {
    setSettings({
      ...settings,
      expenseCategories: settings.expenseCategories.filter((c: string) => c !== cat),
    });
  };

  const handleStageRateChange = (stage: string, value: string) => {
    setSettings({
      ...settings,
      processingRates: {
        ...(settings.processingRates || {}),
        [stage]: Number(value) || 0,
      },
    });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setPwLoading(true);
    setError('');
    setSuccess('');
    try {
      await api.post('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setSuccess('Your account password has been updated securely.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <AppLayout pageTitle={t('settings.pageTitle')}>
      <PageHeader
        title={t('settings.title')}
        description={t('settings.description')}
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {loading || !settings ? (
        <LoadingState message={t('settings.loadingSettings')} />
      ) : (
        <div className="space-y-6">
          <form onSubmit={handleSaveSettings} className="space-y-6">
            {/* Company Identity */}
            <Card className="p-6">
              <div className="flex items-center gap-2.5 mb-4">
                <Building2 className="w-5 h-5 text-[#245C3A]" />
                <h3 className="text-base font-bold text-[#202B24]">{t('settings.title')}</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label={t('settings.businessName')}
                  disabled={!isAdmin}
                  value={settings.businessName || ''}
                  onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                />
                <Input
                  label={t('settings.tagline')}
                  disabled={!isAdmin}
                  value={settings.tagline || ''}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                />
                <Input
                  label={t('settings.contactNumber')}
                  disabled={!isAdmin}
                  value={settings.contactNumber || ''}
                  onChange={(e) => setSettings({ ...settings, contactNumber: e.target.value })}
                />
                <Input
                  label={t('settings.email')}
                  type="email"
                  disabled={!isAdmin}
                  value={settings.email || ''}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                />
                <div className="md:col-span-2">
                  <Input
                    label={t('settings.address')}
                    disabled={!isAdmin}
                    value={settings.address || ''}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  />
                </div>
                <Input
                  label="Currency Code"
                  disabled={!isAdmin}
                  value={settings.currency || 'INR'}
                  onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                />
                <Input
                  label="Currency Symbol"
                  disabled={!isAdmin}
                  value={settings.currencySymbol || '₹'}
                  onChange={(e) => setSettings({ ...settings, currencySymbol: e.target.value })}
                />
              </div>
            </Card>

            {/* Configurable Worker Wages & Processing Stage Rates */}
            <Card className="p-6">
              <div className="flex items-center gap-2.5 mb-4">
                <Sliders className="w-5 h-5 text-[#245C3A]" />
                <h3 className="text-base font-bold text-[#202B24]">Configurable Worker &amp; Processing Rates</h3>
              </div>
              <p className="text-xs text-[#7A857D] mb-4">
                These rates pre-fill forms automatically and can be adjusted anytime as seasonal market rates change.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 pb-5 border-b border-[#E5E9E2]">
                <Input
                  label={t('settings.defaultMalePudiRate')}
                  type="number"
                  step="0.5"
                  min="0"
                  disabled={!isAdmin}
                  value={settings.defaultMalePudiRate ?? 5}
                  onChange={(e) => setSettings({ ...settings, defaultMalePudiRate: e.target.value })}
                />
                <Input
                  label={t('settings.defaultFemaleDailyWage')}
                  type="number"
                  step="1"
                  min="0"
                  disabled={!isAdmin}
                  value={settings.defaultFemaleDailyWage ?? 380}
                  onChange={(e) => setSettings({ ...settings, defaultFemaleDailyWage: e.target.value })}
                />
                <Select
                  label={t('settings.payrollWeekStartDay')}
                  disabled={!isAdmin}
                  value={settings.payrollWeekStartDay || 'MONDAY'}
                  onChange={(e) => setSettings({ ...settings, payrollWeekStartDay: e.target.value })}
                  options={[
                    { value: 'MONDAY', label: 'Monday (Mon – Sun)' },
                    { value: 'SUNDAY', label: 'Sunday (Sun – Sat)' },
                    { value: 'SATURDAY', label: 'Saturday (Sat – Fri)' },
                    { value: 'FRIDAY', label: 'Friday (Fri – Thu)' },
                    { value: 'THURSDAY', label: 'Thursday (Thu – Wed)' },
                    { value: 'WEDNESDAY', label: 'Wednesday (Wed – Tue)' },
                    { value: 'TUESDAY', label: 'Tuesday (Tue – Mon)' },
                  ]}
                />
              </div>

              <h4 className="text-xs font-bold uppercase tracking-wider text-[#245C3A] mb-3">
                {t('processing.title')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {PROCESSING_STAGES.map((stage) => (
                  <Input
                    key={stage}
                    label={tStage(stage)}
                    type="number"
                    step="0.5"
                    min="0"
                    disabled={!isAdmin}
                    value={settings.processingRates?.[stage] ?? 0}
                    onChange={(e) => handleStageRateChange(stage, e.target.value)}
                  />
                ))}
              </div>
            </Card>

            {/* Custom Expense Categories */}
            <Card className="p-6">
              <div className="flex items-center gap-2.5 mb-4">
                <Tags className="w-5 h-5 text-[#245C3A]" />
                <h3 className="text-base font-bold text-[#202B24]">Expense Categories</h3>
              </div>
              <div className="flex flex-wrap gap-2 mb-4">
                {(settings.expenseCategories || []).map((cat: string) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#F8F7F0] border border-[#E5E9E2] text-[#202B24]"
                  >
                    {cat}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(cat)}
                        className="text-[#7A857D] hover:text-red-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {isAdmin && (
                <div className="flex gap-2 max-w-md">
                  <Input
                    placeholder="Add custom category (e.g. Fuel, Brokerage)..."
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                  />
                  <Button type="button" variant="secondary" onClick={handleAddCategory}>
                    <Plus className="w-4 h-4" /> {t('common.add')}
                  </Button>
                </div>
              )}
            </Card>

            {isAdmin && (
              <div className="flex justify-end">
                <Button type="submit" loading={saving} size="lg">
                  <Save className="w-4 h-4" />
                  {t('settings.saveSettings')}
                </Button>
              </div>
            )}
          </form>

          {/* Password Management Card */}
          <Card className="p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <KeyRound className="w-5 h-5 text-[#245C3A]" />
              <h3 className="text-base font-bold text-[#202B24]">{t('workerPortal.changePasswordTitle')}</h3>
            </div>
            <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <Input
                label={t('workerPortal.currentPassword')}
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              />
              <Input
                label={t('workerPortal.newPassword')}
                type="password"
                required
                minLength={6}
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              />
              <Input
                label={t('workerPortal.confirmNewPassword')}
                type="password"
                required
                minLength={6}
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              />
              <div className="md:col-span-3 flex justify-end">
                <Button type="submit" variant="outline" loading={pwLoading}>
                  {t('workerPortal.updatePasswordBtn')}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}

