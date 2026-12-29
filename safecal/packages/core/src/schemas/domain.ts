import { z } from 'zod';

export const PhaseSchema = z.enum(['prepare', 'respond', 'recover', 'expire']);
export type Phase = z.infer<typeof PhaseSchema>;

export const PrioritySchema = z.enum(['critical', 'high', 'normal']);
export type Priority = z.infer<typeof PrioritySchema>;

export const IncidentStateSchema = z.enum([
  'draft',
  'scheduled',
  'active',
  'paused',
  'recovering',
  'resolved',
  'archived',
]);
export type IncidentState = z.infer<typeof IncidentStateSchema>;

export const ActionStateSchema = z.enum([
  'pending',
  'claimed',
  'done',
  'skipped',
  'blocked',
  'deferred',
]);
export type ActionState = z.infer<typeof ActionStateSchema>;

export const EventStatusSchema = z.enum(['pending', 'done', 'skipped']);
export type EventStatus = z.infer<typeof EventStatusSchema>;

export const EventCategorySchema = z.enum([
  'severe_weather',
  'flood_rain',
  'fire_safety',
  'medical',
  'power_outage',
  'personal_safety',
  'drills',
  'general',
]);
export type EventCategory = z.infer<typeof EventCategorySchema>;

export const EventChecklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(200),
  done: z.boolean(),
});
export type EventChecklistItem = z.infer<typeof EventChecklistItemSchema>;

export const PlaybookCategorySchema = z.enum([
  'weather',
  'utility',
  'home_safety',
  'natural_hazard',
  'medical',
  'preparedness',
]);
export type PlaybookCategory = z.infer<typeof PlaybookCategorySchema>;

export const DisclaimerLevelSchema = z.enum(['standard', 'high', 'critical']);
export type DisclaimerLevel = z.infer<typeof DisclaimerLevelSchema>;

export const PlaybookStepSchema = z.object({
  order: z.number().int().positive(),
  offsetMinutes: z.number().int(),
  phase: PhaseSchema,
  priority: PrioritySchema,
  roleTag: z.string().min(1),
  title: z.string().min(1).max(120),
  bullets: z.array(z.string().min(1).max(180)).min(1).max(3),
  isCritical: z.boolean(),
  escalationAfterMin: z.number().int().positive().nullable(),
});
export type PlaybookStep = z.infer<typeof PlaybookStepSchema>;

export const PlaybookTemplateSchema = z.object({
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  version: z.number().int().positive(),
  category: PlaybookCategorySchema,
  title: z.string().min(1).max(80),
  anchorLabel: z.string().min(1).max(60),
  defaultMode: z.enum(['immediate', 'scheduled']),
  reviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  disclaimerLevel: DisclaimerLevelSchema,
  steps: z.array(PlaybookStepSchema).min(1),
});
export type PlaybookTemplate = z.infer<typeof PlaybookTemplateSchema>;

export const CalendarEventSchema = z.object({
  id: z.string().min(1),
  circleId: z.string().min(1),
  title: z.string().min(1).max(160),
  notes: z.string().nullable().default(null),
  category: EventCategorySchema.default('general'),
  phase: PhaseSchema,
  priority: PrioritySchema,
  startAtUtc: z.number().int(),
  endAtUtc: z.number().int().nullable().default(null),
  timezoneIana: z.string().min(1),
  isAllDay: z.boolean().default(false),
  rrule: z.string().nullable().default(null),
  status: EventStatusSchema.default('pending'),
  completedAtUtc: z.number().int().nullable().default(null),
  sourceSupplyId: z.string().nullable().default(null),
  sourceIncidentId: z.string().nullable().default(null),
  reminderOffsetsMin: z.array(z.number().int().nonnegative()).default([]),
  checklist: z.array(EventChecklistItemSchema).default([]),
  versionClock: z.number().int().nonnegative().default(1),
  updatedAtUtc: z.number().int(),
  deletedAtUtc: z.number().int().nullable().default(null),
});
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;

export const PreparednessGoalSchema = z.enum([
  'essential',
  'balanced',
  'comprehensive',
]);
export type PreparednessGoal = z.infer<typeof PreparednessGoalSchema>;

export const HouseholdMemberSchema = z.object({
  id: z.string().min(1),
  fullName: z.string().min(1).max(120),
  relationship: z.string().min(1).max(80),
  phone: z.string().max(40).nullable().default(null),
  email: z.string().email().max(120).nullable().default(null),
  notes: z.string().max(1000).nullable().default(null),
  isDependent: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});
export type HouseholdMember = z.infer<typeof HouseholdMemberSchema>;

export interface Incident {
  id: string;
  circleId: string;
  sourcePlaybookId: string | null;
  playbookSlug: string | null;
  playbookVersion: number | null;
  title: string;
  category?: EventCategory;
  severity?: Priority;
  description?: string | null;
  notes?: string | null;
  sourceCalendarEventId?: string | null;
  state: IncidentState;
  anchorTimeUtc: number;
  timezoneIana: string;
  startedAtUtc: number | null;
  resolvedAtUtc: number | null;
  versionClock: number;
  updatedAtUtc: number;
  deletedAtUtc: number | null;
}

export interface IncidentAction {
  id: string;
  incidentId: string;
  sortOrder: number;
  offsetMinutes: number;
  dueAtUtc: number;
  phase: Phase;
  priority: Priority;
  roleTag: string;
  title: string;
  bullets: string[];
  isCritical: boolean;
  escalationAfterMin: number | null;
  state: ActionState;
  deferredUntilUtc: number | null;
  completedAtUtc: number | null;
  note: string | null;
  versionClock: number;
  updatedAtUtc: number;
}

export type ActionLogEventType =
  | 'created'
  | 'claimed'
  | 'done'
  | 'skipped'
  | 'blocked'
  | 'deferred'
  | 'reopened'
  | 'note';

export interface ActionEventLog {
  id: string;
  opId: string;
  incidentActionId: string;
  actorId: string | null;
  eventType: ActionLogEventType;
  payload: Record<string, unknown> | null;
  occurredAtUtc: number;
}

export type SafecalErrorCode =
  | 'DB_KEY_UNAVAILABLE'
  | 'DB_MIGRATION_FAILED'
  | 'ALARM_PERMISSION_DENIED'
  | 'ALARM_CAP_CONSOLIDATED'
  | 'PLAYBOOK_INVALID'
  | 'ICS_EXPORT_FAILED'
  | 'PDF_EXPORT_FAILED'
  | 'VAULT_LOCKED';
