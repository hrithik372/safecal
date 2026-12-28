import { z } from 'zod';
import type {
  CalendarEvent,
  EventCategory,
  PlaybookTemplate,
  Priority,
} from '../schemas/domain.js';

export const ChecklistPhaseSchema = z.enum(['prepare', 'respond', 'recover']);
export type ChecklistPhase = z.infer<typeof ChecklistPhaseSchema>;

export const ChecklistCategoryIdSchema = z.enum([
  'general_preparedness',
  'flood_preparedness',
  'fire_safety',
  'cyclone_preparedness',
  'earthquake_preparedness',
  'medical_preparedness',
  'power_outage_preparedness',
  'emergency_evacuation',
  'post_emergency_recovery',
]);
export type ChecklistCategoryId = z.infer<typeof ChecklistCategoryIdSchema>;

export const ChecklistTemplateTaskSchema = z.object({
  title: z.string().min(1).max(160),
  notes: z.string().max(500).nullable().default(null),
  priority: z.enum(['critical', 'high', 'normal']),
  phase: ChecklistPhaseSchema,
});
export type ChecklistTemplateTask = z.infer<typeof ChecklistTemplateTaskSchema>;

export const ChecklistTemplateSchema = z.object({
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  category: ChecklistCategoryIdSchema,
  title: z.string().min(1).max(100),
  description: z.string().min(1).max(240),
  phase: ChecklistPhaseSchema,
  linkedPlaybookSlug: z.string().nullable(),
  linkedGuidanceSlug: z.string().nullable(),
  sourceReference: z.string().min(1),
  tasks: z.array(ChecklistTemplateTaskSchema).min(3),
});
export type ChecklistTemplate = z.infer<typeof ChecklistTemplateSchema>;

