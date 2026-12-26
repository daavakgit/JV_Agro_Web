'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  type Language,
  type TranslationKey,
  translate,
  translateMethod,
  translateRole,
  translateStage,
  translateStatus,
  translateWageType,
  translateWorkerCategory,
} from '@/i18n';

// Tab-isolated storage key (sessionStorage ONLY — never shared global localStorage).
// Backend User.preferredLanguage stores each user's persistent preference across logins.
const TAB_LANG_KEY = 'jv_tab_lang';

interface LanguageContextValue {
  lang: Language;
  setLanguage: (nextLang: Language) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  tStatus: (status?: string) => string;
  tStage: (stage?: string) => string;
  tMethod: (method?: string) => string;
  tRole: (role?: string) => string;
  tWageType: (wageType?: string) => string;
  tCategory: (workerType?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function readTabLanguage(): Language | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(TAB_LANG_KEY);
    if (raw === 'ta' || raw === 'en') return raw;
  } catch {
    // ignore storage access issues
  }
  return null;
}

function writeTabLanguage(lang: Language): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(TAB_LANG_KEY, lang);
  } catch {
    // ignore storage access issues
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [lang, setLangState] = useState<Language>('en');
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);

  // Hydrate initial per-tab language from sessionStorage on mount (refresh persistence)
  useEffect(() => {
    const tabLang = readTabLanguage();
    if (tabLang) {
      setLangState(tabLang);
    }
  }, []);

  // When a user logs into this tab, restore THAT user's saved DB preference (default 'en')
  useEffect(() => {
    if (!user) {
      setSyncedUserId(null);
      return;
    }
    if (syncedUserId === user.id) return;
    setSyncedUserId(user.id);

    const savedUserLang: Language = user.preferredLanguage === 'ta' ? 'ta' : 'en';
    const currentTabLang = readTabLanguage();
    // Respect user's DB preference when switching/logging in fresh; keep tab override if same session refreshed
    const nextLang = currentTabLang || savedUserLang;
    setLangState(nextLang);
    writeTabLanguage(nextLang);
  }, [user, syncedUserId]);

  // Keep <html lang="..."> updated for proper Tamil typography, line-height & screen readers
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLanguage = useCallback(
    (nextLang: Language) => {
      setLangState(nextLang);
      writeTabLanguage(nextLang);
      if (user) {
        api.patch('/auth/language', { language: nextLang }).catch(() => {
          // Per-tab language still applies immediately even if backend sync fails transiently
        });
      }
    },
    [user]
  );

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(lang, key, params),
    [lang]
  );
  const tStatus = useCallback((status?: string) => translateStatus(lang, status), [lang]);
  const tStage = useCallback((stage?: string) => translateStage(lang, stage), [lang]);
  const tMethod = useCallback((method?: string) => translateMethod(lang, method), [lang]);
  const tRole = useCallback((role?: string) => translateRole(lang, role), [lang]);
  const tWageType = useCallback((wt?: string) => translateWageType(lang, wt), [lang]);
  const tCategory = useCallback((wt?: string) => translateWorkerCategory(lang, wt), [lang]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLanguage,
        t,
        tStatus,
        tStage,
        tMethod,
        tRole,
        tWageType,
        tCategory,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}

