import { z } from 'zod';

export const RegionalResourceCategorySchema = z.enum([
  'police',
  'fire',
  'ambulance',
  'disaster_response',
  'weather_warnings',
  'hospitals',
  'public_safety',
]);
export type RegionalResourceCategory = z.infer<typeof RegionalResourceCategorySchema>;

export const ResourceVerificationStatusSchema = z.enum([
  'verified',
  'needs_review',
  'unverified',
]);
export type ResourceVerificationStatus = z.infer<typeof ResourceVerificationStatusSchema>;

export const RegionalResourceSchema = z.object({
  id: z.string().min(1),
  regionCode: z.string().min(2).max(8),
  category: RegionalResourceCategorySchema,
  title: z.string().min(1).max(120),
  agencyName: z.string().min(1).max(140),
  phone: z.string().min(1).max(40).nullable(),
  officialUrl: z.string().url().refine((u) => u.startsWith('https://'), {
    message: 'Official resource URL must use HTTPS.',
  }),
  offlineSummary: z.string().min(1).max(320),
  verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD verification date.'),
  status: ResourceVerificationStatusSchema,
});
export type RegionalResource = z.infer<typeof RegionalResourceSchema>;

export interface RegionalResourceCategoryMeta {
  id: RegionalResourceCategory;
  label: string;
  shortLabel: string;
}

export const REGIONAL_RESOURCE_CATEGORIES: readonly RegionalResourceCategoryMeta[] = [
  { id: 'police', label: 'Police', shortLabel: 'Police' },
  { id: 'fire', label: 'Fire Services', shortLabel: 'Fire' },
  { id: 'ambulance', label: 'Ambulance & EMS', shortLabel: 'EMS' },
  { id: 'disaster_response', label: 'Disaster Response', shortLabel: 'Disaster' },
  { id: 'weather_warnings', label: 'Weather Warnings', shortLabel: 'Weather' },
  { id: 'hospitals', label: 'Hospitals & Medical', shortLabel: 'Medical' },
  { id: 'public_safety', label: 'Public Safety', shortLabel: 'Safety' },
] as const;

export const RESOURCE_STALE_DAYS = 180;
const CATALOG_VERIFIED_DATE = '2026-12-29';

/**
 * Verified national emergency agencies & official resource links.
 * Strictly avoids fabricating local hospital addresses, unverified hotlines,
 * or fake live disaster warnings.
 */