const RAW_CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    slug: 'chk-general-preparedness',
    category: 'general_preparedness',
    title: 'General Emergency Preparedness',
    description: 'Core 72-hour household kit, contacts, and communication basics.',
    phase: 'prepare',
    linkedPlaybookSlug: 'annual-home-safety-audit',
    linkedGuidanceSlug: 'general-emergency-preparedness',
    sourceReference: 'Ready.gov & American Red Cross',
    tasks: [
      {
        title: 'Store 1 gal (4 L) of drinking water per person per day for 3+ days',
        notes: 'Keep in a cool, dark place and rotate every 6 months.',
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Stock 3-day supply of non-perishable food and a manual can opener',
        notes: 'Check expiration dates twice a year.',
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Save local and out-of-area emergency contacts in Vault',
        notes: 'Write a paper backup copy inside the family go-bag.',
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Check flashlights, battery radio, and spare batteries',
        notes: null,
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Seal copies of IDs, insurance policies, and small cash in a waterproof bag',
        notes: null,
        priority: 'normal',
        phase: 'prepare',
      },
    ],
  },
  {
    slug: 'chk-flood-preparedness',
    category: 'flood_preparedness',
    title: 'Flood Preparedness',
    description: 'High-water precautions, drainage checks, and safe evacuation steps.',
    phase: 'prepare',
    linkedPlaybookSlug: 'severe-storm-hurricane',
    linkedGuidanceSlug: 'floods-heavy-rainfall',
    sourceReference: 'Ready.gov & WHO Flood Guidance',
    tasks: [
      {
        title: 'Clear exterior drains, gutters, and downspouts before heavy rain',
        notes: null,
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Move electronics, medications, and vital records to upper levels',
        notes: null,
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Review elevated evacuation routes that avoid low-lying underpasses',
        notes: 'Follow local authority route advisories.',
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Pack waterproof boots, dry clothing, and bottled drinking water',
        notes: null,
        priority: 'normal',
        phase: 'prepare',
      },
      {
        title: 'Verify utility shut-off locations while dry and safe',
        notes: 'Never touch electrical panels while standing in water.',
        priority: 'high',
        phase: 'prepare',
      },
    ],
  },
  {
    slug: 'chk-fire-safety',
    category: 'fire_safety',
    title: 'Fire Safety',
    description: 'Alarms, extinguishers, exits, and rapid smoke evacuation checks.',
    phase: 'prepare',
    linkedPlaybookSlug: 'house-fire-evacuation',
    linkedGuidanceSlug: 'fire-emergencies',
    sourceReference: 'Ready.gov & American Red Cross',
    tasks: [
      {
        title: 'Test smoke and carbon monoxide alarms on every level',
        notes: 'Replace backup batteries annually or expired sealed units.',
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Check ABC fire extinguisher pressure gauge and unobstructed access',
        notes: 'Only use on small contained fires with a clear exit behind you.',
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Verify two unobstructed exits from every bedroom',
        notes: null,
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Confirm household outdoor rally point well clear of driveways',
        notes: null,
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Clean dryer lint trap and inspect power cords for fraying',
        notes: null,
        priority: 'normal',
        phase: 'prepare',
      },
    ],
  },
  {
    slug: 'chk-cyclone-preparedness',
    category: 'cyclone_preparedness',
    title: 'Cyclone Preparedness',
    description: 'High-wind securing, interior sheltering, and communication readiness.',
    phase: 'prepare',
    linkedPlaybookSlug: 'severe-storm-hurricane',
    linkedGuidanceSlug: 'cyclones-severe-storms',
    sourceReference: 'NDMA India & Ready.gov',
    tasks: [
      {
        title: 'Bring loose outdoor furniture, tools, and bins indoors',
        notes: null,
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Charge phones, power banks, and portable weather radio fully',
        notes: null,
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Refuel vehicles or charge EVs ahead of storm watches',
        notes: null,
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Prepare interior shelter room away from windows and glass doors',
        notes: 'Keep shoes, flashlights, and go-bag inside the room.',
        priority: 'high',
        phase: 'respond',
      },
      {
        title: 'Fill clean drinking water containers before utility disruption',
        notes: null,
        priority: 'high',
        phase: 'prepare',
      },
    ],
  },
  {
    slug: 'chk-earthquake-preparedness',
    category: 'earthquake_preparedness',
    title: 'Earthquake Preparedness',
    description: 'Securing heavy items, bedside safety gear, and Drop/Cover/Hold On.',
    phase: 'prepare',
    linkedPlaybookSlug: 'earthquake-response',
    linkedGuidanceSlug: 'earthquakes',
    sourceReference: 'Ready.gov, CDC & NDMA India',
    tasks: [
      {
        title: 'Keep sturdy closed-toe shoes and a flashlight beside every bed',
        notes: 'Protects feet from broken glass after shaking stops.',
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Identify sturdy cover spots away from windows and tall shelves',
        notes: null,
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Secure tall bookcases, TVs, and hanging frames where feasible',
        notes: null,
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Store a whistle, dust masks, and work gloves in your emergency kit',
        notes: null,
        priority: 'normal',
        phase: 'prepare',
      },
      {
        title: 'Review gas-leak rule: shut off only if odor/hissing is detected',
        notes: 'No open flames or light switches if gas is suspected.',
        priority: 'high',
        phase: 'respond',
      },
    ],
  },
  {
    slug: 'chk-medical-preparedness',
    category: 'medical_preparedness',
    title: 'Medical Preparedness',
    description: 'Prescriptions, allergy records, first-aid kit, and backup medical power.',
    phase: 'prepare',
    linkedPlaybookSlug: 'family-medical-emergency',
    linkedGuidanceSlug: 'medical-emergencies',
    sourceReference: 'CDC & American Red Cross',
    tasks: [
      {
        title: 'Update Vault medical summary with allergies, meds, and dosages',
        notes: null,
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Maintain at least a 7-day buffer of essential prescriptions',
        notes: 'Confirm refill schedule with pharmacy.',
        priority: 'critical',
        phase: 'prepare',
      },
      {
        title: 'Audit household first-aid kit and discard expired items',
        notes: null,
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Verify cooler/ice packs or battery backup for medical devices',
        notes: 'Important for insulin, oxygen, or powered equipment.',
        priority: 'high',
        phase: 'prepare',
      },
      {
        title: 'Save primary physician and regional poison control info offline',
        notes: null,
        priority: 'normal',
        phase: 'prepare',
      },
    ],
  },
  {
    slug: 'chk-power-outage-preparedness',
    category: 'power_outage_preparedness',
    title: 'Power Outage Preparedness',
    description: 'Safe lighting, food/medication cooling, and generator CO precautions.',
    phase: 'respond',
    linkedPlaybookSlug: 'extended-power-outage',
    linkedGuidanceSlug: 'power-outages',
    sourceReference: 'Ready.gov & CDC Food Safety',
    tasks: [
      {
        title: 'Replace open-flame candles with flashlights or LED lanterns',
        notes: null,
        priority: 'high',
        phase: 'respond',
      },
      {
        title: 'Keep refrigerator and freezer doors closed to preserve cold air',
        notes: 'Closed fridge ~4 hrs; full freezer ~48 hrs.',
        priority: 'critical',
        phase: 'respond',
      },
      {
        title: 'Unplug sensitive electronics to guard against restoration surges',
        notes: 'Leave one lamp on to signal when power returns.',
        priority: 'normal',
        phase: 'respond',
      },
      {
        title: 'Verify carbon monoxide alarm before using any outdoor generator',
        notes: 'Keep generators outdoors at least 20 ft (6 m) from openings.',
        priority: 'critical',
        phase: 'respond',
      },
      {
        title: 'Switch phones to Low Power Mode and dim display brightness',
        notes: null,
        priority: 'normal',
        phase: 'respond',
      },
    ],
  },
  {
    slug: 'chk-emergency-evacuation',
    category: 'emergency_evacuation',
    title: 'Emergency Evacuation',
    description: 'Immediate departure steps, rally point verification, and go-bag grab list.',
    phase: 'respond',
    linkedPlaybookSlug: 'house-fire-evacuation',
    linkedGuidanceSlug: 'fire-emergencies',
    sourceReference: 'Ready.gov & American Red Cross',
    tasks: [
      {
        title: 'Grab go-bag, IDs, medications, chargers, and essential shoes',
        notes: 'Only if safe and instructed; never delay for valuables.',
        priority: 'critical',
        phase: 'respond',
      },
      {
        title: 'Use official designated evacuation routes and avoid barricades',
        notes: null,
        priority: 'critical',
        phase: 'respond',
      },
      {
        title: 'Account for every household member and pet at the Rally Point',
        notes: null,
        priority: 'critical',
        phase: 'respond',
      },
      {
        title: 'Send concise SMS status to out-of-area emergency contact',
        notes: 'Example: Safe / Location / Need Help.',
        priority: 'high',
        phase: 'respond',
      },
      {
        title: 'Lock home and shut off utilities only if safe and advised',
        notes: null,
        priority: 'normal',
        phase: 'respond',
      },
    ],
  },
  {
    slug: 'chk-post-emergency-recovery',
    category: 'post_emergency_recovery',
    title: 'Post-Emergency Recovery',
    description: 'Safe return checks, damage documentation, food safety, and restocking.',
    phase: 'recover',
    linkedPlaybookSlug: 'severe-storm-hurricane',
    linkedGuidanceSlug: 'general-emergency-preparedness',
    sourceReference: 'Ready.gov, CDC & American Red Cross',
    tasks: [
      {
        title: 'Wait for official all-clear before re-entering affected areas',
        notes: null,
        priority: 'critical',
        phase: 'recover',
      },
      {
        title: 'Inspect for downed power lines, gas odors, and structural hazards',
        notes: 'Stay away and contact utilities/responders if found.',
        priority: 'critical',
        phase: 'recover',
      },
      {
        title: 'Photograph property damage before cleanup and keep all receipts',
        notes: 'Supports insurance or relief documentation.',
        priority: 'high',
        phase: 'recover',
      },
      {
        title: 'Discard perishable food held above 40°F (4°C) for 2+ hours',
        notes: 'When in doubt, throw it out.',
        priority: 'high',
        phase: 'recover',
      },
      {
        title: 'Restock depleted kit supplies and update Safecal calendar dates',
        notes: null,
        priority: 'normal',
        phase: 'recover',
      },
    ],
  },
];

