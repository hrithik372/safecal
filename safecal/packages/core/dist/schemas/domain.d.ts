import { z } from 'zod';
export declare const PhaseSchema: z.ZodEnum<["prepare", "respond", "recover", "expire"]>;
export type Phase = z.infer<typeof PhaseSchema>;
export declare const PrioritySchema: z.ZodEnum<["critical", "high", "normal"]>;
export type Priority = z.infer<typeof PrioritySchema>;
export declare const IncidentStateSchema: z.ZodEnum<["draft", "scheduled", "active", "paused", "recovering", "resolved", "archived"]>;
export type IncidentState = z.infer<typeof IncidentStateSchema>;
export declare const ActionStateSchema: z.ZodEnum<["pending", "claimed", "done", "skipped", "blocked", "deferred"]>;
export type ActionState = z.infer<typeof ActionStateSchema>;
export declare const EventStatusSchema: z.ZodEnum<["pending", "done", "skipped"]>;
export type EventStatus = z.infer<typeof EventStatusSchema>;
export declare const EventCategorySchema: z.ZodEnum<["severe_weather", "flood_rain", "fire_safety", "medical", "power_outage", "personal_safety", "drills", "general"]>;
export type EventCategory = z.infer<typeof EventCategorySchema>;
export declare const EventChecklistItemSchema: z.ZodObject<{
    id: z.ZodString;
    text: z.ZodString;
    done: z.ZodBoolean;
}, "strip", z.ZodTypeAny, {
    done: boolean;
    id: string;
    text: string;
}, {
    done: boolean;
    id: string;
    text: string;
}>;
export type EventChecklistItem = z.infer<typeof EventChecklistItemSchema>;
export declare const PlaybookCategorySchema: z.ZodEnum<["weather", "utility", "home_safety", "natural_hazard", "medical", "preparedness"]>;
export type PlaybookCategory = z.infer<typeof PlaybookCategorySchema>;
export declare const DisclaimerLevelSchema: z.ZodEnum<["standard", "high", "critical"]>;
export type DisclaimerLevel = z.infer<typeof DisclaimerLevelSchema>;
export declare const PlaybookStepSchema: z.ZodObject<{
    order: z.ZodNumber;
    offsetMinutes: z.ZodNumber;
    phase: z.ZodEnum<["prepare", "respond", "recover", "expire"]>;
    priority: z.ZodEnum<["critical", "high", "normal"]>;
    roleTag: z.ZodString;
    title: z.ZodString;
    bullets: z.ZodArray<z.ZodString, "many">;
    isCritical: z.ZodBoolean;
    escalationAfterMin: z.ZodNullable<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    order: number;
    offsetMinutes: number;
    phase: "prepare" | "respond" | "recover" | "expire";
    priority: "critical" | "high" | "normal";
    roleTag: string;
    title: string;
    bullets: string[];
    isCritical: boolean;
    escalationAfterMin: number | null;
}, {
    order: number;
    offsetMinutes: number;
    phase: "prepare" | "respond" | "recover" | "expire";
    priority: "critical" | "high" | "normal";
    roleTag: string;
    title: string;
    bullets: string[];
    isCritical: boolean;
    escalationAfterMin: number | null;
}>;
export type PlaybookStep = z.infer<typeof PlaybookStepSchema>;
export declare const PlaybookTemplateSchema: z.ZodObject<{
    slug: z.ZodString;
    version: z.ZodNumber;
    category: z.ZodEnum<["weather", "utility", "home_safety", "natural_hazard", "medical", "preparedness"]>;
    title: z.ZodString;
    anchorLabel: z.ZodString;
    defaultMode: z.ZodEnum<["immediate", "scheduled"]>;
    reviewDate: z.ZodString;
    disclaimerLevel: z.ZodEnum<["standard", "high", "critical"]>;
    steps: z.ZodArray<z.ZodObject<{
        order: z.ZodNumber;
        offsetMinutes: z.ZodNumber;
        phase: z.ZodEnum<["prepare", "respond", "recover", "expire"]>;
        priority: z.ZodEnum<["critical", "high", "normal"]>;
        roleTag: z.ZodString;
        title: z.ZodString;
        bullets: z.ZodArray<z.ZodString, "many">;
        isCritical: z.ZodBoolean;
        escalationAfterMin: z.ZodNullable<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        order: number;
        offsetMinutes: number;
        phase: "prepare" | "respond" | "recover" | "expire";
        priority: "critical" | "high" | "normal";
        roleTag: string;
        title: string;
        bullets: string[];
        isCritical: boolean;
        escalationAfterMin: number | null;
    }, {
        order: number;
        offsetMinutes: number;
        phase: "prepare" | "respond" | "recover" | "expire";
        priority: "critical" | "high" | "normal";
        roleTag: string;
        title: string;
        bullets: string[];
        isCritical: boolean;
        escalationAfterMin: number | null;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    title: string;
    slug: string;
    version: number;
    category: "medical" | "weather" | "utility" | "home_safety" | "natural_hazard" | "preparedness";
    anchorLabel: string;
    defaultMode: "scheduled" | "immediate";
    reviewDate: string;
    disclaimerLevel: "critical" | "high" | "standard";
    steps: {
        order: number;
        offsetMinutes: number;
        phase: "prepare" | "respond" | "recover" | "expire";
        priority: "critical" | "high" | "normal";
        roleTag: string;
        title: string;
        bullets: string[];
        isCritical: boolean;
        escalationAfterMin: number | null;
    }[];
}, {
    title: string;
    slug: string;
    version: number;
    category: "medical" | "weather" | "utility" | "home_safety" | "natural_hazard" | "preparedness";
    anchorLabel: string;
    defaultMode: "scheduled" | "immediate";
    reviewDate: string;
    disclaimerLevel: "critical" | "high" | "standard";
    steps: {
        order: number;
        offsetMinutes: number;
        phase: "prepare" | "respond" | "recover" | "expire";
        priority: "critical" | "high" | "normal";
        roleTag: string;
        title: string;
        bullets: string[];
        isCritical: boolean;
        escalationAfterMin: number | null;
    }[];
}>;
export type PlaybookTemplate = z.infer<typeof PlaybookTemplateSchema>;
export declare const CalendarEventSchema: z.ZodObject<{
    id: z.ZodString;
    circleId: z.ZodString;
    title: z.ZodString;
    notes: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    category: z.ZodDefault<z.ZodEnum<["severe_weather", "flood_rain", "fire_safety", "medical", "power_outage", "personal_safety", "drills", "general"]>>;
    phase: z.ZodEnum<["prepare", "respond", "recover", "expire"]>;
    priority: z.ZodEnum<["critical", "high", "normal"]>;
    startAtUtc: z.ZodNumber;
    endAtUtc: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    timezoneIana: z.ZodString;
    isAllDay: z.ZodDefault<z.ZodBoolean>;
    rrule: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    status: z.ZodDefault<z.ZodEnum<["pending", "done", "skipped"]>>;
    completedAtUtc: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    sourceSupplyId: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    sourceIncidentId: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    reminderOffsetsMin: z.ZodDefault<z.ZodArray<z.ZodNumber, "many">>;
    checklist: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        text: z.ZodString;
        done: z.ZodBoolean;
    }, "strip", z.ZodTypeAny, {
        done: boolean;
        id: string;
        text: string;
    }, {
        done: boolean;
        id: string;
        text: string;
    }>, "many">>;
    versionClock: z.ZodDefault<z.ZodNumber>;
    updatedAtUtc: z.ZodNumber;
    deletedAtUtc: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    status: "pending" | "done" | "skipped";
    id: string;
    phase: "prepare" | "respond" | "recover" | "expire";
    priority: "critical" | "high" | "normal";
    title: string;
    category: "severe_weather" | "flood_rain" | "fire_safety" | "medical" | "power_outage" | "personal_safety" | "drills" | "general";
    circleId: string;
    notes: string | null;
    startAtUtc: number;
    endAtUtc: number | null;
    timezoneIana: string;
    isAllDay: boolean;
    rrule: string | null;
    completedAtUtc: number | null;
    sourceSupplyId: string | null;
    sourceIncidentId: string | null;
    reminderOffsetsMin: number[];
    checklist: {
        done: boolean;
        id: string;
        text: string;
    }[];
    versionClock: number;
    updatedAtUtc: number;
    deletedAtUtc: number | null;
}, {
    id: string;
    phase: "prepare" | "respond" | "recover" | "expire";
    priority: "critical" | "high" | "normal";
    title: string;
    circleId: string;
    startAtUtc: number;
    timezoneIana: string;
    updatedAtUtc: number;
    status?: "pending" | "done" | "skipped" | undefined;
    category?: "severe_weather" | "flood_rain" | "fire_safety" | "medical" | "power_outage" | "personal_safety" | "drills" | "general" | undefined;
    notes?: string | null | undefined;
    endAtUtc?: number | null | undefined;
    isAllDay?: boolean | undefined;
    rrule?: string | null | undefined;
    completedAtUtc?: number | null | undefined;
    sourceSupplyId?: string | null | undefined;
    sourceIncidentId?: string | null | undefined;
    reminderOffsetsMin?: number[] | undefined;
    checklist?: {
        done: boolean;
        id: string;
        text: string;
    }[] | undefined;
    versionClock?: number | undefined;
    deletedAtUtc?: number | null | undefined;
}>;
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;
export declare const PreparednessGoalSchema: z.ZodEnum<["essential", "balanced", "comprehensive"]>;
export type PreparednessGoal = z.infer<typeof PreparednessGoalSchema>;
export declare const HouseholdMemberSchema: z.ZodObject<{
    id: z.ZodString;
    fullName: z.ZodString;
    relationship: z.ZodString;
    phone: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    email: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    notes: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    isDependent: z.ZodDefault<z.ZodBoolean>;
    sortOrder: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    id: string;
    notes: string | null;
    fullName: string;
    relationship: string;
    phone: string | null;
    email: string | null;
    isDependent: boolean;
    sortOrder: number;
}, {
    id: string;
    fullName: string;
    relationship: string;
    notes?: string | null | undefined;
    phone?: string | null | undefined;
    email?: string | null | undefined;
    isDependent?: boolean | undefined;
    sortOrder?: number | undefined;
}>;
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
export type ActionLogEventType = 'created' | 'claimed' | 'done' | 'skipped' | 'blocked' | 'deferred' | 'reopened' | 'note';
export interface ActionEventLog {
    id: string;
    opId: string;
    incidentActionId: string;
    actorId: string | null;
    eventType: ActionLogEventType;
    payload: Record<string, unknown> | null;
    occurredAtUtc: number;
}
export type SafecalErrorCode = 'DB_KEY_UNAVAILABLE' | 'DB_MIGRATION_FAILED' | 'ALARM_PERMISSION_DENIED' | 'ALARM_CAP_CONSOLIDATED' | 'PLAYBOOK_INVALID' | 'ICS_EXPORT_FAILED' | 'PDF_EXPORT_FAILED' | 'VAULT_LOCKED';
