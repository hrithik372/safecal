import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { COLORS, type ColorPalette, type ThemeMode } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  resolvedMode: 'light' | 'dark';
  palette: ColorPalette;
  incidentPalette: ColorPalette;
  incidentLightOverride: boolean;
  setIncidentLightOverride: (value: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [incidentLightOverride, setIncidentLightOverride] = useState(false);

  const value = useMemo<ThemeContextValue>(() => {
    const resolvedMode: 'light' | 'dark' =
      preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
    const mode: ThemeMode = resolvedMode;
    return {
      preference,
      setPreference,
      resolvedMode,
      palette: COLORS[mode],
      incidentPalette: incidentLightOverride ? COLORS.light : COLORS.incident,
      incidentLightOverride,
      setIncidentLightOverride,
    };
  }, [preference, systemScheme, incidentLightOverride]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