export const STARTER_CHECKLIST_TEMPLATES: readonly ChecklistTemplate[] =
  RAW_CHECKLIST_TEMPLATES.map((t) => ChecklistTemplateSchema.parse(t));

export function getChecklistTemplateByCategory(
  category: ChecklistCategoryId,
): ChecklistTemplate | undefined {
  return STARTER_CHECKLIST_TEMPLATES.find((t) => t.category === category);
}

export function normalizeTaskTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function hasDuplicateTaskTitle(
  existingTitles: readonly string[],
  candidateTitle: string,
): boolean {
  const norm = normalizeTaskTitle(candidateTitle);
  if (!norm) return false;
  return existingTitles.some((t) => normalizeTaskTitle(t) === norm);
}

export interface ChecklistProgressSummary {
  total: number;
  completed: number;
  pending: number;
  percentage: number; // 0..100 integer
  highPriorityPending: number;
  overdueCount: number;
}

export function calculateChecklistProgress(
  tasks: readonly {
    isCompleted: boolean;
    priority: Priority;
    dueOn?: string | null;
  }[],
  todayIso: string = new Date().toISOString().slice(0, 10),
): ChecklistProgressSummary {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.isCompleted).length;
  const pending = total - completed;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  const highPriorityPending = tasks.filter(
    (t) => !t.isCompleted && (t.priority === 'critical' || t.priority === 'high'),
  ).length;
  const overdueCount = tasks.filter(
    (t) => !t.isCompleted && Boolean(t.dueOn) && (t.dueOn as string) < todayIso,
  ).length;

  return {
    total,
    completed,
    pending,
    percentage,
    highPriorityPending,
    overdueCount,
  };
}

