'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  ClipboardList,
  Wallet,
  HandCoins,
  UserCheck,
  KeyRound,
  LogOut,
  Menu,
  X,
  Leaf,
  ChevronRight,
} from 'lucide-react';

interface WorkerNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const WORKER_NAV_ITEMS: WorkerNavItem[] = [
  { label: 'My Dashboard', href: '/worker/dashboard', icon: LayoutDashboard },
  { label: 'My Work Log', href: '/worker/work-logs', icon: ClipboardList },
  { label: 'My Salary', href: '/worker/salaries', icon: Wallet },
  { label: 'My Advances', href: '/worker/advances', icon: HandCoins },
  { label: 'My Profile', href: '/worker/profile', icon: UserCheck },
  { label: 'Change Password', href: '/worker/change-password', icon: KeyRound },
];

export function WorkerLayout({
  children,
  pageTitle,
}: {
  children: React.ReactNode;
  pageTitle?: string;
}) {
  const { user, loading, logout, isWorker } = useAuth();
  const { t, tRole } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && !isWorker) {
      router.replace('/admin/dashboard');
    }
  }, [loading, user, isWorker, router]);

  if (loading || !user || !isWorker) {
    return (
      <div className="min-h-screen bg-[#F5F3ED] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#171A18] border border-[#B08D57]/50 flex items-center justify-center text-[#D8C29A] shadow-sm">
            <Leaf className="w-5 h-5 stroke-[1.75]" />
          </div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#85877F]">
            J&amp;V Agro Worker Portal
          </p>
        </div>
      </div>
    );
  }

  const resolvedNav = WORKER_NAV_ITEMS.find((item) => item.href === pathname);
  const navLabelMap: Record<string, string> = {
    '/worker/dashboard': t('nav.workerDashboard'),
    '/worker/work-logs': t('nav.workerWorkLog'),
    '/worker/salaries': t('nav.workerSalary'),
    '/worker/advances': t('nav.workerAdvances'),
    '/worker/profile': t('nav.workerProfile'),
    '/worker/change-password': t('nav.workerChangePassword'),
  };
  const resolvedTitle =
    (resolvedNav && navLabelMap[resolvedNav.href]) ||
    pageTitle ||
    t('brand.workerPortalTitle');

  return (
    <div className="min-h-screen bg-[#F5F3ED] flex text-[#242923]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#171A18]/60 backdrop-blur-[2px] lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Obsidian Luxury Sidebar */}
      <aside
        className={cn(
          'fixed lg:sticky top-0 inset-y-0 left-0 z-50 lg:h-screen w-64 bg-[#171A18] text-[#F5F3ED] flex flex-col shrink-0 overflow-hidden select-none no-print',
          'border-r border-[#2B302C] transition-transform duration-300 ease-out lg:transition-none',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Subtle bronze edge hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 bottom-0 w-px bg-gradient-to-b from-[#B08D57]/40 via-transparent to-[#B08D57]/25"
        />

        {/* Brand Logo Header */}
        <div className="px-5 py-6 border-b border-white/[0.08] flex items-center justify-between">
          <Link
            href="/worker/dashboard"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 group min-w-0"
          >
            <div className="w-9 h-9 rounded-lg border border-[#B08D57]/60 bg-[#222623] text-[#D8C29A] flex items-center justify-center shrink-0 transition-colors duration-250 group-hover:border-[#D8C29A]">
              <Leaf className="w-4 h-4 stroke-[1.8]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[13px] font-semibold tracking-[0.14em] text-[#F5F3ED] leading-tight truncate uppercase">
                J&amp;V Agro
              </h2>
              <p className="text-[9.5px] font-medium uppercase tracking-[0.22em] text-[#B08D57] truncate mt-1">
                {t('brand.workerPortal')}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#D8C29A]/70 hover:text-[#F5F3ED] hover:bg-white/[0.06] transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto overscroll-contain">
          <p className="px-3.5 pb-2 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#85877F]">
            {t('nav.workspace')}
          </p>
          {WORKER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            const itemLabel = navLabelMap[item.href] || item.label;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className="block relative group"
              >
                <div
                  className={cn(
                    'relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] transition-colors duration-250',
                    isActive
                      ? 'text-[#F5F3ED]'
                      : 'text-[#B4B6AE] hover:text-[#F5F3ED] hover:bg-white/[0.04]'
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="jvWorkerObsidianActive"
                      transition={{ duration: prefersReduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-xl bg-[#242923] border border-[#B08D57]/35"
                    >
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[2.5px] h-5 rounded-r-full bg-[#B08D57]" />
                    </motion.div>
                  )}

                  <div className="relative z-10 flex items-center gap-3 min-w-0">
                    <Icon
                      className={cn(
                        'w-[17px] h-[17px] shrink-0 stroke-[1.65] transition-colors duration-250',
                        isActive ? 'text-[#D8C29A]' : 'text-[#85877F] group-hover:text-[#D8C29A]'
                      )}
                    />
                    <span className={cn('truncate', isActive ? 'font-medium' : 'font-normal')}>
                      {itemLabel}
                    </span>
                  </div>
                  {isActive && <ChevronRight className="relative z-10 w-3.5 h-3.5 text-[#B08D57]" />}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Refined Logout & Footer */}
        <div className="px-3 py-4 border-t border-white/[0.08] space-y-3">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] text-[#C8BEB0] hover:text-[#F5F3ED] hover:bg-white/[0.05] transition-colors duration-250"
          >
            <LogOut className="w-[17px] h-[17px] shrink-0 stroke-[1.65] text-[#B08D57]" />
            <span>{t('common.logout')}</span>
          </button>

          <div className="px-3.5 pt-2.5 border-t border-white/[0.06]">
            <p className="text-[10px] tracking-[0.14em] uppercase text-[#85877F]">
              {t('brand.name')}
            </p>
            <p className="text-[10.5px] italic text-[#D8C29A]/70 mt-0.5">
              {t('brand.tagline')}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative overflow-x-clip">
        {/* Minimal Executive Top Header */}
        <header className="sticky top-0 z-30 h-[68px] bg-[#F5F3ED]/95 backdrop-blur-sm border-b border-[#E8E3D9] px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E8E3D9] bg-[#FFFEFA] text-[#242923] hover:border-[#B08D57]/50 transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="hidden sm:block text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#85877F]">
                {t('brand.name')}
              </p>
              <h1 className="text-base sm:text-[17px] font-semibold text-[#242923] tracking-[-0.015em] truncate">
                {resolvedTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <LanguageSwitcher variant="worker" />
            <div className="hidden sm:flex items-center gap-3 pl-3.5 border-l border-[#E8E3D9]">
              <div className="text-right">
                <p className="text-[13px] font-semibold text-[#242923] leading-tight">
                  {user.name}
                </p>
                <p className="text-[11px] text-[#85877F] mt-0.5">
                  @{user.username} <span className="text-[#B08D57] mx-1">•</span>{' '}
                  <span className="uppercase tracking-[0.1em] text-[10px] font-medium">
                    {tRole(user.role)}
                  </span>
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#171A18] border border-[#B08D57]/55 text-[#D8C29A] flex items-center justify-center font-semibold text-sm shrink-0">
                {user.name?.charAt(0).toUpperCase() || 'W'}
              </div>
            </div>

            <div className="sm:hidden w-8 h-8 rounded-full bg-[#171A18] border border-[#B08D57]/55 text-[#D8C29A] flex items-center justify-center font-semibold text-xs shrink-0">
              {user.name?.charAt(0).toUpperCase() || 'W'}
            </div>

            <button
              type="button"
              onClick={logout}
              className="p-2 rounded-lg text-[#85877F] hover:text-[#242923] hover:bg-[#E8E3D9]/60 transition-colors"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>
        </header>

        <motion.main
          initial={prefersReduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 p-4 sm:p-6 lg:p-10 max-w-6xl w-full mx-auto"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
