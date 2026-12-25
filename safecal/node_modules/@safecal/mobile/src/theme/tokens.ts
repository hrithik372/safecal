/**
 * Safecal Design System v1.0 Tokens (Calm Light, Calm Dark, Incident Mode)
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
} as const;

export const TYPOGRAPHY = {
  crisisTitle: { fontSize: 30, lineHeight: 36, fontWeight: '700' as const, letterSpacing: -0.4 },
  timer: { fontSize: 28, lineHeight: 32, fontWeight: '700' as const, letterSpacing: 0.2 },
  display: { fontSize: 26, lineHeight: 32, fontWeight: '700' as const, letterSpacing: -0.3 },
  screenTitle: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const, letterSpacing: -0.2 },
  sectionTitle: { fontSize: 17, lineHeight: 24, fontWeight: '600' as const, letterSpacing: -0.1 },
  bodyCrisis: { fontSize: 18, lineHeight: 26, fontWeight: '400' as const, letterSpacing: 0 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const, letterSpacing: 0 },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const, letterSpacing: 0 },
  button: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const, letterSpacing: 0.1 },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const, letterSpacing: 0.1 },
  badge: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const, letterSpacing: 0.3 },
} as const;

export interface ColorPalette {
  canvas: string;
  card: string;
  elevated: string;
  input: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  emergency: string;
  emergencyCall: string;
  emergencySoft: string;
  recovery: string;
  recoverySoft: string;
  warning: string;
  warningSoft: string;
  success: string;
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
    textPrimary: '#111827',
    textSecondary: '#4B5563',
    textMuted: '#64748B',
    primary: '#0F766E',
    onPrimary: '#FFFFFF',
    primarySoft: '#F0FDFA',
    emergency: '#B91C1C',
    emergencyCall: '#991B1B',
    emergencySoft: '#FEF2F2',
    recovery: '#1D4ED8',
    recoverySoft: '#EFF6FF',
    warning: '#B45309',
    warningSoft: '#FFFBEB',
    success: '#15803D',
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
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    primary: '#2DD4BF',
    onPrimary: '#0B0F14',
    primarySoft: '#134E4A',
    emergency: '#F87171',
    emergencyCall: '#EF4444',
    emergencySoft: '#3B1219',
    recovery: '#60A5FA',
    recoverySoft: '#172554',
    warning: '#FBBF24',
    warningSoft: '#3B2806',
    success: '#22C55E',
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
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    primary: '#2DD4BF',
    onPrimary: '#0B0F14',
    primarySoft: '#0F2D2A',
    emergency: '#EF4444',
    emergencyCall: '#EF4444',
    emergencySoft: '#3A1114',
    recovery: '#60A5FA',
    recoverySoft: '#152544',
    warning: '#FBBF24',
    warningSoft: '#3A2805',
    success: '#22C55E',
    successSoft: '#0D2E1A',
    offlineBg: '#1F2937',
    offlineText: '#E2E8F0',
  },
} as const;