/**
 * Converts a structured PlaybookTemplate into deduplicated checklist tasks.
 */
export function buildChecklistTasksFromPlaybook(
  playbook: PlaybookTemplate,
): ChecklistTemplateTask[] {
  const seen = new Set<string>();
  const result: ChecklistTemplateTask[] = [];
  const sorted = [...playbook.steps].sort((a, b) => a.order - b.order);

  for (const step of sorted) {
    const key = normalizeTaskTitle(step.title);
    if (seen.has(key)) continue;
    seen.add(key);

    const phase: ChecklistPhase =
      step.phase === 'recover'
        ? 'recover'
        : step.phase === 'respond'
          ? 'respond'
          : 'prepare';

    result.push({
      title: step.title,
      notes: step.bullets.join(' '),
      priority: step.priority,
      phase,
    });
  }
  return result;
}

const EVENT_CATEGORY_TO_CHECKLIST_CATEGORY: Readonly<
  Record<EventCategory, ChecklistCategoryId>
> = {
  severe_weather: 'cyclone_preparedness',
  flood_rain: 'flood_preparedness',
  fire_safety: 'fire_safety',
  medical: 'medical_preparedness',
  power_outage: 'power_outage_preparedness',
  personal_safety: 'emergency_evacuation',
  drills: 'general_preparedness',
  general: 'general_preparedness',
};

export function getChecklistCategoryForEventCategory(
  eventCategory: EventCategory,
): ChecklistCategoryId {
  return EVENT_CATEGORY_TO_CHECKLIST_CATEGORY[eventCategory];
}

export function recommendChecklistCategoriesFromEvents(
  events: readonly Pick<CalendarEvent, 'category' | 'status' | 'deletedAtUtc'>[],
): ChecklistCategoryId[] {
  const counts = new Map<ChecklistCategoryId, number>();
  for (const evt of events) {
    if (evt.deletedAtUtc !== null || evt.status === 'done') continue;
    const cat = EVENT_CATEGORY_TO_CHECKLIST_CATEGORY[evt.category];
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cat]) => cat);
}
