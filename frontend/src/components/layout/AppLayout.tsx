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
  Layers,
  Plus,
  Eye,
  Trash2,
  Archive,
  Check,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber, formatDate } from '@/lib/utils';
import { useActiveBatch } from '@/context/BatchContext';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { LoadingState, Modal, Button, Input, Textarea, AlertBanner, Badge } from '@/components/ui';
import { CinematicSidebar, type SidebarNavItem } from '@/components/layout/CinematicSidebar';
import { CinematicTractor } from '@/components/cinematic/CinematicTractor';
import { FloatingBotanicals } from '@/components/cinematic/FloatingBotanicals';

const NAV_ITEMS: SidebarNavItem[] = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Farmers', href: '/farmers', icon: Users, permission: 'farmers' },
  { label: 'Purchases', href: '/purchases', icon: ShoppingBag, permission: 'purchases' },
  { label: 'Inventory', href: '/inventory', icon: Warehouse, permission: 'inventory' },
  { label: 'Workers', href: '/workers', icon: HardHat, permission: 'workers' },
  { label: 'Processing', href: '/processing', icon: Factory, permission: 'processing' },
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
  const { t, tRole, tStage } = useLanguage();
  const {
    batches,
    selectedBatchId,
    selectedBatch,
    selectBatch,
    createBatch,
    deleteBatch,
    refreshBatches,
  } = useActiveBatch();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showBatchMenu, setShowBatchMenu] = useState(false);
  const [createBatchOpen, setCreateBatchOpen] = useState(false);
  const [newBatchForm, setNewBatchForm] = useState({
    batchName: '',
    warehouseLocation: 'Warehouse-A',
    notes: '',
  });
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchFormError, setBatchFormError] = useState('');
  const [batchDetailsModal, setBatchDetailsModal] = useState<any>(null);
  const [batchDetailsLoading, setBatchDetailsLoading] = useState(false);
  const [deleteBatchTarget, setDeleteBatchTarget] = useState<{
    batch: any;
    errorMsg: string;
    blocked: boolean;
  } | null>(null);
  const [deleteBatchSubmitting, setDeleteBatchSubmitting] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && isWorker) {
      router.replace('/worker/dashboard');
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

  // Safety guard: release any stale body scroll lock after route navigation when no modal dialog is open
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const openDialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (openDialogs.length === 0) {
        if (document.body.style.overflow === 'hidden') {
          document.body.style.overflow = '';
        }
        if (document.documentElement.style.overflow === 'hidden') {
          document.documentElement.style.overflow = '';
        }
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (loading || !user || isWorker) {
    return (
      <div className="min-h-screen bg-[#F7F5EE] flex items-center justify-center">
        <LoadingState message="Authenticating J&V Agro ERP..." />
      </div>
    );
  }

  const navLabelMap: Record<string, string> = {
    '/admin/dashboard': t('nav.dashboard'),
    '/farmers': t('nav.farmers'),
    '/purchases': t('nav.purchases'),
    '/inventory': t('nav.inventory'),
    '/workers': t('nav.workers'),
    '/processing': t('nav.processing'),
    '/salaries': t('nav.salaries'),
    '/advances': t('nav.advances'),
    '/karuppatti': t('nav.karuppatti'),
    '/sales': t('nav.sales'),
    '/expenses': t('nav.expenses'),
    '/reports': t('nav.reports'),
    '/users': t('nav.users'),
    '/settings': t('nav.settings'),
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.adminOnly) return isAdmin;
    if (!item.permission) return true;
    return hasPermission(item.permission);
  }).map((item) => ({
    ...item,
    label: navLabelMap[item.href] || item.label,
  }));

  const currentNav = NAV_ITEMS.find((n) => pathname.startsWith(n.href));
  const resolvedTitle =
    (currentNav && navLabelMap[currentNav.href]) ||
    pageTitle ||
    t('brand.name');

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

  const openBatchDetails = async (batchIdToOpen: string) => {
    if (!batchIdToOpen) return;
    setShowBatchMenu(false);
    setBatchDetailsLoading(true);
    setBatchDetailsModal({ id: batchIdToOpen });
    try {
      const res = await api.get(`/inventory/${batchIdToOpen}`);
      setBatchDetailsModal(res.data?.data || null);
    } catch {
      const fallback = batches.find((b) => b.id === batchIdToOpen) || null;
      setBatchDetailsModal(fallback);
    } finally {
      setBatchDetailsLoading(false);
    }
  };

  const handleSelectBatchFromHeader = (id: string, openDetails = false) => {
    selectBatch(id);
    setShowBatchMenu(false);
    if (id && openDetails) {
      openBatchDetails(id);
    }
  };

  const handleCreateNewBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchFormError('');
    setBatchSubmitting(true);
    try {
      const created = await createBatch({
        batchName: newBatchForm.batchName.trim() || undefined,
        warehouseLocation: newBatchForm.warehouseLocation.trim() || 'Warehouse-A',
        notes: newBatchForm.notes.trim() || undefined,
      });
      setCreateBatchOpen(false);
      setNewBatchForm({ batchName: '', warehouseLocation: 'Warehouse-A', notes: '' });
      openBatchDetails(created.id);
    } catch (err) {
      setBatchFormError(getErrorMessage(err));
    } finally {
      setBatchSubmitting(false);
    }
  };

  const openDeleteBatchConfirm = (batch: any) => {
    setShowBatchMenu(false);
    setDeleteBatchTarget({ batch, errorMsg: '', blocked: false });
  };

  const handleConfirmDeleteBatch = async (force = false) => {
    if (!deleteBatchTarget?.batch) return;
    setDeleteBatchSubmitting(true);
    setDeleteBatchTarget((prev) => (prev ? { ...prev, errorMsg: '' } : null));
    try {
      const targetId = deleteBatchTarget.batch.id;
      await deleteBatch(targetId, force);
      if (batchDetailsModal?.id === targetId) {
        setBatchDetailsModal(null);
      }
      setDeleteBatchTarget(null);
    } catch (err: any) {
      const status = err?.response?.status;
      setDeleteBatchTarget((prev) =>
        prev
          ? {
              ...prev,
              errorMsg: getErrorMessage(err),
              blocked: status === 409,
            }
          : null
      );
    } finally {
      setDeleteBatchSubmitting(false);
    }
  };

  const handleArchiveBatchInstead = async () => {
    if (!deleteBatchTarget?.batch) return;
    setDeleteBatchSubmitting(true);
    setDeleteBatchTarget((prev) => (prev ? { ...prev, errorMsg: '' } : null));
    try {
      const targetId = deleteBatchTarget.batch.id;
      await api.patch(`/inventory/${targetId}/archive`, {
        reason: 'Archived from header batch selector',
      });
      if (selectedBatchId === targetId) {
        selectBatch('');
      }
      if (batchDetailsModal?.id === targetId) {
        setBatchDetailsModal(null);
      }
      await refreshBatches();
      setDeleteBatchTarget(null);
    } catch (err) {
      setDeleteBatchTarget((prev) =>
        prev ? { ...prev, errorMsg: getErrorMessage(err) } : null
      );
    } finally {
      setDeleteBatchSubmitting(false);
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

      {/* Main Content Area (overflow-x-clip avoids creating a nested scroll container that breaks scrolling & sticky headers) */}
      <div className="flex-1 flex flex-col min-w-0 relative overflow-x-clip">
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
                placeholder={t('common.searchJumpPlaceholder')}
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

            {/* Header Batch Selector + Add Batch Option */}
            <div className="relative flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowBatchMenu((v) => !v);
                  setShowNotifs(false);
                  setShowProfileMenu(false);
                }}
                className={
                  isImmersive
                    ? 'inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-[#C5A46D]/45 text-xs font-semibold text-white shadow-sm transition-all max-w-[200px]'
                    : 'inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F7F5EE] border border-[#DFDCD0] hover:border-[#C5A46D] text-xs font-semibold text-[#0B2B20] shadow-sm transition-all max-w-[200px]'
                }
                title="Select or switch active business batch"
              >
                <Layers className={isImmersive ? 'w-3.5 h-3.5 text-[#F6E6C6] shrink-0' : 'w-3.5 h-3.5 text-[#176B45] shrink-0'} />
                <span className="truncate">
                  {selectedBatch ? selectedBatch.batchNumber : t('common.allBatches')}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
              </button>

              {selectedBatch && (
                <button
                  type="button"
                  onClick={() => openBatchDetails(selectedBatch.id)}
                  className={
                    isImmersive
                      ? 'p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-[#F6E6C6] border border-white/20 transition-colors'
                      : 'p-1.5 rounded-xl bg-[#E8EFE9] hover:bg-[#176B45] text-[#176B45] hover:text-white border border-[#176B45]/20 transition-colors'
                  }
                  title="View Selected Batch Details"
                  aria-label="View Selected Batch Details"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}

              {hasPermission('inventory') && (
                <button
                  type="button"
                  onClick={() => {
                    setBatchFormError('');
                    setShowBatchMenu(false);
                    setCreateBatchOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#C5A46D] hover:bg-[#B49158] text-[#0B2B20] text-xs font-bold shadow-sm transition-all active:scale-95 whitespace-nowrap"
                  title="Create a new fresh batch"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('common.addBatch')}</span>
                </button>
              )}

              <AnimatePresence>
                {showBatchMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 top-11 w-80 bg-white border border-[#DFDCD0] rounded-2xl shadow-[0_20px_44px_-12px_rgba(11,43,32,0.32)] p-2 z-50"
                  >
                    <div className="px-3 py-2 border-b border-[#EAECE6] flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B2B20]">
                        {t('common.selectActiveBatch')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowBatchMenu(false)}
                        className="text-[#6A7870] hover:text-[#0B2B20]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="max-h-64 overflow-y-auto py-1.5 space-y-1">
                      <button
                        type="button"
                        onClick={() => handleSelectBatchFromHeader('')}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                          !selectedBatchId
                            ? 'bg-[#E8EFE9] text-[#0B2B20] font-bold border border-[#176B45]/25'
                            : 'hover:bg-[#F7F5EE] text-[#26342D]'
                        }`}
                      >
                        <div>
                          <p className="font-semibold">{t('common.allBatchesCombined')}</p>
                          <p className="text-[10px] text-[#6A7870]">
                            {t('common.allBatchesDesc')}
                          </p>
                        </div>
                        {!selectedBatchId && <Check className="w-4 h-4 text-[#176B45]" />}
                      </button>

                      {batches.map((b) => {
                        const isSel = selectedBatchId === b.id;
                        return (
                          <div
                            key={b.id}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${
                              isSel
                                ? 'bg-[#E8EFE9] text-[#0B2B20] border border-[#176B45]/30'
                                : 'hover:bg-[#F7F5EE] text-[#26342D]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectBatchFromHeader(b.id, true)}
                              className="flex-1 text-left min-w-0"
                            >
                              <p className="font-mono font-bold text-[#176B45] truncate">
                                {b.batchNumber}{' '}
                                <span className="font-sans font-semibold text-[#0B2B20]">
                                  • {b.farmerName}
                                </span>
                              </p>
                              <p className="text-[10px] text-[#6A7870] truncate">
                                {t('common.currentStock')}: {formatNumber(b.currentQuantity)} {b.quantityUnit} • {tStage(b.processingStatus)}
                              </p>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openBatchDetails(b.id)}
                                className="p-1.5 rounded-lg bg-white border border-[#DFDCD0] text-[#176B45] hover:bg-[#176B45] hover:text-white transition-colors"
                                title="Show Batch Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              {hasPermission('inventory') && (
                                <button
                                  type="button"
                                  onClick={() => openDeleteBatchConfirm(b)}
                                  className="p-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                                  title="Delete Batch"
                                  aria-label={`Delete batch ${b.batchNumber}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {hasPermission('inventory') && (
                      <div className="pt-1.5 mt-1 border-t border-[#EAECE6]">
                        <button
                          type="button"
                          onClick={() => {
                            setShowBatchMenu(false);
                            setBatchFormError('');
                            setCreateBatchOpen(true);
                          }}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-[#176B45] to-[#0B2B20] text-white text-xs font-bold hover:opacity-95 transition-opacity"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#F6E6C6]" />
                          {t('common.createNewBatch')}
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Language Switcher (English / தமிழ்) */}
            <LanguageSwitcher variant={isImmersive ? 'admin-immersive' : 'admin'} />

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
                    {user.role ? tRole(user.role) : user.role}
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
                        <span>{t('common.businessSettings')}</span>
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
                      <span>{t('common.signOut')}</span>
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
          {selectedBatch && (
            <div className="mb-4 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#0B2B20] via-[#124A35] to-[#176B45] text-white border border-[#C5A46D]/45 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs no-print">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#C5A46D]/25 text-[#F6E6C6] font-mono font-bold border border-[#C5A46D]/40">
                  <Layers className="w-3.5 h-3.5" />
                  {selectedBatch.batchNumber}
                </span>
                <span className="font-semibold">{selectedBatch.farmerName}</span>
                <span className="text-white/75">
                  • Current Stock: {formatNumber(selectedBatch.currentQuantity)} {selectedBatch.quantityUnit} • Stage: {selectedBatch.processingStatus}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openBatchDetails(selectedBatch.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[#F6E6C6] font-semibold transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {t('common.batchDetails')}
                </button>
                <button
                  type="button"
                  onClick={() => selectBatch('')}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium transition-colors"
                >
                  {t('common.showAllBatches')}
                </button>
              </div>
            </div>
          )}

          {children}
        </motion.main>

        {/* Header Modal: Create New Fresh Batch */}
        <Modal
          isOpen={createBatchOpen}
          onClose={() => !batchSubmitting && setCreateBatchOpen(false)}
          title="Start New Batch"
          subtitle="Create a new batch to start Dashboard, Purchases, Inventory, Processing, Sales, Expenses, and Reports fresh."
          variant="luxury3d"
          headerIcon={<Layers className="w-5 h-5" />}
          size="sm"
        >
          <form onSubmit={handleCreateNewBatch} className="space-y-4">
            {batchFormError && (
              <AlertBanner
                type="error"
                message={batchFormError}
                onDismiss={() => setBatchFormError('')}
              />
            )}
            <div className="rounded-xl bg-[#F7F5EE] border border-[#DFDCD0] px-3.5 py-2.5 text-xs text-[#26342D]">
              Selecting this new batch starts all operational &amp; financial records fresh from 0 while keeping your registered Farmers and Workers available.
            </div>
            <Input
              label="Batch Label / Season Name"
              value={newBatchForm.batchName}
              onChange={(e) => setNewBatchForm({ ...newBatchForm, batchName: e.target.value })}
              placeholder="e.g. Batch 2 — Harvest Lot"
            />
            <Input
              label="Warehouse Location"
              value={newBatchForm.warehouseLocation}
              onChange={(e) =>
                setNewBatchForm({ ...newBatchForm, warehouseLocation: e.target.value })
              }
              placeholder="Warehouse-A"
            />
            <Textarea
              label="Notes (Optional)"
              value={newBatchForm.notes}
              onChange={(e) => setNewBatchForm({ ...newBatchForm, notes: e.target.value })}
              placeholder="Lot remarks or season notes..."
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E7DF]">
              <Button
                type="button"
                variant="secondary"
                disabled={batchSubmitting}
                onClick={() => setCreateBatchOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={batchSubmitting}>
                <Plus className="w-4 h-4" />
                Create &amp; Select Batch
              </Button>
            </div>
          </form>
        </Modal>

        {/* Global Batch Details Modal */}
        <Modal
          isOpen={!!batchDetailsModal}
          onClose={() => setBatchDetailsModal(null)}
          title={`Batch Details — ${batchDetailsModal?.batchNumber || ''}`}
          subtitle={batchDetailsModal?.farmerName || 'Loading batch summary...'}
          variant="luxury3d"
          headerIcon={<Layers className="w-5 h-5" />}
          size="lg"
        >
          {batchDetailsLoading ? (
            <LoadingState message="Loading complete batch details..." />
          ) : batchDetailsModal ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-[#F7F5EE] border border-[#DFDCD0]">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#6A7870]">
                    Batch Code
                  </p>
                  <p className="font-mono font-bold text-[#176B45] mt-0.5">
                    {batchDetailsModal.batchNumber}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#6A7870]">
                    Stage
                  </p>
                  <div className="mt-0.5">
                    <Badge variant="green">{batchDetailsModal.processingStatus}</Badge>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#6A7870]">
                    Initial / Current Stock
                  </p>
                  <p className="font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {formatNumber(batchDetailsModal.initialQuantity)} /{' '}
                    {formatNumber(batchDetailsModal.currentQuantity)}{' '}
                    {batchDetailsModal.quantityUnit || 'Kg'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#6A7870]">
                    Warehouse Location
                  </p>
                  <p className="font-semibold text-[#0B2B20] mt-0.5">
                    {batchDetailsModal.warehouseLocation || 'Warehouse-A'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-white border border-[#E4E7DF]">
                  <p className="text-[10px] font-semibold uppercase text-[#6A7870]">Purchases</p>
                  <p className="text-base font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {batchDetailsModal.linkedPurchases?.length ??
                      batchDetailsModal.purchases?.length ??
                      batchDetailsModal.purchaseCount ??
                      0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E4E7DF]">
                  <p className="text-[10px] font-semibold uppercase text-[#6A7870]">
                    Processing Logs
                  </p>
                  <p className="text-base font-bold text-[#0B2B20] mt-0.5 tabular-nums">
                    {batchDetailsModal.workLogs?.length ?? batchDetailsModal.workLogsCount ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E4E7DF]">
                  <p className="text-[10px] font-semibold uppercase text-[#6A7870]">Sales Invoices</p>
                  <p className="text-base font-bold text-[#176B45] mt-0.5 tabular-nums">
                    {batchDetailsModal.sales?.length ?? batchDetailsModal.salesCount ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E4E7DF]">
                  <p className="text-[10px] font-semibold uppercase text-[#6A7870]">
                    Created / Date
                  </p>
                  <p className="text-sm font-semibold text-[#0B2B20] mt-0.5">
                    {formatDate(batchDetailsModal.purchaseDate)}
                  </p>
                </div>
              </div>

              {Array.isArray(batchDetailsModal.linkedPurchases) &&
                batchDetailsModal.linkedPurchases.length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5C6B62] mb-2">
                      Purchases in This Batch
                    </p>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {batchDetailsModal.linkedPurchases.map((p: any) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#E4E7DF] text-xs"
                        >
                          <span className="font-mono font-bold text-[#176B45]">
                            {p.purchaseNumber} • {p.farmerName}
                          </span>
                          <span className="font-bold text-[#0B2B20] tabular-nums">
                            {formatNumber(p.tobaccoQuantity)} {p.quantityUnit} •{' '}
                            {formatCurrency(p.purchaseAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {Array.isArray(batchDetailsModal.batchEvents) &&
                batchDetailsModal.batchEvents.length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5C6B62] mb-2">
                      Recent Activity Timeline
                    </p>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {batchDetailsModal.batchEvents.slice(0, 6).map((ev: any) => (
                        <div
                          key={ev.id}
                          className="px-3 py-2 rounded-xl bg-white border border-[#E4E7DF] text-xs"
                        >
                          <p className="font-medium text-[#0B2B20]">{ev.description}</p>
                          <p className="text-[10px] text-[#6A7870] mt-0.5">
                            {formatDate(ev.createdAt)} • {ev.recordedBy || 'System'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-[#E4E7DF]">
                <div className="flex flex-wrap gap-2">
                  {hasPermission('purchases') && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        selectBatch(batchDetailsModal.id);
                        setBatchDetailsModal(null);
                        router.push('/purchases');
                      }}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Go to Purchases
                    </Button>
                  )}
                  {hasPermission('inventory') && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        selectBatch(batchDetailsModal.id);
                        setBatchDetailsModal(null);
                        router.push('/inventory');
                      }}
                    >
                      <Warehouse className="w-3.5 h-3.5" />
                      Go to Inventory
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {hasPermission('inventory') && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => openDeleteBatchConfirm(batchDetailsModal)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Batch
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setBatchDetailsModal(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </Modal>

        {/* Confirm Delete Batch Modal */}
        <Modal
          isOpen={!!deleteBatchTarget}
          onClose={() => !deleteBatchSubmitting && setDeleteBatchTarget(null)}
          title={
            deleteBatchTarget?.blocked
              ? 'Batch Has Linked Records'
              : 'Delete Batch'
          }
          subtitle={
            deleteBatchTarget?.batch
              ? `${deleteBatchTarget.batch.batchNumber} • ${deleteBatchTarget.batch.farmerName || 'Batch'}`
              : ''
          }
          variant="luxury3d"
          headerIcon={<Trash2 className="w-5 h-5" />}
          size="sm"
        >
          {deleteBatchTarget?.batch && (
            <div className="space-y-4 text-sm">
              {deleteBatchTarget.errorMsg && (
                <AlertBanner
                  type="error"
                  message={deleteBatchTarget.errorMsg}
                  onDismiss={() =>
                    setDeleteBatchTarget((prev) =>
                      prev ? { ...prev, errorMsg: '' } : null
                    )
                  }
                />
              )}

              <div className="p-3.5 rounded-xl bg-[#F7F5EE] border border-[#DFDCD0] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6A7870]">Batch Number</span>
                  <strong className="font-mono text-[#176B45]">
                    {deleteBatchTarget.batch.batchNumber}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6A7870]">Label / Farmer</span>
                  <strong className="text-[#0B2B20]">
                    {deleteBatchTarget.batch.farmerName}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6A7870]">Current Stock</span>
                  <strong className="text-[#0B2B20] tabular-nums">
                    {formatNumber(deleteBatchTarget.batch.currentQuantity)}{' '}
                    {deleteBatchTarget.batch.quantityUnit || 'Kg'}
                  </strong>
                </div>
              </div>

              {deleteBatchTarget.blocked ? (
                <p className="text-xs text-[#5C6B62] leading-relaxed">
                  You can safely <strong>Archive</strong> this batch to hide it from active lists while keeping all history, or <strong>Delete Permanently</strong> to remove the batch and unlink its records.
                </p>
              ) : (
                <p className="text-xs text-[#5C6B62] leading-relaxed">
                  Are you sure you want to delete{' '}
                  <strong className="text-[#0B2B20]">
                    {deleteBatchTarget.batch.batchNumber}
                  </strong>
                  ? If this batch is currently selected, the dashboard will switch back to{' '}
                  <strong>All Batches</strong>.
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E4E7DF]">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={deleteBatchSubmitting}
                  onClick={() => setDeleteBatchTarget(null)}
                >
                  Cancel
                </Button>
                {deleteBatchTarget.blocked ? (
                  <>
                    <Button
                      type="button"
                      variant="gold"
                      size="sm"
                      loading={deleteBatchSubmitting}
                      onClick={handleArchiveBatchInstead}
                    >
                      <Archive className="w-3.5 h-3.5" />
                      Archive Instead
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      loading={deleteBatchSubmitting}
                      onClick={() => handleConfirmDeleteBatch(true)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Permanently
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={deleteBatchSubmitting}
                    onClick={() => handleConfirmDeleteBatch(false)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Batch
                  </Button>
                )}
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}

