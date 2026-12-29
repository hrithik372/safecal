import { z } from 'zod';
import {
  ActionStateSchema,
  CalendarEventSchema,
  ChecklistCategoryIdSchema,
  ChecklistPhaseSchema,
  ContactCategorySchema,
  EventCategorySchema,
  IncidentStateSchema,
  PhaseSchema,
  PlaybookTemplateSchema,
  PreparednessGoalSchema,
  PrioritySchema,
  isValidPhoneNumber,
} from '@safecal/core';
import { DatabaseError } from './errors';

export const ThemePreferenceSchema = z.enum(['system', 'light', 'dark']);
export const HouseholdTypeSchema = z.enum(['family', 'caregiver', 'renter', 'solo']);
export const VaultKindSchema = z.enum([
  'contact',
  'rally_point',
  'utility',
  'medical',
  'policy',
]);
export const NotificationCategorySchema = z.enum(['critical', 'expiring', 'digest']);

export const PersistedSettingsSchema = z.object({
  themeMode: ThemePreferenceSchema,
  incidentLightOverride: z.boolean(),
  regionCode: z.string().min(2).max(8),
  isGuest: z.boolean(),
  biometricVaultLock: z.boolean(),
  onboardingDone: z.boolean(),
  lastAlarmReconcileUtc: z.number().int().nullable(),
  displayName: z.string().min(1).max(80),
  email: z.string().email().nullable(),
  householdType: HouseholdTypeSchema,
  selectedHazards: z.array(z.string().min(1)),
  notificationsEnabled: z.boolean(),
  wakeLockEnabled: z.boolean(),
  digestDayOfWeek: z.number().int().min(0).max(6),
  digestHourLocal: z.number().int().min(0).max(23),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  notifCalendarEnabled: z.boolean().default(true),
  notifChecklistEnabled: z.boolean().default(true),
  notifPreparationEnabled: z.boolean().default(true),
  notifIncidentEnabled: z.boolean().default(true),
  notifSoundEnabled: z.boolean().default(true),
  notifVibrationEnabled: z.boolean().default(true),
  defaultReminderMin: z.number().int().min(0).max(10080).default(60),
  avatarPreset: z.string().min(1).max(32).default('shield'),
  phone: z.string().trim().max(40).nullable().default(null),
  countryCode: z.string().min(2).max(8).default('US'),
  preferredLanguage: z.string().min(2).max(12).default('en'),
  preferredCategories: z.array(EventCategorySchema).default([]),
  preparednessGoal: PreparednessGoalSchema.default('balanced'),
  lastExportPreview: z.string().nullable(),
  updatedAtUtc: z.number().int().nonnegative(),
});
export type PersistedSettings = z.infer<typeof PersistedSettingsSchema>;

export const SupplyItemInputSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1, 'Supply name is required.').max(120),
  category: z.string().trim().min(1).max(60),
  quantity: z.number().int().min(1, 'Quantity must be at least 1.').max(10_000),
  unit: z.string().trim().max(30).nullable().optional(),
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD expiration format.'),
  leadTimeDays: z.number().int().min(0).max(365),
  locationNote: z.string().trim().max(240),
  renewalEventId: z.string().min(1).nullable().optional(),
});

export const VaultPayloadSchema = z.object({
  detail: z.string().max(4000),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().max(120).optional(),
  relationship: z.string().trim().max(80).optional(),
  contactCategory: ContactCategorySchema.optional(),
  isFavorite: z.boolean().optional(),
});

export const VaultEntryInputSchema = z.object({
  id: z.string().min(1).optional(),
  kind: VaultKindSchema,
  title: z.string().trim().min(1, 'Title is required.').max(120),
  subtitle: z.string().trim().max(120),
  detail: z.string().trim().max(4000),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email('Enter a valid email address.').max(120).optional(),
  relationship: z.string().trim().max(80).optional(),
  contactCategory: ContactCategorySchema.optional(),
  isFavorite: z.boolean().optional(),
  photoLocalUri: z.string().max(512).nullable().optional(),
  isLocked: z.boolean(),
  sortOrder: z.number().int().min(0).optional(),
});

export const EmergencyContactInputSchema = z
  .object({
    id: z.string().min(1).optional(),
    fullName: z.string().trim().min(1, 'Full name is required.').max(120),
    phone: z.string().trim().min(1, 'Phone number is required.').max(40),
    relationship: z.string().trim().min(1, 'Relationship is required.').max(80),
    category: ContactCategorySchema,
    email: z.string().trim().email('Enter a valid email address.').max(120).optional(),
    notes: z.string().trim().max(1000).optional(),
    isFavorite: z.boolean().default(false),
    priorityOrder: z.number().int().min(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (!isValidPhoneNumber(data.phone, data.category)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message:
          data.category === 'emergency_services'
            ? 'Enter a valid emergency number (3–15 digits).'
            : 'Enter a valid phone number (6–15 digits).',
      });
    }
  });

