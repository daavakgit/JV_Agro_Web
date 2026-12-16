'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { SplashScreen } from '@/components/brand/SplashScreen';
import { CinematicTractor } from '@/components/cinematic/CinematicTractor';
import { MagneticWrapper } from '@/components/cinematic/MagneticButton';
import { FloatingBotanicals } from '@/components/cinematic/FloatingBotanicals';
import { DemoShowcaseModal } from '@/components/cinematic/DemoShowcaseModal';
import {
  Leaf,
  Settings,
  Users,
  Package,
  TrendingUp,
  IndianRupee,
  ArrowRight,
  PlayCircle,
  Menu,
  X,
  ShieldCheck,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';

const NAV_LINKS = [
  { label: 'Home', href: '#home', active: true },
  { label: 'About', href: '#about' },
  { label: 'Features', href: '#features' },
  { label: 'Our Process', href: '#process' },
  { label: 'Contact', href: '#contact' },
];

const WORKFLOW_STEPS = [
  { title: 'Farmer\nProcurement', icon: Leaf },
  { title: 'Processing', icon: Settings },
  { title: 'Workforce', icon: Users },
  { title: 'Inventory', icon: Package },
  { title: 'Sales', icon: TrendingUp },
  { title: 'Financial\nManagement', icon: IndianRupee },
];

const PLATFORM_FEATURES = [
  {
    title: 'Farmer Leaf Procurement',
    desc: 'Record farmer purchases separately from truck rent, labour cost, and overhead expenses with partial & full balance settlement.',
    icon: Leaf,
  },
  {
    title: '6-Stage Worker Processing',
    desc: 'Calculate worker salaries accurately across Urikkaradhu, Perikkaradhu, Pudi Katra, Karupatti, Ambram, and Muttai Kattudhal.',
    icon: Settings,
  },
  {
    title: 'Workforce & Self-Service Portal',
    desc: 'Manage male piece-rate and female daily-wage attendance, advances, weekly salary settlements, and individual worker dashboards.',
    icon: Users,
  },
  {
    title: 'Muttai Wholesale Sales & Ledger',
    desc: 'Weigh each muttai individually at agreed per-KG prices, print invoices instantly, and track real-time P&L financials.',
    icon: TrendingUp,
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { user, loading: authLoading, isWorker } = useAuth();
  const [splashState, setSplashState] = useState<'checking' | 'playing' | 'dismissed'>('checking');
  const [splashFinished, setSplashFinished] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    try {
      const seen = sessionStorage.getItem('jv_agro_splash_seen') === '1';
      setSplashState(seen ? 'dismissed' : 'playing');
    } catch {
      setSplashState('playing');
    }
  }, []);

  const handleSplashFinish = useCallback(() => {
    try {
      sessionStorage.setItem('jv_agro_splash_seen', '1');
    } catch {
      // ignore storage errors
    }
    setSplashFinished(true);
  }, []);

  useEffect(() => {
    if (!splashFinished || authLoading) return;
    const targetRoute = user
      ? isWorker
        ? user.mustChangePassword
          ? '/worker/change-password'
          : '/worker'
        : '/dashboard'
      : '/login';
    router.replace(targetRoute);
  }, [splashFinished, authLoading, user, isWorker, router]);

  const { scrollY } = useScroll();
  const heroBgY = useTransform(scrollY, [0, 800], [0, 95]);
  const heroBgScale = useTransform(scrollY, [0, 800], [1.03, 1.12]);
  const tractorParallaxY = useTransform(scrollY, [0, 800], [0, 42]);

  const dashboardHref = user
    ? isWorker
      ? user.mustChangePassword
        ? '/worker/change-password'
        : '/worker'
      : '/dashboard'
    : '/login';

  return (
    <div className="min-h-screen bg-[#052E24] text-[#F4F7F5] overflow-x-clip">
      {splashState === 'checking' && (
        <div className="fixed inset-0 z-[9999] bg-[#041D14]" aria-hidden="true" />
      )}
      {splashState === 'playing' && (
        <SplashScreen onFinish={handleSplashFinish} />
      )}
      {/* TOP TRANSPARENT DARK-GREEN NAVIGATION BAR */}
      <header className="fixed top-0 inset-x-0 z-50 bg-[#052E24]/60 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[74px] flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <BrandLogo variant="light" size="md" />
          </Link>

          {/* Center Navigation */}
          <nav className="hidden md:flex items-center gap-7 lg:gap-9">
            {NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className={`relative py-2 text-sm font-medium transition-colors ${
                  item.active ? 'text-[#F4F7F5]' : 'text-[#F4F7F5]/75 hover:text-white'
                }`}
              >
                {item.label}
                {item.active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute left-0 right-0 -bottom-0.5 h-[2.5px] rounded-full bg-[#8BEA38] shadow-[0_0_12px_rgba(139,234,56,0.9)]"
                  />
                )}
              </a>
            ))}
          </nav>

          {/* Right Access Dashboard Button */}
          <div className="flex items-center gap-3">
            <MagneticWrapper strength={0.18} className="hidden sm:inline-block">
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-[#F4F7F5] bg-[#12372A]/85 hover:bg-[#164A37] border border-[#00C878]/45 shadow-[0_0_22px_rgba(0,200,120,0.2)] hover:shadow-[0_0_30px_rgba(139,234,56,0.4)] transition-all duration-200"
              >
                <span>{user ? 'Go to Dashboard' : 'Access Dashboard'}</span>
                <ArrowRight className="w-4 h-4 text-[#8BEA38]" />
              </Link>
            </MagneticWrapper>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-white/20 bg-white/10 text-white"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:hidden bg-[#052E24]/95 backdrop-blur-xl border-b border-white/10 px-5 py-4 space-y-2"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-sm font-medium text-[#F4F7F5]/85 hover:text-[#8BEA38]"
              >
                {item.label}
              </a>
            ))}
            <Link
              href={dashboardHref}
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-[#052E24] bg-gradient-to-r from-[#8BEA38] to-[#00C878]"
            >
              <span>{user ? 'Go to Dashboard' : 'Access Dashboard'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        )}
      </header>

      {/* IMMERSIVE CINEMATIC HERO SECTION */}
      <section
        id="home"
        className="relative min-h-screen flex flex-col justify-between pt-[84px] pb-7 sm:pb-10 overflow-hidden"
      >
        {/* Background Layer: Clean Sunrise Tobacco Farm Landscape with Parallax */}
        <motion.div
          style={{ y: heroBgY, scale: heroBgScale }}
          className="absolute inset-0 z-0 pointer-events-none"
        >
          <img
            src="/images/hero-field-clean.jpg"
            alt="J&V Agro Industries sunlit agricultural farm field"
            className="w-full h-full object-cover object-center"
          />
          {/* Deep Forest-Green & Teal Cinematic Overlay */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#052E24]/94 via-[#12372A]/62 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#052E24] via-transparent to-[#052E24]/55" />
        </motion.div>

        {/* Mid-Ground Moving Highlight Layer: Live Driving Tractor + Wheel Rotation + Dust */}
        <motion.div
          style={{ y: tractorParallaxY }}
          className="absolute inset-x-0 bottom-[39%] sm:bottom-[41%] lg:bottom-[42%] z-[3] pointer-events-none"
        >
          <CinematicTractor />
        </motion.div>

        {/* Soft Field Horizon Depth Veil below tractor wheels so it sits naturally inside rows */}
        <div
          className="absolute inset-x-0 bottom-0 h-[38%] z-[4] pointer-events-none bg-gradient-to-t from-[#052E24] via-[#052E24]/70 to-transparent"
          aria-hidden="true"
        />

        {/* Foreground Layer: Swaying Tobacco Leaves & Morning Sunlight Motes */}
        <div className="absolute inset-0 z-[5] pointer-events-none">
          <FloatingBotanicals variant="hero" />
        </div>

        {/* Hero Main Content */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 flex-1 flex flex-col justify-center py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Copy & Magnetic CTAs */}
            <div className="lg:col-span-7 space-y-5 sm:space-y-6">
              {/* Smart Agriculture • Better Tomorrow Pill */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#12372A]/85 border border-[#8BEA38]/35 text-[#E5F7E9] backdrop-blur-md shadow-[0_4px_18px_rgba(0,0,0,0.28)]">
                  <Leaf className="w-3.5 h-3.5 text-[#8BEA38]" />
                  <span>Smart Agriculture &bull; Better Tomorrow</span>
                </span>
              </motion.div>

              {/* Main Staggered Hero Heading */}
              <motion.h1
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.08 }}
                className="text-4xl sm:text-5xl lg:text-[54px] xl:text-[58px] font-extrabold leading-[1.09] tracking-tight text-[#F4F7F5] drop-shadow-sm"
              >
                <span className="block">From Farm to Business.</span>
                <span className="block mt-1">
                  Every Process{' '}
                  <span className="bg-gradient-to-r from-[#00C878] via-[#8BEA38] to-[#00C878] bg-clip-text text-transparent jv-gradient-text drop-shadow-[0_0_26px_rgba(139,234,56,0.35)]">
                    in Control.
                  </span>
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.16 }}
                className="text-sm sm:text-base lg:text-[17px] text-[#DCEBE2] max-w-xl leading-relaxed"
              >
                Procurement, Processing, Workforce, Inventory and Financial Management — All in
                One Powerful Platform.
              </motion.p>

              {/* Magnetic Glow CTA Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.24 }}
                className="flex flex-wrap items-center gap-3.5 pt-2"
              >
                <MagneticWrapper strength={0.22}>
                  <Link
                    href={dashboardHref}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full text-sm font-bold text-[#052E24] bg-gradient-to-r from-[#8BEA38] via-[#5FE654] to-[#00C878] shadow-[0_10px_30px_rgba(0,200,120,0.42)] hover:shadow-[0_14px_40px_rgba(139,234,56,0.65)] hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
                  >
                    <span>Explore Platform</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </MagneticWrapper>

                <MagneticWrapper strength={0.18}>
                  <button
                    type="button"
                    onClick={() => setDemoOpen(true)}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold text-[#F4F7F5] bg-[#12372A]/65 hover:bg-[#12372A]/90 backdrop-blur-md border border-white/30 hover:border-[#8BEA38]/60 shadow-[0_6px_22px_rgba(0,0,0,0.28)] transition-all duration-200"
                  >
                    <PlayCircle className="w-4 h-4 text-[#8BEA38]" />
                    <span>Watch Demo</span>
                  </button>
                </MagneticWrapper>
              </motion.div>
            </div>

            {/* Right Handwritten Sky Tagline */}
            <div className="lg:col-span-5 flex lg:justify-center lg:items-start lg:-mt-28">
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.85, delay: 0.3 }}
              >
                <p className="font-script text-3xl sm:text-4xl lg:text-[44px] text-[#F4F7F5] lg:text-[#12372A] lg:drop-shadow-[0_2px_18px_rgba(255,244,210,0.9)] -rotate-3 select-none tracking-wide">
                  Growing Together...
                </p>
              </motion.div>
            </div>
          </div>
        </div>

        {/* BOTTOM GLASSMORPHISM WORKFLOW PANEL */}
        <motion.div
          id="process"
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.32 }}
          className="relative z-10 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8"
        >
          <div className="rounded-[28px] bg-[#052E24]/72 backdrop-blur-xl border border-[#00C878]/35 shadow-[0_22px_55px_rgba(0,0,0,0.52)] px-4 sm:px-8 py-5 sm:py-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-center lg:justify-between gap-4 sm:gap-5">
              {WORKFLOW_STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <React.Fragment key={step.title}>
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: 0.36 + index * 0.08 }}
                      whileHover={{ y: -4, scale: 1.04 }}
                      className="flex flex-col items-center text-center group cursor-default"
                    >
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-[#00C878]/35 via-[#12372A] to-[#087F8C]/40 border border-[#8BEA38]/50 flex items-center justify-center shadow-[0_0_24px_rgba(0,200,120,0.3)] group-hover:shadow-[0_0_32px_rgba(139,234,56,0.65)] transition-all duration-200">
                        <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-[#F4F7F5] group-hover:text-[#8BEA38] transition-colors" />
                      </div>
                      <span className="mt-2.5 text-xs font-medium text-[#F4F7F5] whitespace-pre-line leading-tight">
                        {step.title}
                      </span>
                    </motion.div>

                    {index < WORKFLOW_STEPS.length - 1 && (
                      <motion.div
                        animate={{ x: [0, 4, 0], opacity: [0.5, 1, 0.5] }}
                        transition={{
                          duration: 2.2,
                          delay: index * 0.25,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="hidden lg:flex items-center justify-center text-[#8BEA38]/80 shrink-0"
                        aria-hidden="true"
                      >
                        <ArrowRight className="w-4 h-4 stroke-[1.8]" />
                      </motion.div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </motion.div>
      </section>

      {/* ABOUT & FEATURES SECTION (Smooth transitions & 3D card interactions) */}
      <section id="about" className="bg-[#F4F7F5] text-[#12372A] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-5 space-y-4"
            >
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[#12372A]/10 text-[#12372A]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#00C878]" />
                Rooted in Tradition. Built on Trust.
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#052E24] leading-tight">
                Designed for Real Tobacco Procurement &amp; Wholesale Control
              </h2>
              <p className="text-sm sm:text-base text-[#4A6155] leading-relaxed">
                Every J&amp;V Agro operation connects into one transparent system — farmer leaf
                weighment &amp; due payouts, 6-stage worker salary logs, personal worker
                self-service portals, muttai-wise invoicing, and live Profit &amp; Loss control.
              </p>
              <div className="pt-2">
                <Link
                  href={dashboardHref}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold text-[#F4F7F5] bg-gradient-to-r from-[#12372A] to-[#087F8C] hover:from-[#052E24] hover:to-[#00C878] transition-all shadow-md"
                >
                  <span>Sign In to ERP</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </motion.div>

            <div id="features" className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PLATFORM_FEATURES.map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <motion.div
                    key={feat.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: idx * 0.08 }}
                    whileHover={{ y: -5, rotateX: 2, rotateY: -2 }}
                    className="p-5 rounded-2xl bg-white border border-[#DCE6E0] shadow-card hover:shadow-[0_18px_40px_rgba(5,46,36,0.12)] transition-shadow"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00C878]/15 to-[#087F8C]/15 text-[#12372A] flex items-center justify-center mb-3">
                      <Icon className="w-5 h-5 text-[#00A86B]" />
                    </div>
                    <h3 className="text-base font-bold text-[#052E24]">{feat.title}</h3>
                    <p className="text-xs sm:text-sm text-[#546B5F] mt-1.5 leading-relaxed">
                      {feat.desc}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT & FOOTER */}
      <footer id="contact" className="bg-[#052E24] text-[#F4F7F5] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div className="space-y-3">
            <BrandLogo variant="light" size="md" />
            <p className="text-xs text-[#8BEA38] font-semibold uppercase tracking-widest">
              Rooted in Tradition. Built on Trust.
            </p>
          </div>

          <div className="space-y-2 text-xs sm:text-sm text-[#F4F7F5]/80">
            <p className="font-bold text-white uppercase text-xs tracking-wider mb-2">
              Contact Office
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#00C878] shrink-0" />
              Tobacco Market Complex, Main Road, Tamil Nadu
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#00C878] shrink-0" />
              +91 98765 43210
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#00C878] shrink-0" />
              contact@jvagro.com
            </p>
          </div>

          <div className="md:text-right space-y-3">
            <p className="text-xs text-[#F4F7F5]/70">
              Admin, Staff &amp; Worker Self-Service Access
            </p>
            <Link
              href={dashboardHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-[#052E24] bg-gradient-to-r from-[#8BEA38] to-[#00C878]"
            >
              <span>{user ? 'Open Dashboard' : 'Member Sign In'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 text-center text-xs text-[#F4F7F5]/55">
          © {new Date().getFullYear()} J&amp;V Agro Industries. All rights reserved.
        </div>
      </footer>

      {/* Interactive Demo Walkthrough Modal */}
      <DemoShowcaseModal
        isOpen={demoOpen}
        onClose={() => setDemoOpen(false)}
        dashboardHref={dashboardHref}
      />
    </div>
  );
}
