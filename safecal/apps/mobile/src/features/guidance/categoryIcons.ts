import type { GuidanceCategoryId, GuidanceSeverity } from '@safecal/core';
import type { IconName } from '@/components/AppIcon';
import type { ColorPalette } from '@/theme/tokens';

export const GUIDANCE_CATEGORY_ICONS: Readonly<Record<GuidanceCategoryId, IconName>> = {
  floods: 'cloudRain',
  storms: 'cloudLightning',
  earthquakes: 'activity',
  fire: 'flame',
  medical: 'heartPulse',
  power_outage: 'zapOff',
  road_accidents: 'car',
  chemical_exposure: 'flaskConical',
  extreme_heat: 'thermometerSun',
  general_preparedness: 'shieldCheck',
};

export function getGuidanceSeverityStyle(severity: GuidanceSeverity, p: ColorPalette) {
  switch (severity) {
    case 'critical':
      return { label: 'Critical', color: p.emergency, bg: p.emergencySoft, border: p.emergency };
    case 'high':
      return { label: 'High Risk', color: p.warning, bg: p.warningSoft, border: p.warning };
    case 'moderate':
      return { label: 'Preparedness', color: p.primary, bg: p.primarySoft, border: p.primary };
  }
}
