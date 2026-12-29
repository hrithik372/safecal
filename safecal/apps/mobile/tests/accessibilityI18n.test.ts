import { describe, expect, it } from 'vitest';
import {
  SUPPORTED_UI_LOCALES,
  contrastRatio,
  flattenTranslationKeys,
  getLocaleDirection,
  isRtlLocale,
  resolveUiLocale,
  translate,
} from '../src/i18n';
import { en } from '../src/i18n/en';
import { ta } from '../src/i18n/ta';
import { COLORS, COMPONENT_TOKENS, TOUCH_TARGET } from '../src/theme/tokens';

describe('Localization resources (English & Tamil)', () => {
  it('maintains 100% key and interpolation-placeholder parity between English and Tamil', () => {
    const enFlat = flattenTranslationKeys(en);
    const taFlat = flattenTranslationKeys(ta);

    const enKeys = Object.keys(enFlat).sort();
    const taKeys = Object.keys(taFlat).sort();
    expect(taKeys).toEqual(enKeys);

    const placeholderRe = /\{\{(\w+)\}\}/g;
    for (const key of enKeys) {
      const enText = enFlat[key]!;
      const taText = taFlat[key]!;
      expect(enText.trim().length).toBeGreaterThan(0);
      expect(taText.trim().length).toBeGreaterThan(0);

      const enTokens = [...enText.matchAll(placeholderRe)].map((m) => m[1]).sort();
      const taTokens = [...taText.matchAll(placeholderRe)].map((m) => m[1]).sort();
      expect(taTokens, `Mismatch in placeholders for ${key}`).toEqual(enTokens);
    }
  });

  it('resolves locales, interpolates parameters, and detects RTL languages accurately', () => {
    expect(SUPPORTED_UI_LOCALES.map((l) => l.id)).toEqual(['en', 'ta']);
    expect(resolveUiLocale('ta-IN')).toBe('ta');
    expect(resolveUiLocale('TA')).toBe('ta');
    expect(resolveUiLocale('en-US')).toBe('en');
    expect(resolveUiLocale('fr')).toBe('en'); // safe English fallback

    expect(translate('en', 'dashboard.alertsTitle', { count: 3 })).toBe(
      'Alerts & Attention (3)',
    );
    expect(translate('ta', 'dashboard.alertsTitle', { count: 3 })).toBe(
      'எச்சரிக்கைகள் & கவனம் (3)',
    );
    expect(translate('ta', 'safety.fireWarning')).toContain('உடனடியாக வெளியேறுங்கள்');

    expect(isRtlLocale('ar')).toBe(true);
    expect(isRtlLocale('ta')).toBe(false);
    expect(getLocaleDirection('ar')).toBe('rtl');
    expect(getLocaleDirection('ta')).toBe('ltr');
  });
});

describe('WCAG 2.1 AA contrast & touch-target accessibility tokens', () => {
  it('meets minimum 4.5:1 contrast ratio across light, dark, and high-contrast incident modes', () => {
    for (const mode of ['light', 'dark', 'incident'] as const) {
      const p = COLORS[mode];
      expect(
        contrastRatio(p.textPrimary, p.canvas),
        `${mode} textPrimary/canvas`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(p.textPrimary, p.card),
        `${mode} textPrimary/card`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(p.textSecondary, p.card),
        `${mode} textSecondary/card`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(p.textMuted, p.elevated),
        `${mode} textMuted/elevated`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(p.onPrimary, p.primary),
        `${mode} onPrimary/primary`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio('#FFFFFF', p.emergencyCall),
        `${mode} white/emergencyCall`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(p.offlineText, p.offlineBg),
        `${mode} offlineText/offlineBg`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('enforces comfortable touch targets across primary and crisis controls', () => {
    expect(TOUCH_TARGET.min).toBeGreaterThanOrEqual(48);
    expect(TOUCH_TARGET.crisisPrimary).toBeGreaterThanOrEqual(56);
    expect(COMPONENT_TOKENS.button.heightSm).toBeGreaterThanOrEqual(44);
    expect(COMPONENT_TOKENS.button.heightMd).toBeGreaterThanOrEqual(48);
    expect(COMPONENT_TOKENS.button.heightLg).toBeGreaterThanOrEqual(56);
  });
});
