import React, { createContext, useContext, useMemo } from 'react';
import { getLocales } from 'expo-localization';
import { useSafecal } from '@/store/SafecalStore';
import {
  getLocaleDirection,
  isRtlLocale,
  resolveUiLocale,
  translate,
  type SupportedUiLocale,
  type TranslationKey,
} from './index';

interface I18nContextValue {
  locale: SupportedUiLocale;
  rawLanguageCode: string;
  isRTL: boolean;
  direction: 'ltr' | 'rtl';
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getDeviceLanguageCode(): string {
  try {
    return getLocales()[0]?.languageCode ?? 'en';
  } catch {
    return 'en';
  }
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const { preferredLanguage } = useSafecal();

  const value = useMemo<I18nContextValue>(() => {
    const rawCode = preferredLanguage || getDeviceLanguageCode();
    const locale = resolveUiLocale(rawCode);
    const isRTL = isRtlLocale(rawCode);
    const direction = getLocaleDirection(rawCode);

    return {
      locale,
      rawLanguageCode: rawCode,
      isRTL,
      direction,
      t: (key, params) => translate(locale, key, params),
    };
  }, [preferredLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      locale: 'en',
      rawLanguageCode: 'en',
      isRTL: false,
      direction: 'ltr',
      t: (key, params) => translate('en', key, params),
    };
  }
  return ctx;
}
