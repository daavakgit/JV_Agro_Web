'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  Warehouse,
  Factory,
  HardHat,
  Wallet,
  HandCoins,
  Package,
  TrendingUp,
  Receipt,
  BarChart3,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  Search,
  Leaf,
  ChevronRight,
} from 'lucide-react';
import { LoadingState } from '@/components/ui';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Farmers', href: '/farmers', icon: Users, permission: 'farmers' },
  { label: 'Purchases', href: '/purchases', icon: ShoppingBag, permission: 'purchases' },
  { label: 'Inventory', href: '/inventory', icon: Warehouse, permission: 'inventory' },
  { label: 'Processing', href: '/processing', icon: Factory, permission: 'processing' },
  { label: 'Workers', href: '/workers', icon: HardHat, permission: 'workers' },
  { label: 'Salary Management', href: '/salaries', icon: Wallet, permission: 'salaries' },
  { label: 'Advances', href: '/advances', icon: HandCoins, permission: 'salaries' },
  { label: 'Karuppatti', href: '/karuppatti', icon: Package, permission: 'karuppatti' },
  { label: 'Sales', href: '/sales', icon: TrendingUp, permission: 'sales' },
  { label: 'Expenses', href: '/expenses', icon: Receipt, permission: 'expenses' },
  { label: 'Reports', href: '/reports', icon: BarChart3, permission: 'reports' },
  { label: 'User Management', href: '/users', icon: ShieldCheck, adminOnly: true },
  { label: 'Settings', href: '/settings', icon: Settings, permission: 'settings' },
];

export function AppLayout({
  children,
  pageTitle,
}: {
  children: React.ReactNode;
  pageTitle?: string;
}) {
  const { user, loading, logout, hasPermission, isAdmin, isWorker } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && isWorker) {
      router.replace(user.mustChangePassword ? '/worker/change-password' : '/worker');
    }
  }, [loading, user, isWorker, router]);

  if (loading || !user || isWorker) {
    return (
      <div className="min-h-screen bg-[#F8F7F0] flex items-center justify-center">
        <LoadingState message="Authenticating J&V Agro ERP..." />
      </div>
    );
  }

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.adminOnly) return isAdmin;
    if (!item.permission) return true;
    return hasPermission(item.permission);
  });

  const currentNav = NAV_ITEMS.find((n) => pathname.startsWith(n.href));
  const resolvedTitle = pageTitle || currentNav?.label || 'J&V Agro ERP';

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const q = searchQuery.toLowerCase();
    const matchedNav = visibleNavItems.find((item) =>
      item.label.toLowerCase().includes(q)
    );
    if (matchedNav) {
      router.push(matchedNav.href);
      setSearchQuery('');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F0] flex text-[#202B24]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#173F2A]/50 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={cn(
          'fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#173F2A] text-white flex flex-col transition-transform duration-200 ease-in-out shrink-0 no-print',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-[#D4A84B] text-[#173F2A] flex items-center justify-center shadow-sm shrink-0">
              <Leaf className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-wide text-white leading-tight truncate">
                J&V AGRO
              </h2>
              <p className="text-[10px] font-medium uppercase tracking-widest text-[#D4A84B] truncate mt-0.5">
                Industries ERP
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

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-[#245C3A] text-white shadow-sm border border-[#D4A84B]/30'
                    : 'text-white/75 hover:text-white hover:bg-white/5'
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
        </nav>

        {/* Tagline Footer */}
        <div className="px-5 py-4 border-t border-white/10 bg-[#133322]">
          <p className="text-[11px] italic text-[#D4A84B]/90 font-medium text-center">
            &ldquo;Rooted in Tradition. Built on Trust.&rdquo;
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5E9E2] px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#202B24] hover:bg-[#F8F7F0]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-[#202B24] truncate">
              {resolvedTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Quick Jump Search */}
            <form onSubmit={handleGlobalSearch} className="hidden md:block relative w-60">
              <Search className="w-4 h-4 text-[#7A857D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to module..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8F7F0] border border-[#E5E9E2] rounded-lg focus:outline-none focus:bg-white focus:border-[#245C3A]"
              />
            </form>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setShowNotifs(!showNotifs)}
                className="p-2 rounded-lg text-[#7A857D] hover:text-[#245C3A] hover:bg-[#F8F7F0] relative transition-colors"
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                <span className="w-2 h-2 rounded-full bg-[#D4A84B] absolute top-1.5 right-1.5" />
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E5E9E2] rounded-xl shadow-elevated p-4 z-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#202B24]">
                      System Notices
                    </span>
                    <button
                      onClick={() => setShowNotifs(false)}
                      className="text-xs text-[#7A857D] hover:text-[#202B24]"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2.5 text-xs text-[#7A857D]">
                    <div className="p-2.5 rounded-lg bg-[#F8F7F0] border border-[#E5E9E2]">
                      <p className="font-semibold text-[#202B24]">Active Session</p>
                      <p className="mt-0.5">
                        Signed in as {user.name} ({user.role}). All calculations synced with live ledger.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile & Logout */}
            <div className="flex items-center gap-3 pl-3 border-l border-[#E5E9E2]">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-[#202B24] leading-tight">
                  {user.name}
                </p>
                <p className="text-[11px] font-medium text-[#245C3A] uppercase tracking-wider">
                  {user.role}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#245C3A] text-white font-bold text-sm flex items-center justify-center shrink-0">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <button
                onClick={logout}
                className="p-2 rounded-lg text-[#7A857D] hover:text-red-600 hover:bg-red-50 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

