import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, useColorScheme, useWindowDimensions } from 'react-native';
import {
  COLORS,
  LAYOUT,
  SHADOWS,
  type ColorPalette,
  type ShadowTokens,
  type ThemeMode,
} from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ResponsiveLayout {
  width: number;
  height: number;
  isCompact: boolean;
  isTablet: boolean;
  horizontalPadding: number;
  contentMaxWidth: number;
}

interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  resolvedMode: 'light' | 'dark';
  palette: ColorPalette;
  shadows: ShadowTokens;
  incidentPalette: ColorPalette;
  incidentShadows: ShadowTokens;
  incidentLightOverride: boolean;
  setIncidentLightOverride: (value: boolean) => void;
  reduceMotion: boolean;
  getPalette: (crisis?: boolean) => ColorPalette;
  getShadows: (crisis?: boolean) => ShadowTokens;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [incidentLightOverride, setIncidentLightOverride] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(Boolean(enabled)),
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const resolvedMode: 'light' | 'dark' =
      preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
    const mode: ThemeMode = resolvedMode;
    const incidentMode: ThemeMode = incidentLightOverride ? 'light' : 'incident';
    const palette = COLORS[mode];
    const shadows = SHADOWS[mode];
    const incidentPalette = COLORS[incidentMode];
    const incidentShadows = SHADOWS[incidentMode];

    return {
      preference,
      setPreference,
      resolvedMode,
      palette,
      shadows,
      incidentPalette,
      incidentShadows,
      incidentLightOverride,
      setIncidentLightOverride,
      reduceMotion,
      getPalette: (crisis = false) => (crisis ? incidentPalette : palette),
      getShadows: (crisis = false) => (crisis ? incidentShadows : shadows),
    };
  }, [preference, systemScheme, incidentLightOverride, reduceMotion]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  return useMemo(() => {
    const isCompact = width < LAYOUT.compactBreakpoint;
    const isTablet = width >= LAYOUT.tabletBreakpoint;
    const horizontalPadding = isTablet
      ? LAYOUT.screenPaddingTablet
      : isCompact
        ? LAYOUT.screenPaddingCompact
        : LAYOUT.screenPaddingPhone;
    return {
      width,
      height,
      isCompact,
      isTablet,
      horizontalPadding,
      contentMaxWidth: LAYOUT.maxContentWidth,
    };
  }, [width, height]);
}
