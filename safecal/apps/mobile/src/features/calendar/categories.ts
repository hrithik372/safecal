import type { EventCategory } from '@safecal/core';
import type { ColorPalette } from '@/theme/tokens';
import type { IconName } from '@/components/AppIcon';

export interface EventCategoryMeta {
  id: EventCategory;
  label: string;
  shortLabel: string;
  icon: IconName;
  getAccent: (p: ColorPalette) => { color: string; bg: string };
}

/**
 * Single source of truth for all 8 emergency calendar categories.
 * Every category pairs color + distinct icon shape + label (colorblind-safe).
 */
export const EVENT_CATEGORIES: readonly EventCategoryMeta[] = [
  {
    id: 'severe_weather',
    label: 'Severe Weather',
    shortLabel: 'Weather',
    icon: 'cloudLightning',
    getAccent: (p) => ({ color: p.warning, bg: p.warningSoft }),
  },
  {
    id: 'flood_rain',
    label: 'Flood & Heavy Rain',
    shortLabel: 'Flood',
    icon: 'cloudRain',
    getAccent: (p) => ({ color: p.recovery, bg: p.recoverySoft }),
  },
  {
    id: 'fire_safety',
    label: 'Fire Safety',
    shortLabel: 'Fire',
    icon: 'flame',
    getAccent: (p) => ({ color: p.emergency, bg: p.emergencySoft }),
  },
  {
    id: 'medical',
    label: 'Medical Preparedness',
    shortLabel: 'Medical',
    icon: 'heartPulse',
    getAccent: (p) => ({ color: p.emergency, bg: p.emergencySoft }),
  },
  {
    id: 'power_outage',
    label: 'Power Outages',
    shortLabel: 'Power',
    icon: 'zapOff',
    getAccent: (p) => ({ color: p.warning, bg: p.warningSoft }),
  },
  {
    id: 'personal_safety',
    label: 'Personal Safety',
    shortLabel: 'Personal',
    icon: 'userCheck',
    getAccent: (p) => ({ color: p.primary, bg: p.primarySoft }),
  },
  {
    id: 'drills',
    label: 'Emergency Drills',
    shortLabel: 'Drills',
    icon: 'clipboardCheck',
    getAccent: (p) => ({ color: p.recovery, bg: p.recoverySoft }),
  },
  {
    id: 'general',
    label: 'General Preparedness',
    shortLabel: 'General',
    icon: 'shieldCheck',
    getAccent: (p) => ({ color: p.primary, bg: p.primarySoft }),
  },
] as const;

export function getCategoryMeta(category: EventCategory): EventCategoryMeta {
  return (
    EVENT_CATEGORIES.find((c) => c.id === category) ??
    EVENT_CATEGORIES[EVENT_CATEGORIES.length - 1]!
  );
}
