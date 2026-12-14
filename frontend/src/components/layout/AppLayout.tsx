'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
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
  Bell,
  Search,
  Calendar,
  ChevronDown,
} from 'lucide-react';
import { LoadingState } from '@/components/ui';
import { CinematicSidebar, type SidebarNavItem } from '@/components/layout/CinematicSidebar';
import { CinematicTractor } from '@/components/cinematic/CinematicTractor';
import { FloatingBotanicals } from '@/components/cinematic/FloatingBotanicals';

const NAV_ITEMS: SidebarNavItem[] = [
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
  immersive = false,
  backdrop = 'luxury-ivory',
}: {
  children: React.ReactNode;
  pageTitle?: string;
  immersive?: boolean;
  backdrop?: 'default' | 'immersive' | 'luxury-ivory';
}) {
  const { user, loading, logout, hasPermission, isAdmin, isWorker } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && isWorker) {
      router.replace(user.mustChangePassword ? '/worker/change-password' : '/worker');
    }
  }, [loading, user, isWorker, router]);

  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  if (loading || !user || isWorker) {
    return (
      <div className="min-h-screen bg-[#F7F5EE] flex items-center justify-center">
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

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const isImmersive = immersive || backdrop === 'immersive';
  const isLuxuryIvory = !isImmersive && backdrop === 'luxury-ivory';

  return (
    <div
      className={
        isImmersive
          ? 'min-h-screen bg-[#061D15] flex text-[#26342D]'
          : 'min-h-screen bg-[#F7F5EE] flex text-[#26342D]'
      }
    >
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0B2B20]/60 backdrop-blur-sm lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Executive Deep Forest-Green Sidebar */}
      <CinematicSidebar
        items={visibleNavItems}
        pathname={pathname}
        sidebarOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative overflow-x-hidden">
        {/* Full-Bleed Sunlit Agricultural Backdrop when immersive (Executive Dashboard) */}
        {isImmersive && (
          <div className="pointer-events-none fixed lg:absolute inset-0 z-0 overflow-hidden flex flex-col" aria-hidden="true">
            {/* Upper panoramic sunlit farm field blending into deep forest green below */}
            <div className="relative h-[470px] sm:h-[520px] w-full overflow-hidden shrink-0">
              <img
                src="/images/hero-field-clean.jpg"
                alt="J&V Agro sunrise agricultural fields"
                className="w-full h-full object-cover object-[center_45%]"
              />
              {/* Horizon driving green tractor gliding across sunlit fields */}
              {!prefersReduced && (
                <div className="hidden md:block absolute inset-x-0 top-[210px] sm:top-[225px] z-[1]">
                  <CinematicTractor contained />
                </div>
              )}
              <div
                className="absolute inset-0 z-[2]"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(6,29,21,0.58) 0%, rgba(11,43,32,0.28) 38%, rgba(8,36,26,0.55) 75%, #061D15 100%)',
                }}
              />
            </div>

            {/* Ambient deep emerald glows + swaying botanical leaves framing lower corners */}
            <div className="relative flex-1 w-full bg-[#061D15]">
              <div className="absolute -left-24 top-20 w-96 h-96 rounded-full bg-[#176B45]/25 blur-[110px]" />
              <div className="absolute -right-20 top-48 w-96 h-96 rounded-full bg-[#C5A46D]/10 blur-[120px]" />
              <FloatingBotanicals variant="hero" />
            </div>
          </div>
        )}

        {/* Warm Ivory + Soft Emerald & Champagne Gold Luxury Atmosphere (Farmer Management) */}
        {isLuxuryIvory && (
          <div
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
            aria-hidden="true"
          >
            {/* Layered warm ivory gradient base */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 12% 8%, rgba(23,107,69,0.065) 0%, transparent 45%), radial-gradient(circle at 88% 12%, rgba(197,164,109,0.095) 0%, transparent 42%), linear-gradient(180deg, #F7F5EE 0%, #F4F2EA 55%, #EFF3EC 100%)',
              }}
            />

            {/* Subtle drifting ambient light spots */}
            <div className="jv-ambient-drift absolute -top-24 left-[8%] w-[420px] h-[420px] rounded-full bg-[#176B45]/[0.06] blur-[110px]" />
            <div className="jv-ambient-drift-slow absolute top-[18%] -right-24 w-[460px] h-[460px] rounded-full bg-[#C5A46D]/[0.085] blur-[120px]" />
            <div className="jv-ambient-drift absolute -bottom-28 left-[36%] w-[400px] h-[400px] rounded-full bg-[#176B45]/[0.045] blur-[115px]" />

            {/* Subtle fine architectural dot texture */}
            <div
              className="absolute inset-0 opacity-60"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(11,43,32,0.045) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />

            {/* Ultra-subtle low-opacity tobacco leaf silhouettes framing far background */}
            <svg
              viewBox="0 0 240 240"
              fill="none"
              className="hidden md:block absolute -right-10 top-12 w-72 h-72 text-[#176B45] opacity-[0.04]"
            >
              <path
                d="M210 20C140 28 74 84 44 166C32 198 34 222 34 222C34 222 104 198 152 146C198 96 210 20 210 20Z"
                fill="currentColor"
              />
              <path
                d="M196 34C138 86 92 146 44 214"
                stroke="#C5A46D"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
            <svg
              viewBox="0 0 220 220"
              fill="none"
              className="hidden md:block absolute -left-12 bottom-6 w-64 h-64 text-[#0B2B20] opacity-[0.035]"
            >
              <path
                d="M20 24C86 32 146 82 178 156C190 186 188 206 188 206C188 206 122 184 76 138C32 92 20 24 20 24Z"
                fill="currentColor"
              />
            </svg>
          </div>
        )}

        {/* Top Executive Header Bar */}
        <header
          className={
            isImmersive
              ? 'sticky top-0 z-30 h-16 bg-[#0B2B20]/35 backdrop-blur-md border-b border-white/15 px-4 lg:px-8 flex items-center justify-between gap-4 no-print'
              : isLuxuryIvory
              ? 'sticky top-0 z-30 h-16 bg-[#F7F5EE]/85 backdrop-blur-md border-b border-[#DFDCD0] px-4 lg:px-8 flex items-center justify-between gap-4 no-print'
              : 'sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-[#E4E7DF] px-4 lg:px-8 flex items-center justify-between gap-4 no-print'
          }
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className={
                isImmersive
                  ? 'lg:hidden p-2 rounded-xl text-white hover:bg-white/10 transition-colors'
                  : 'lg:hidden p-2 rounded-xl text-[#0B2B20] hover:bg-[#F7F5EE] transition-colors'
              }
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1
                className={
                  isImmersive
                    ? 'text-base sm:text-lg font-bold text-white tracking-tight truncate drop-shadow-sm'
                    : 'text-base sm:text-lg font-bold text-[#0B2B20] tracking-tight truncate'
                }
              >
                {resolvedTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* Quick Jump Search with Ctrl+K */}
            <form onSubmit={handleGlobalSearch} className="hidden md:block relative w-64 lg:w-72 group">
              <Search
                className={
                  isImmersive
                    ? 'w-4 h-4 text-white/75 group-focus-within:text-[#C5A46D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2'
                    : 'w-4 h-4 text-[#6A7870] group-focus-within:text-[#176B45] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2'
                }
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search anything or jump..."
                className={
                  isImmersive
                    ? 'w-full pl-9 pr-14 py-1.5 text-sm bg-[#0B2B20]/55 backdrop-blur-md border border-white/20 rounded-full text-white placeholder:text-white/75 focus:outline-none focus:bg-[#0B2B20]/80 focus:border-[#C5A46D]/60 focus:ring-2 focus:ring-[#C5A46D]/20 transition-all'
                    : 'w-full pl-9 pr-14 py-1.5 text-sm bg-[#F7F5EE] border border-[#E2E4DA] rounded-xl text-[#26342D] placeholder:text-[#7A857D] focus:outline-none focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/15 transition-all'
                }
              />
              <kbd
                className={
                  isImmersive
                    ? 'hidden lg:inline-flex items-center px-2 py-0.5 text-[10px] font-semibold text-white/85 bg-white/10 border border-white/20 rounded-full absolute right-2.5 top-1/2 -translate-y-1/2'
                    : 'hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-[#6A7870] bg-white border border-[#E0E2D9] rounded-md absolute right-2.5 top-1/2 -translate-y-1/2'
                }
              >
                Ctrl+K
              </kbd>
            </form>

            {/* Current Business Date Pill */}
            <div
              className={
                isImmersive
                  ? 'hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-white text-xs font-semibold text-[#0B2B20] shadow-sm'
                  : 'hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F5EE] border border-[#E2E4DA] text-xs font-medium text-[#26342D]'
              }
            >
              <Calendar className="w-3.5 h-3.5 text-[#176B45]" />
              <span>{todayLabel}</span>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifs((v) => !v);
                  setShowProfileMenu(false);
                }}
                className={
                  isImmersive
                    ? 'p-2 rounded-full bg-white/90 text-[#0B2B20] hover:bg-white shadow-sm relative transition-all'
                    : 'p-2 rounded-xl text-[#5F6F66] hover:text-[#176B45] hover:bg-[#E8EFE9]/70 relative transition-colors border border-transparent hover:border-[#E4E7DF]'
                }
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="w-2 h-2 rounded-full bg-[#C5A46D] ring-2 ring-white absolute top-1.5 right-1.5" />
              </button>

              <AnimatePresence>
                {showNotifs && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-2 w-72 bg-white border border-[#E4E7DF] rounded-2xl shadow-[0_18px_40px_-12px_rgba(11,43,32,0.28)] p-4 z-50"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B2B20]">
                        System Notices
                      </span>
                      <button
                        onClick={() => setShowNotifs(false)}
                        className="text-xs font-medium text-[#6A7870] hover:text-[#0B2B20]"
                      >
                        Close
                      </button>
                    </div>
                    <div className="space-y-2.5 text-xs text-[#5E6E65]">
                      <div className="p-3 rounded-xl bg-[#F7F5EE] border border-[#E4E7DF]">
                        <p className="font-semibold text-[#0B2B20]">Active Ledger Sync</p>
                        <p className="mt-0.5 leading-relaxed">
                          Signed in as {user.name} ({user.role}). All calculations synced with live ledger.
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Profile Dropdown & Logout */}
            <div
              className={
                isImmersive
                  ? 'relative flex items-center gap-2 pl-2.5 sm:pl-3 border-l border-white/20'
                  : 'relative flex items-center gap-2 pl-2.5 sm:pl-3 border-l border-[#E4E7DF]'
              }
            >
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu((v) => !v);
                  setShowNotifs(false);
                }}
                className={
                  isImmersive
                    ? 'flex items-center gap-2.5 py-1 px-2 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 transition-colors text-left'
                    : 'flex items-center gap-2.5 py-1 px-1.5 rounded-xl hover:bg-[#F7F5EE] transition-colors text-left'
                }
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-[#176B45] to-[#0B2B20] text-white font-bold text-sm flex items-center justify-center shrink-0 ring-2 ring-[#C5A46D]/60 shadow-sm">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block">
                  <p
                    className={
                      isImmersive
                        ? 'text-sm font-semibold text-white leading-tight'
                        : 'text-sm font-semibold text-[#0B2B20] leading-tight'
                    }
                  >
                    {user.name}
                  </p>
                  <p
                    className={
                      isImmersive
                        ? 'text-[10px] font-semibold text-[#C5A46D] uppercase tracking-wider'
                        : 'text-[10px] font-semibold text-[#176B45] uppercase tracking-wider'
                    }
                  >
                    {user.role}
                  </p>
                </div>
                <ChevronDown className={isImmersive ? 'hidden sm:block w-3.5 h-3.5 text-white/80' : 'hidden sm:block w-3.5 h-3.5 text-[#6A7870]'} />
              </button>

              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 top-12 w-52 bg-white border border-[#E4E7DF] rounded-2xl shadow-[0_18px_40px_-12px_rgba(11,43,32,0.28)] p-2 z-50"
                  >
                    <div className="px-3 py-2 border-b border-[#E4E7DF] mb-1">
                      <p className="text-xs font-bold text-[#0B2B20] truncate">{user.name}</p>
                      <p className="text-[11px] text-[#6A7870] truncate">{user.role}</p>
                    </div>
                    {hasPermission('settings') && (
                      <Link
                        href="/settings"
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#26342D] hover:bg-[#F7F5EE] hover:text-[#176B45] transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5" />
                        <span>Business Settings</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                onClick={logout}
                className={
                  isImmersive
                    ? 'p-2 rounded-full bg-white/10 text-white/85 hover:bg-red-500/80 hover:text-white transition-colors border border-white/15'
                    : 'p-2 rounded-xl text-[#6A7870] hover:text-red-600 hover:bg-red-50 transition-colors'
                }
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body (opacity-only fade avoids CSS transform containing-block traps) */}
        <motion.main
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.24, ease: 'easeOut' }}
          className="relative z-10 flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}