export const NotificationInputSchema = z.object({
  id: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().max(500),
  category: NotificationCategorySchema,
  createdAtUtc: z.number().int().optional(),
  read: z.boolean().optional(),
  deepLinkUri: z.string().min(1).max(300),
  isOfficial: z.boolean().optional(),
  sourceName: z.string().max(120).nullable().optional(),
});

export const EventUpsertSchema = CalendarEventSchema.extend({
  title: z.string().trim().min(1, 'Enter a short title for this safety action.').max(160),
});

export const IncidentActionUpdateSchema = z.object({
  state: ActionStateSchema,
  note: z.string().max(1000).nullable().optional(),
  deferredUntilUtc: z.number().int().nullable().optional(),
  completedAtUtc: z.number().int().nullable().optional(),
});

export const IncidentStateUpdateSchema = z.object({
  state: IncidentStateSchema,
});

export const CustomIncidentCreateSchema = z.object({
  title: z.string().trim().min(1, 'Incident title is required.').max(120),
  category: EventCategorySchema.default('general'),
  severity: PrioritySchema.default('high'),
  description: z.string().trim().max(2000).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  startedAtUtc: z.number().int().positive().optional(),
  sourceCalendarEventId: z.string().min(1).nullable().optional(),
  initialSteps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        bullets: z.array(z.string().trim().min(1).max(240)).min(1).max(4).optional(),
        phase: PhaseSchema.default('respond'),
        priority: PrioritySchema.default('high'),
      }),
    )
    .optional(),
});

export const IncidentDetailsUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Incident title is required.').max(120).optional(),
  category: EventCategorySchema.optional(),
  severity: PrioritySchema.optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  startedAtUtc: z.number().int().positive().optional(),
});

export const IncidentActionCreateSchema = z.object({
  title: z.string().trim().min(1, 'Action title is required.').max(160),
  bullets: z.array(z.string().trim().min(1).max(240)).max(4).optional(),
  phase: PhaseSchema.default('respond'),
  priority: PrioritySchema.default('high'),
  isCritical: z.boolean().default(false),
});

export const HouseholdMemberInputSchema = z
  .object({
    id: z.string().min(1).optional(),
    fullName: z.string().trim().min(1, 'Full name is required.').max(120),
    relationship: z.string().trim().min(1, 'Relationship is required.').max(80),
    phone: z.string().trim().max(40).nullable().optional(),
    email: z.string().trim().email('Enter a valid email address.').max(120).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    isDependent: z.boolean().default(false),
    sortOrder: z.number().int().min(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.phone && !isValidPhoneNumber(data.phone, 'family')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message: 'Enter a valid phone number (6–15 digits) or leave blank.',
      });
    }
  });

export const ChecklistCreateSchema = z.object({
  id: z.string().min(1).optional(),
  slug: z.string().min(1).nullable().optional(),
  category: ChecklistCategoryIdSchema,
  title: z.string().trim().min(1, 'Checklist title is required.').max(100),
  description: z.string().trim().max(240).default(''),
  phase: ChecklistPhaseSchema,
  sourcePlaybookSlug: z.string().min(1).nullable().optional(),
  sourceGuidanceSlug: z.string().min(1).nullable().optional(),
  sourceEventId: z.string().min(1).nullable().optional(),
  sourceIncidentId: z.string().min(1).nullable().optional(),
  sourceReference: z.string().max(160).nullable().optional(),
});

export const ChecklistTaskInputSchema = z.object({
  id: z.string().min(1).optional(),
  checklistId: z.string().min(1),
  title: z.string().trim().min(1, 'Task title is required.').max(160),
  notes: z.string().trim().max(1000).nullable().optional(),
  priority: PrioritySchema.default('normal'),
  phase: ChecklistPhaseSchema.default('prepare'),
  dueOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD deadline format.')
    .nullable()
    .optional(),
});

export { PhaseSchema, PrioritySchema, PlaybookTemplateSchema };

export function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function validateOrThrow<T extends z.ZodTypeAny>(
  schema: T,
  input: unknown,
  context: string,
): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new DatabaseError({
      code: 'DB_VALIDATION_FAILED',
      coreCode: 'PLAYBOOK_INVALID',
      recoverable: true,
      message: firstIssue
        ? `${context}: ${firstIssue.message}`
        : `${context}: invalid input.`,
      cause: result.error,
    });
  }
  return result.data as z.output<T>;
}