export const REGIONAL_RESOURCES: readonly RegionalResource[] = [
  // United States (US)
  {
    id: 'us-emergency-911',
    regionCode: 'US',
    category: 'police',
    title: 'Emergency Dispatch (Police / Fire / EMS)',
    agencyName: '911.gov (National 911 Program)',
    phone: '911',
    officialUrl: 'https://www.911.gov/',
    offlineSummary: 'Call or text (where supported) for immediate life-threatening emergencies across the United States.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'us-fire-911',
    regionCode: 'US',
    category: 'fire',
    title: 'Fire & Rescue Services',
    agencyName: 'U.S. Fire Administration / 911.gov',
    phone: '911',
    officialUrl: 'https://www.usfa.fema.gov/',
    offlineSummary: 'Evacuate first and dial 911 from outside if safe. Follow local fire department guidance.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'us-fema-disaster',
    regionCode: 'US',
    category: 'disaster_response',
    title: 'FEMA Disaster Response & Preparedness',
    agencyName: 'Federal Emergency Management Agency (FEMA)',
    phone: null,
    officialUrl: 'https://www.ready.gov/',
    offlineSummary: 'Official federal disaster preparedness checklists, shelter guidance, and recovery resources.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'us-nws-weather',
    regionCode: 'US',
    category: 'weather_warnings',
    title: 'National Weather Service Alerts',
    agencyName: 'NOAA National Weather Service',
    phone: null,
    officialUrl: 'https://www.weather.gov/',
    offlineSummary: 'Check official watches, warnings, and advisories when connected. Enable OS WEA alerts for offline push warnings.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'us-poison-control',
    regionCode: 'US',
    category: 'hospitals',
    title: 'Poison Control Helpline',
    agencyName: 'America’s Poison Centers / HRSA',
    phone: '1-800-222-1222',
    officialUrl: 'https://www.poison.org/',
    offlineSummary: '24/7 confidential guidance for suspected poisonings. Call 911 if the person is unresponsive or having trouble breathing.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },

  // Canada (CA)
  {
    id: 'ca-emergency-911',
    regionCode: 'CA',
    category: 'police',
    title: 'Emergency Services (Police / Fire / EMS)',
    agencyName: 'Public Safety Canada / Get Prepared',
    phone: '911',
    officialUrl: 'https://www.getprepared.gc.ca/',
    offlineSummary: 'Available in most Canadian communities for immediate police, fire, or medical emergencies.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'ca-weather-alerts',
    regionCode: 'CA',
    category: 'weather_warnings',
    title: 'Environment Canada Weather Alerts',
    agencyName: 'Environment and Climate Change Canada',
    phone: null,
    officialUrl: 'https://weather.gc.ca/',
    offlineSummary: 'Official public weather warnings and Alert Ready emergency notifications across provinces.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'ca-poison-control',
    regionCode: 'CA',
    category: 'hospitals',
    title: 'National Poison Control Line',
    agencyName: 'Canadian Association for Poison Centres',
    phone: '1-844-764-7669',
    officialUrl: 'https://infopoison.ca/',
    offlineSummary: 'Toll-free line connecting to provincial poison control centres across Canada.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },

  // United Kingdom (UK / GB)
  {
    id: 'uk-emergency-999',
    regionCode: 'UK',
    category: 'police',
    title: 'Emergency Services (999 / 112)',
    agencyName: 'GOV.UK Emergency Services',
    phone: '999',
    officialUrl: 'https://www.gov.uk/guidance/emergency-services',
    offlineSummary: 'Immediate police, fire, ambulance, or coastguard response across the UK. 112 also connects.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'uk-nhs-111',
    regionCode: 'UK',
    category: 'ambulance',
    title: 'NHS 111 Urgent Medical Advice',
    agencyName: 'National Health Service (NHS)',
    phone: '111',
    officialUrl: 'https://www.nhs.uk/',
    offlineSummary: 'For urgent but non-life-threatening medical help. Call 999 for life-threatening emergencies.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'uk-met-office',
    regionCode: 'UK',
    category: 'weather_warnings',
    title: 'Met Office Severe Weather Warnings',
    agencyName: 'UK Met Office',
    phone: null,
    officialUrl: 'https://www.metoffice.gov.uk/',
    offlineSummary: 'Official yellow, amber, and red weather warnings across the United Kingdom.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },

  // European Union (EU)
  {
    id: 'eu-emergency-112',
    regionCode: 'EU',
    category: 'public_safety',
    title: 'Single European Emergency Number',
    agencyName: 'European Commission',
    phone: '112',
    officialUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    offlineSummary: 'Free emergency dispatch number reaching police, fire, and medical services across EU member states.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },

  // India (IN)
  {
    id: 'in-erss-112',
    regionCode: 'IN',
    category: 'police',
    title: 'Emergency Response Support System (ERSS)',
    agencyName: 'Ministry of Home Affairs (112.gov.in)',
    phone: '112',
    officialUrl: 'https://112.gov.in/',
    offlineSummary: 'Single national emergency number for police, fire, ambulance, and disaster assistance in India.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'in-ndma-disaster',
    regionCode: 'IN',
    category: 'disaster_response',
    title: 'NDMA Disaster Management Guidance',
    agencyName: 'National Disaster Management Authority (NDMA)',
    phone: null,
    officialUrl: 'https://ndma.gov.in/',
    offlineSummary: 'Official national disaster preparedness guidance for cyclones, floods, earthquakes, and heatwaves.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'in-imd-weather',
    regionCode: 'IN',
    category: 'weather_warnings',
    title: 'IMD Weather Warnings & Advisories',
    agencyName: 'India Meteorological Department (IMD)',
    phone: null,
    officialUrl: 'https://mausam.imd.gov.in/',
    offlineSummary: 'Official cyclone, rainfall, thunderstorm, and heatwave bulletins (internet required for live feed).',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'in-npic-medical',
    regionCode: 'IN',
    category: 'hospitals',
    title: 'National Poisons Information Centre (AIIMS)',
    agencyName: 'AIIMS New Delhi',
    phone: '1800-116-117',
    officialUrl: 'https://www.aiims.edu/',
    offlineSummary: 'Reference poison advisory line; confirm local emergency hospital availability directly.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'needs_review',
  },

  // Australia (AU)
  {
    id: 'au-triple-zero',
    regionCode: 'AU',
    category: 'police',
    title: 'Triple Zero (Police / Fire / Ambulance)',
    agencyName: 'Australian Government — Triple Zero',
    phone: '000',
    officialUrl: 'https://www.triplezero.gov.au/',
    offlineSummary: 'Primary national emergency number across Australia for life-threatening emergencies.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'au-bom-weather',
    regionCode: 'AU',
    category: 'weather_warnings',
    title: 'Bureau of Meteorology Warnings',
    agencyName: 'Australian Bureau of Meteorology (BOM)',
    phone: null,
    officialUrl: 'https://www.bom.gov.au/',
    offlineSummary: 'Official severe storm, cyclone, flood, and bushfire weather warnings.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'au-poisons',
    regionCode: 'AU',
    category: 'hospitals',
    title: 'Poisons Information Centre',
    agencyName: 'NSW / National Poisons Information Network',
    phone: '131126',
    officialUrl: 'https://www.poisonsinfo.nsw.gov.au/',
    offlineSummary: '24/7 national poisons advice across Australia.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },

  // New Zealand (NZ)
  {
    id: 'nz-emergency-111',
    regionCode: 'NZ',
    category: 'police',
    title: 'Emergency Services (111)',
    agencyName: 'New Zealand Police / Get Ready NZ',
    phone: '111',
    officialUrl: 'https://getready.govt.nz/',
    offlineSummary: 'Primary emergency dispatch for police, fire, and ambulance in New Zealand.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'nz-metservice',
    regionCode: 'NZ',
    category: 'weather_warnings',
    title: 'MetService Severe Weather Warnings',
    agencyName: 'MetService New Zealand',
    phone: null,
    officialUrl: 'https://www.metservice.com/',
    offlineSummary: 'Official weather watches and warnings across New Zealand.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'nz-poisons',
    regionCode: 'NZ',
    category: 'hospitals',
    title: 'National Poisons Centre',
    agencyName: 'University of Otago / NPC',
    phone: '0800764766',
    officialUrl: 'https://poisons.co.nz/',
    offlineSummary: '24/7 poisons advice line for New Zealand.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },

  // Japan (JP)
  {
    id: 'jp-fire-ems-119',
    regionCode: 'JP',
    category: 'fire',
    title: 'Fire & Ambulance (119)',
    agencyName: 'Fire and Disaster Management Agency (FDMA)',
    phone: '119',
    officialUrl: 'https://www.fdma.go.jp/',
    offlineSummary: 'Immediate fire and emergency medical dispatch across Japan.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'jp-police-110',
    regionCode: 'JP',
    category: 'police',
    title: 'Police Emergency (110)',
    agencyName: 'National Police Agency (Japan)',
    phone: '110',
    officialUrl: 'https://www.npa.go.jp/',
    offlineSummary: 'Immediate police dispatch across Japan.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'jp-jma-weather',
    regionCode: 'JP',
    category: 'weather_warnings',
    title: 'JMA Earthquake & Weather Warnings',
    agencyName: 'Japan Meteorological Agency (JMA)',
    phone: null,
    officialUrl: 'https://www.jma.go.jp/',
    offlineSummary: 'Official earthquake, tsunami, typhoon, and heavy rain advisories.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },

  // Singapore (SG)
  {
    id: 'sg-scdf-995',
    regionCode: 'SG',
    category: 'ambulance',
    title: 'Fire & Emergency Ambulance (995)',
    agencyName: 'Singapore Civil Defence Force (SCDF)',
    phone: '995',
    officialUrl: 'https://www.scdf.gov.sg/',
    offlineSummary: 'Life-threatening medical and fire emergencies across Singapore.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'sg-police-999',
    regionCode: 'SG',
    category: 'police',
    title: 'Singapore Police Emergency (999)',
    agencyName: 'Singapore Police Force',
    phone: '999',
    officialUrl: 'https://www.police.gov.sg/',
    offlineSummary: 'Immediate police emergency dispatch in Singapore.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
  {
    id: 'sg-nea-weather',
    regionCode: 'SG',
    category: 'weather_warnings',
    title: 'NEA Weather & Hazard Advisories',
    agencyName: 'National Environment Agency (NEA)',
    phone: null,
    officialUrl: 'https://www.nea.gov.sg/',
    offlineSummary: 'Official weather warnings, haze, and environmental safety updates in Singapore.',
    verifiedAt: CATALOG_VERIFIED_DATE,
    status: 'verified',
  },
];

function normalizeRegionCode(code: string): string {
  const upper = code.trim().toUpperCase();
  return upper === 'GB' ? 'UK' : upper;
}

export function validateRegionalResource(input: unknown) {
  return RegionalResourceSchema.safeParse(input);
}

export function isResourceStale(
  verifiedAt: string,
  maxAgeDays: number = RESOURCE_STALE_DAYS,
  nowUtc: number = Date.now(),
): boolean {
  const m = verifiedAt.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return true;
  const ts = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return nowUtc - ts > maxAgeDays * 86_400_000;
}

export function filterRegionalResources(
  resources: readonly RegionalResource[],
  params: {
    regionCode?: string;
    category?: RegionalResourceCategory | 'all';
    query?: string;
  } = {},
): RegionalResource[] {
  const regionNorm = params.regionCode ? normalizeRegionCode(params.regionCode) : null;
  const q = params.query?.trim().toLowerCase() ?? '';

  return resources.filter((res) => {
    if (regionNorm && regionNorm !== 'ALL' && normalizeRegionCode(res.regionCode) !== regionNorm) {
      return false;
    }
    if (params.category && params.category !== 'all' && res.category !== params.category) {
      return false;
    }
    if (q) {
      const hay = `${res.title} ${res.agencyName} ${res.offlineSummary} ${res.phone ?? ''} ${res.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getRegionalResourceCategoryLabel(id: RegionalResourceCategory): string {
  return REGIONAL_RESOURCE_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
