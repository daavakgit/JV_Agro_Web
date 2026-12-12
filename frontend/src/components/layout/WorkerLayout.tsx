'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/ui';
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
  AlertTriangle,
} from 'lucide-react';

interface WorkerNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const WORKER_NAV_ITEMS: WorkerNavItem[] = [
  { label: 'My Dashboard', href: '/worker', icon: LayoutDashboard },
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
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && !isWorker) {
      router.replace('/dashboard');
    } else if (
      !loading &&
      user &&
      isWorker &&
      user.mustChangePassword &&
      pathname !== '/worker/change-password'
    ) {
      router.replace('/worker/change-password');
    }
  }, [loading, user, isWorker, pathname, router]);

  if (loading || !user || !isWorker) {
    return (
      <div className="min-h-screen bg-[#F8F7F0] flex items-center justify-center">
        <LoadingState message="Loading your J&V Agro Worker Portal..." />
      </div>
    );
  }

  if (user.mustChangePassword && pathname !== '/worker/change-password') {
    return (
      <div className="min-h-screen bg-[#F8F7F0] flex items-center justify-center">
        <LoadingState message="Redirecting to Change Temporary Password..." />
      </div>
    );
  }

  const resolvedTitle =
    pageTitle ||
    WORKER_NAV_ITEMS.find((item) => item.href === pathname)?.label ||
    'My Worker Portal';

  return (
    <div className="min-h-screen bg-[#F8F7F0] flex text-[#202B24]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#173F2A]/50 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Worker Sidebar */}
      <aside
        className={cn(
          'fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#173F2A] text-white flex flex-col transition-transform duration-200 ease-in-out shrink-0 no-print',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <Link href="/worker" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4A84B] text-[#173F2A] flex items-center justify-center shadow-sm shrink-0">
              <Leaf className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-wide text-white leading-tight truncate">
                J&amp;V AGRO
              </h2>
              <p className="text-[10px] font-medium uppercase tracking-widest text-[#D4A84B] truncate mt-0.5">
                Worker Portal
              </p>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {WORKER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            const disabled = Boolean(user.mustChangePassword && item.href !== '/worker/change-password');
            return (
              <Link
                key={item.href}
                href={disabled ? '/worker/change-password' : item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-[#245C3A] text-white shadow-sm border border-[#D4A84B]/30'
                    : disabled
                    ? 'text-white/35 cursor-not-allowed'
                    : 'text-white/80 hover:text-white hover:bg-white/5'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0',
                      isActive ? 'text-[#D4A84B]' : 'text-white/60'
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-[#D4A84B]" />}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-red-200 hover:text-white hover:bg-red-500/20 transition-colors mt-2"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </nav>

        <div className="px-5 py-4 border-t border-white/10 bg-[#123221]">
          <p className="text-[11px] italic text-[#D4A84B]/90">
            &ldquo;Rooted in Tradition. Built on Trust.&rdquo;
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#E5E9E2] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E5E9E2] text-[#202B24] hover:bg-[#F8F7F0]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-[#202B24] truncate">
              {resolvedTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-[#202B24] leading-tight">{user.name}</p>
              <p className="text-[11px] font-medium text-[#245C3A]">@{user.username} • Worker</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#245C3A] text-white flex items-center justify-center font-bold text-sm">
              {user.name?.charAt(0).toUpperCase() || 'W'}
            </div>
            <button
              onClick={logout}
              className="p-2 rounded-lg text-[#7A857D] hover:text-red-600 hover:bg-red-50 transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {user.mustChangePassword && (
            <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-950 no-print">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">First-Time Login Security</p>
                <p className="text-xs mt-0.5">
                  Please change your temporary password below before accessing your work logs, salary details, and advances.
                </p>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

