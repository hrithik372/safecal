import type { ViewStyle } from 'react-native';

/**
 * Safecal Design System v1.1 Tokens
 * Supports Calm Light, Calm Dark, and High-Contrast Incident Mode.
 * Source of truth: safecal_design_system.md
 */

export type ThemeMode = 'light' | 'dark' | 'incident';

export const RADIUS = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const SPACE = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  12: 48,
} as const;

export const TOUCH_TARGET = {
  min: 48,
  crisisPrimary: 56,
  tabBar: 64,
  crisisBar: 72,
  header: 56,
} as const;

export const LAYOUT = {
  compactBreakpoint: 360,
  tabletBreakpoint: 600,
  maxContentWidth: 600,
  screenPaddingPhone: SPACE[4],
  screenPaddingCompact: SPACE[3],
  screenPaddingTablet: SPACE[6],
} as const;

export const ICON_SIZE = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  hero: 40,
} as const;

export const ICON_STROKE = {
  calm: 1.75,
  medium: 2,
  crisis: 2.25,
  bold: 2.5,
} as const;

export const OPACITY = {
  disabled: 0.4,
  pressed: 0.88,
  overlay: 0.55,
  muted: 0.72,
} as const;

export const ANIMATION = {
  fast: 120,
  normal: 220,
  slow: 320,
  skeletonPulse: 1400,
} as const;

export const MAX_FONT_SCALE = 2;

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums'] as Array<'tabular-nums'>,
};

export const TYPOGRAPHY = {
  crisisTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  timer: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700' as const,
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums'] as Array<'tabular-nums'>,
  },
  display: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  screenTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600' as const,
    letterSpacing: -0.2,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600' as const,
    letterSpacing: -0.1,
  },
  bodyCrisis: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '400' as const,
    letterSpacing: 0,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
    letterSpacing: 0,
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
    letterSpacing: 0,
  },
  button: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as const,
    letterSpacing: 0.1,
  },
  buttonCrisis: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700' as const,
    letterSpacing: 0.2,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
    letterSpacing: 0.1,
  },
  badge: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
    letterSpacing: 0.3,
  },
} as const;

export interface ShadowTokens {
  card: ViewStyle;
  elevated: ViewStyle;
  fab: ViewStyle;
}

const NO_SHADOW: ViewStyle = {
  shadowColor: 'transparent',
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
};

/**
 * Border-first elevation: light mode uses subtle shadows; dark & OLED incident
 * modes rely on surface luminance steps + crisp borders instead of drop shadows.
 */
export const SHADOWS: Readonly<Record<ThemeMode, ShadowTokens>> = {
  light: {
    card: {
      shadowColor: '#111827',
      shadowOpacity: 0.05,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 1,
    },
    elevated: {
      shadowColor: '#111827',
      shadowOpacity: 0.09,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 3,
    },
    fab: {
      shadowColor: '#111827',
      shadowOpacity: 0.22,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 5,
    },
  },
  dark: {
    card: NO_SHADOW,
    elevated: NO_SHADOW,
    fab: {
      shadowColor: '#000000',
      shadowOpacity: 0.4,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 5,
    },
  },
  incident: {
    card: NO_SHADOW,
    elevated: NO_SHADOW,
    fab: NO_SHADOW,
  },
} as const;

export const COMPONENT_TOKENS = {
  button: {
    heightSm: 40,
    heightMd: TOUCH_TARGET.min,
    heightLg: TOUCH_TARGET.crisisPrimary,
    radius: RADIUS.md,
    paddingX: SPACE[4],
  },
  input: {
    height: TOUCH_TARGET.min,
    multilineMinHeight: 96,
    radius: RADIUS.md,
    paddingX: SPACE[3],
  },
  card: {
    radius: RADIUS.lg,
    crisisRadius: RADIUS.xl,
    padding: SPACE[4],
    crisisPadding: SPACE[5],
  },
  chip: {
    minHeight: 36,
    radius: RADIUS.full,
    paddingX: SPACE[3],
  },
  snackbar: {
    background: '#111827',
    text: '#FFFFFF',
    action: '#2DD4BF',
    radius: RADIUS.md,
  },
} as const;

export interface ColorPalette {
  canvas: string;
  card: string;
  elevated: string;
  input: string;
  border: string;
  borderStrong: string;
  focusRing: string;
  overlay: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  emergency: string;
  onEmergency: string;
  emergencyCall: string;
  emergencySoft: string;
  recovery: string;
  recoverySoft: string;
  warning: string;
  onWarning: string;
  warningSoft: string;
  success: string;
  onSuccess: string;
  successSoft: string;
  offlineBg: string;
  offlineText: string;
}

export const COLORS: Readonly<Record<ThemeMode, ColorPalette>> = {
  light: {
    canvas: '#F7F8FA',
    card: '#FFFFFF',
    elevated: '#EEF1F5',
    input: '#FFFFFF',
    border: '#DCE2E8',
    borderStrong: '#94A3B8',
    focusRing: '#0D9488',
    overlay: 'rgba(17, 24, 39, 0.5)',
    textPrimary: '#111827',
    textSecondary: '#4B5563',
    textMuted: '#64748B',
    primary: '#0F766E',
    onPrimary: '#FFFFFF',
    primarySoft: '#F0FDFA',
    emergency: '#B91C1C',
    onEmergency: '#FFFFFF',
    emergencyCall: '#991B1B',
    emergencySoft: '#FEF2F2',
    recovery: '#1D4ED8',
    recoverySoft: '#EFF6FF',
    warning: '#B45309',
    onWarning: '#FFFFFF',
    warningSoft: '#FFFBEB',
    success: '#15803D',
    onSuccess: '#FFFFFF',
    successSoft: '#F0FDF4',
    offlineBg: '#E2E8F0',
    offlineText: '#334155',
  },
  dark: {
    canvas: '#0F172A',
    card: '#1E293B',
    elevated: '#273449',
    input: '#0F172A',
    border: '#334155',
    borderStrong: '#475569',
    focusRing: '#5EEAD4',
    overlay: 'rgba(0, 0, 0, 0.65)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    primary: '#2DD4BF',
    onPrimary: '#0B0F14',
    primarySoft: '#134E4A',
    emergency: '#F87171',
    onEmergency: '#0B0F14',
    emergencyCall: '#EF4444',
    emergencySoft: '#3B1219',
    recovery: '#60A5FA',
    recoverySoft: '#172554',
    warning: '#FBBF24',
    onWarning: '#0B0F14',
    warningSoft: '#3B2806',
    success: '#22C55E',
    onSuccess: '#0B0F14',
    successSoft: '#0E331D',
    offlineBg: '#334155',
    offlineText: '#E2E8F0',
  },
  incident: {
    canvas: '#0B0F14',
    card: '#161D26',
    elevated: '#1F2937',
    input: '#0B0F14',
    border: '#364152',
    borderStrong: '#64748B',
    focusRing: '#2DD4BF',
    overlay: 'rgba(0, 0, 0, 0.78)',
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    primary: '#2DD4BF',
    onPrimary: '#0B0F14',
    primarySoft: '#0F2D2A',
    emergency: '#EF4444',
    onEmergency: '#FFFFFF',
    emergencyCall: '#EF4444',
    emergencySoft: '#3A1114',
    recovery: '#60A5FA',
    recoverySoft: '#152544',
    warning: '#FBBF24',
    onWarning: '#0B0F14',
    warningSoft: '#3A2805',
    success: '#22C55E',
    onSuccess: '#0B0F14',
    successSoft: '#0D2E1A',
    offlineBg: '#1F2937',
    offlineText: '#E2E8F0',
  },
} as const;
