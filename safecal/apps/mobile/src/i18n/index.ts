import { en, type TranslationSchema } from './en';
import { ta } from './ta';

export type SupportedUiLocale = 'en' | 'ta';

export const UI_TRANSLATIONS: Readonly<Record<SupportedUiLocale, TranslationSchema>> = {
  en,
  ta,
};

export const SUPPORTED_UI_LOCALES: readonly { id: SupportedUiLocale; label: string; isRtl: boolean }[] = [
  { id: 'en', label: 'English', isRtl: false },
  { id: 'ta', label: 'தமிழ் (Tamil)', isRtl: false },
];

export const RTL_LANGUAGE_CODES = new Set(['ar', 'he', 'fa', 'ur']);

export function resolveUiLocale(code: string | null | undefined): SupportedUiLocale {
  if (!code) return 'en';
  const base = code.trim().toLowerCase().split(/[-_]/)[0];
  return base === 'ta' ? 'ta' : 'en';
}

export function isRtlLocale(code: string | null | undefined): boolean {
  if (!code) return false;
  const base = code.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  return RTL_LANGUAGE_CODES.has(base);
}

export function getLocaleDirection(code: string | null | undefined): 'ltr' | 'rtl' {
  return isRtlLocale(code) ? 'rtl' : 'ltr';
}

type NestedKeys<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : NestedKeys<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type TranslationKey = NestedKeys<TranslationSchema>;

function getNestedValue(obj: unknown, path: string): string | undefined {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (typeof cur !== 'object' || cur === null || !(part in cur)) {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' ? cur : undefined;
}

/**
 * Pure translation lookup with `{{param}}` interpolation and English fallback.
 */
export function translate(
  locale: SupportedUiLocale,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const dict = UI_TRANSLATIONS[locale] ?? UI_TRANSLATIONS.en;
  const raw = getNestedValue(dict, key) ?? getNestedValue(UI_TRANSLATIONS.en, key) ?? key;
  if (!params) return raw;
  return raw.replace(/\{\{(\w+)\}\}/g, (_, token: string) =>
    params[token] !== undefined ? String(params[token]) : `{{${token}}}`,
  );
}

/**
 * Flattens all leaf keys from a nested translation object for parity testing.
 */
export function flattenTranslationKeys(
  obj: Record<string, unknown>,
  prefix = '',
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      out[key] = v;
    } else if (typeof v === 'object' && v !== null) {
      Object.assign(out, flattenTranslationKeys(v as Record<string, unknown>, key));
    }
  }
  return out;
}

/**
 * WCAG 2.1 relative luminance & contrast ratio helpers for automated palette auditing.
 */
function channelLuminance(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = hexLuminance(foregroundHex);
  const l2 = hexLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
