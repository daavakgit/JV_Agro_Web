'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { FloatingBotanicals } from '@/components/cinematic/FloatingBotanicals';
import { MagneticWrapper } from '@/components/cinematic/MagneticButton';
import { Button, Input, Modal, AlertBanner } from '@/components/ui';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { useLanguage } from '@/context/LanguageContext';
import { Eye, EyeOff, Lock, User, ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        identifier,
        password,
        rememberMe,
      });
      if (res.data?.success && res.data?.sessionRef && res.data?.csrfToken && res.data?.user) {
        login(res.data.sessionRef, res.data.csrfToken, res.data.user);
      } else {
        setError(t('auth.loginFailed'));
      }
    } catch (err: any) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    setForgotMsg('');
    try {
      const res = await api.post('/auth/forgot-password', { email: forgotEmail });
      setForgotMsg(res.data?.message || 'Reset request recorded.');
    } catch (err: any) {
      setForgotMsg(getErrorMessage(err));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#052E24] flex flex-col justify-between">
      {/* Full-Screen Cinematic Scenery + Side Backlit Leaves + Horizon Farm Row */}
      <motion.div
        initial={{ scale: 1.06, opacity: 0.88 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.25, ease: 'easeOut' }}
        className="absolute inset-0 z-0 pointer-events-none"
      >
        <img
          src="/images/login-scenery.jpg"
          alt="J&V Agro Industries sunlit farm fields and tobacco leaves"
          className="w-full h-full object-cover object-center"
        />
        {/* Soft perimeter vignette only — keeps golden farm horizon and backlit foliage vibrant */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 56%, rgba(5,46,36,0.06) 0%, rgba(5,46,36,0.34) 72%, rgba(4,34,26,0.62) 100%)',
          }}
        />
      </motion.div>

      {/* Ambient Floating Leaves & Sunlight Dust Motes */}
      <div className="absolute inset-0 z-[1] pointer-events-none">
        <FloatingBotanicals variant="login" />
      </div>

      {/* Subtle Top-Left Return Link + Top-Right Language Switcher */}
      <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 pt-5 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-[#F4F7F5]/85 hover:text-white bg-[#0A2E22]/50 hover:bg-[#0A2E22]/85 backdrop-blur-md border border-white/15 transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#8BEA38]" />
          <span>{t('auth.backToHome')}</span>
        </Link>
        <LanguageSwitcher variant="login" />
      </div>

      {/* Centered Frosted White-Mint Login Card with Luminous Emerald Halo */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-6">
        <div className="relative w-full max-w-[404px]">
          {/* Soft green backlight halo behind glass card */}
          <div
            aria-hidden="true"
            className="absolute -inset-2 rounded-[32px] bg-[#22D377]/30 blur-2xl pointer-events-none"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full rounded-[26px] bg-white/95 backdrop-blur-xl border border-white shadow-[0_0_45px_rgba(255,255,255,0.38),0_0_65px_rgba(34,211,119,0.4),0_26px_70px_rgba(2,20,12,0.5)] px-7 py-8 sm:px-9 sm:py-9 text-[#12372A]"
          >
            {/* Top Centered Brand Logo */}
            <div className="flex flex-col items-center text-center">
              <BrandLogo variant="dark" size="lg" />

              <h1 className="mt-5 text-[25px] sm:text-[27px] font-bold text-[#0F2419] tracking-tight leading-tight">
                {t('auth.welcomeBack')}
              </h1>
              <p className="text-[12.5px] sm:text-[13px] font-medium text-[#3B5245] mt-1">
                {t('auth.signInSubtitle')}
              </p>
            </div>

            {error && (
              <div className="mt-5">
                <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
              {/* Username / Email Rounded Input */}
              <motion.div whileFocus={{ scale: 1.004 }} className="relative group">
                <User
                  className="w-[17px] h-[17px] text-[#173E29] group-focus-within:text-[#00A86B] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2"
                  fill="currentColor"
                />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t('auth.identifierPlaceholder')}
                  aria-label={t('auth.identifierLabel')}
                  className="w-full pl-10 pr-4 py-2.5 sm:py-3 text-[13.5px] bg-[#F4F6F5] border border-[#E2E8E4] rounded-xl text-[#0F2419] placeholder:text-[#63786C] shadow-[inset_0_1px_2px_rgba(10,40,24,0.03)] focus:outline-none focus:bg-white focus:border-[#0EA45C] focus:ring-4 focus:ring-[#00C878]/20 transition-all"
                />
              </motion.div>

              {/* Password Rounded Input with Visibility Toggle */}
              <div className="relative group">
                <Lock
                  className="w-[17px] h-[17px] text-[#173E29] group-focus-within:text-[#00A86B] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2"
                  fill="currentColor"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.passwordPlaceholder')}
                  aria-label={t('auth.passwordLabel')}
                  className="w-full pl-10 pr-10 py-2.5 sm:py-3 text-[13.5px] bg-[#F4F6F5] border border-[#E2E8E4] rounded-xl text-[#0F2419] placeholder:text-[#63786C] shadow-[inset_0_1px_2px_rgba(10,40,24,0.03)] focus:outline-none focus:bg-white focus:border-[#0EA45C] focus:ring-4 focus:ring-[#00C878]/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#445C4E] hover:text-[#0F2419] transition-colors"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-[17px] h-[17px]" /> : <Eye className="w-[17px] h-[17px]" />}
                </button>
              </div>

              {/* Remember Me + Forgot Password */}
              <div className="flex items-center justify-between px-0.5 pt-1 text-[12px]">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#1F3528] font-medium select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded-[4px] border border-[#5B7265] accent-[#0D8A56] cursor-pointer"
                  />
                  <span>{t('auth.rememberMe')}</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true);
                    setForgotMsg('');
                  }}
                  className="font-semibold text-[#0F8C56] hover:text-[#075C38] hover:underline transition-colors"
                >
                  {t('auth.forgotPassword')}
                </button>
              </div>

              {/* Full Pill Emerald Gradient Sign In Button */}
              <div className="pt-2">
                <MagneticWrapper strength={0.12} className="w-full">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full text-[14.5px] font-bold text-white bg-gradient-to-r from-[#006B43] via-[#0EA45C] to-[#22C56B] hover:from-[#005837] hover:via-[#0B8F50] hover:to-[#1AAF5E] shadow-[0_10px_26px_rgba(14,164,92,0.45)] hover:shadow-[0_14px_34px_rgba(14,164,92,0.6)] active:scale-[0.985] disabled:opacity-60 transition-all duration-200"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t('auth.signingIn')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('auth.signIn')}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </MagneticWrapper>
              </div>
            </form>

            {/* Card Footer Copyright */}
            <p className="mt-6 text-center text-[10.5px] font-medium text-[#4D6356]">
              {t('brand.copyright', { year: new Date().getFullYear() })}
            </p>
          </motion.div>
        </div>
      </main>

      <div className="h-5 relative z-10" />

      {/* Forgot Password Modal */}
      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={t('auth.resetPasswordTitle')}
        subtitle={t('auth.resetPasswordSubtitle')}
        size="sm"
      >
        {forgotMsg ? (
          <div className="space-y-4">
            <AlertBanner type="success" message={forgotMsg} />
            <Button onClick={() => setForgotOpen(false)} className="w-full">
              {t('common.close')}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <Input
              label={t('auth.identifierLabel')}
              required
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder={t('auth.identifierPlaceholder')}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setForgotOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={forgotLoading}>
                {t('auth.resetPasswordSubmit')}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
