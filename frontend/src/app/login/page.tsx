'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { Button, Input, Modal, AlertBanner } from '@/components/ui';
import { Leaf, Eye, EyeOff, Lock, User, ShieldCheck } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot Password state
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
      if (res.data?.success && res.data?.token) {
        login(res.data.token, res.data.user);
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F7F0]">
      {/* Left Brand Showcase */}
      <div className="lg:w-5/12 bg-[#173F2A] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3.5 mb-10">
            <div className="w-12 h-12 rounded-2xl bg-[#D4A84B] text-[#173F2A] flex items-center justify-center shadow-md">
              <Leaf className="w-7 h-7 stroke-[2.2]" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-wide">J&V AGRO INDUSTRIES</h1>
              <p className="text-xs uppercase tracking-[0.2em] text-[#D4A84B] font-medium">
                Business Management System
              </p>
            </div>
          </div>

          <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-white max-w-md">
            Rooted in Tradition.
            <br />
            <span className="text-[#D4A84B]">Built on Trust.</span>
          </h2>
          <p className="mt-5 text-white/75 text-sm sm:text-base max-w-md leading-relaxed">
            Enterprise management suite for tobacco leaf procurement, multi-stage warehouse
            processing, worker wage & advance settlement, Karuppatti sourcing, sales invoicing,
            and live financial accounting.
          </p>
        </div>

        <div className="relative z-10 mt-12 pt-8 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-2.5 text-xs text-white/75">
            <ShieldCheck className="w-4 h-4 text-[#D4A84B]" />
            <span>Role-Based Access Control (Admin, Staff &amp; Individual Worker Portal)</span>
          </div>
          <p className="text-xs text-white/50">
            © {new Date().getFullYear()} J&V AGRO INDUSTRIES. All rights reserved.
          </p>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-[#E5E9E2] rounded-2xl shadow-card p-8 sm:p-10">
          <div className="mb-7">
            <h3 className="text-2xl font-bold text-[#202B24]">Sign In</h3>
            <p className="text-sm text-[#7A857D] mt-1">
              Enter your authorized credentials to access the ERP dashboard.
            </p>
          </div>

          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
                Email or Username <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@jvagro.com or admin"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E5E9E2] rounded-xl text-[#202B24] focus:outline-none focus:border-[#245C3A] focus:ring-2 focus:ring-[#245C3A]/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202B24] mb-1.5">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#7A857D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-2.5 text-sm bg-white border border-[#E5E9E2] rounded-xl text-[#202B24] focus:outline-none focus:border-[#245C3A] focus:ring-2 focus:ring-[#245C3A]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7A857D] hover:text-[#202B24]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-[#202B24]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-[#E5E9E2] accent-[#245C3A]"
                />
                <span>Remember me for 30 days</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotOpen(true);
                  setForgotMsg('');
                }}
                className="font-semibold text-[#245C3A] hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <Button type="submit" loading={loading} size="lg" className="w-full">
              Sign In to Dashboard
            </Button>
          </form>

          {/* Default Accounts Reference for Setup Verification */}
          <div className="mt-7 pt-5 border-t border-[#E5E9E2] text-xs text-[#7A857D]">
            <p className="font-semibold text-[#202B24] mb-1.5">Default Initial Credentials:</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdentifier('admin@jvagro.com');
                  setPassword('admin123');
                }}
                className="text-left p-2.5 rounded-lg bg-[#F8F7F0] hover:bg-[#ECEAE0] border border-[#E5E9E2] transition-colors"
              >
                <p className="font-bold text-[#245C3A]">Admin</p>
                <p className="truncate">admin@jvagro.com</p>
                <p className="text-[11px] opacity-80">Pass: admin123</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('staff@jvagro.com');
                  setPassword('staff123');
                }}
                className="text-left p-2.5 rounded-lg bg-[#F8F7F0] hover:bg-[#ECEAE0] border border-[#E5E9E2] transition-colors"
              >
                <p className="font-bold text-[#245C3A]">Staff</p>
                <p className="truncate">staff@jvagro.com</p>
                <p className="text-[11px] opacity-80">Pass: staff123</p>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Recovery"
        subtitle="Request a password reset from your system administrator"
        size="sm"
      >
        {forgotMsg ? (
          <div className="space-y-4">
            <AlertBanner type="success" message={forgotMsg} />
            <Button onClick={() => setForgotOpen(false)} className="w-full">
              Return to Login
            </Button>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <Input
              label="Registered Email or Username"
              required
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="e.g. staff@jvagro.com"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setForgotOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={forgotLoading}>
                Submit Request
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

