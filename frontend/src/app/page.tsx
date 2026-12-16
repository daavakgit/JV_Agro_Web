'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { SplashScreen } from '@/components/brand/SplashScreen';

export default function RootSplashPage() {
  const router = useRouter();
  const { user, loading: authLoading, isWorker } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

  const handleSplashFinish = useCallback(() => {
    setSplashDone(true);
  }, []);

  useEffect(() => {
    if (!splashDone || authLoading) return;
    const targetRoute = user
      ? isWorker
        ? user.mustChangePassword
          ? '/worker/change-password'
          : '/worker'
        : '/dashboard'
      : '/login';
    router.replace(targetRoute);
  }, [splashDone, authLoading, user, isWorker, router]);

  return (
    <main className="min-h-screen w-full bg-[#041D14] overflow-hidden">
      <SplashScreen onFinish={handleSplashFinish} />
    </main>
  );
}
