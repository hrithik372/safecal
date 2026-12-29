import { z } from 'zod';
import {
  ActionStateSchema,
  CalendarEventSchema,
  ChecklistCategoryIdSchema,
  ChecklistPhaseSchema,
  HouseholdMemberSchema,
  IncidentStateSchema,
  PhaseSchema,
  PrioritySchema,
  EventCategorySchema,
} from '@safecal/core';
import type { SqliteExecutor } from './adapter';
import { DatabaseError } from './errors';
import {
  NotificationCategorySchema,
  PersistedSettingsSchema,
  SupplyItemInputSchema,
  VaultEntryInputSchema,
} from './validation';
import type { SafecalRepository } from './repository';
import { DEFAULT_CIRCLE_ID, seedDatabaseIfNeeded } from './seed';
import {
  MAX_BACKUP_BYTES,
  containsDangerousJsonKeys,
} from '@/security/securityUtils';

export const BACKUP_FORMAT_ID = 'safecal-local-backup' as const;
export const BACKUP_FORMAT_VERSION = 1 as const;

const BackupIncidentSchema = z.object({
  id: z.string().min(1),
  circleId: z.string().min(1),
  sourcePlaybookId: z.string().nullable(),
  playbookSlug: z.string().nullable(),
  playbookVersion: z.number().int().nullable(),
  title: z.string().min(1),
  category: EventCategorySchema.optional(),
  severity: PrioritySchema.optional(),
  description: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  sourceCalendarEventId: z.string().nullable().optional(),
  state: IncidentStateSchema,
  anchorTimeUtc: z.number().int(),
  timezoneIana: z.string().min(1),
  startedAtUtc: z.number().int().nullable(),
  resolvedAtUtc: z.number().int().nullable(),
  versionClock: z.number().int().nonnegative(),
  updatedAtUtc: z.number().int(),
  deletedAtUtc: z.number().int().nullable(),
});

const BackupIncidentActionSchema = z.object({
  id: z.string().min(1),
  incidentId: z.string().min(1),
  sortOrder: z.number().int().nonnegative(),
  offsetMinutes: z.number().int(),
  dueAtUtc: z.number().int(),
  phase: PhaseSchema,
  priority: PrioritySchema,
  roleTag: z.string().min(1),
  title: z.string().min(1),
  bullets: z.array(z.string()),
  isCritical: z.boolean(),
  escalationAfterMin: z.number().int().nullable(),
  state: ActionStateSchema,
  deferredUntilUtc: z.number().int().nullable(),
  completedAtUtc: z.number().int().nullable(),
  note: z.string().nullable(),
  versionClock: z.number().int().nonnegative(),
  updatedAtUtc: z.number().int(),
});

const BackupChecklistSchema = z.object({
  id: z.string().min(1),
  slug: z.string().nullable(),
  category: ChecklistCategoryIdSchema,
  title: z.string().min(1),
  description: z.string(),
  phase: ChecklistPhaseSchema,
  sourcePlaybookSlug: z.string().nullable(),
  sourceGuidanceSlug: z.string().nullable(),
  sourceEventId: z.string().nullable(),
  sourceIncidentId: z.string().nullable(),
  sourceReference: z.string().nullable(),
  isSystemTemplate: z.boolean(),
  updatedAtUtc: z.number().int(),
});

const BackupChecklistTaskSchema = z.object({
  id: z.string().min(1),
  checklistId: z.string().min(1),
  title: z.string().min(1),
  notes: z.string().nullable(),
  priority: PrioritySchema,
  phase: ChecklistPhaseSchema,
  dueOn: z.string().nullable(),
  isCompleted: z.boolean(),
  completedAtUtc: z.number().int().nullable(),
  sortOrder: z.number().int().nonnegative(),
  updatedAtUtc: z.number().int(),
});

const BackupNotificationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  body: z.string(),
  category: NotificationCategorySchema,
  createdAtUtc: z.number().int(),
  read: z.boolean(),
  deepLinkUri: z.string().min(1),
  isOfficial: z.boolean().optional(),
  sourceName: z.string().nullable().optional(),
});

const BackupGuidanceStateSchema = z.object({
  slug: z.string().min(1),
  isBookmarked: z.boolean(),
  isOfflineSaved: z.boolean(),
  lastViewedAtUtc: z.number().int().nullable(),
});

export const SafecalBackupSchema = z.object({
  format: z.literal(BACKUP_FORMAT_ID),
  version: z.literal(BACKUP_FORMAT_VERSION),
  exportedAtUtc: z.number().int().positive(),
  schemaVersion: z.number().int().positive(),
  data: z.object({
    settings: PersistedSettingsSchema,
    events: z.array(CalendarEventSchema),
    incidents: z.array(BackupIncidentSchema),
    incidentActions: z.array(BackupIncidentActionSchema),
    supplies: z.array(SupplyItemInputSchema.extend({ id: z.string().min(1) })),
    vault: z.array(VaultEntryInputSchema.extend({ id: z.string().min(1), sortOrder: z.number().int().min(0) })),
    notifications: z.array(BackupNotificationSchema),
    guidanceStates: z.array(BackupGuidanceStateSchema),
    checklists: z.array(BackupChecklistSchema),
    checklistTasks: z.array(BackupChecklistTaskSchema),
    householdMembers: z.array(HouseholdMemberSchema),
  }),
});

export type SafecalBackupPayload = z.infer<typeof SafecalBackupSchema>;

export interface BackupSummaryCounts {
  events: number;
  incidents: number;
  supplies: number;
  vaultEntries: number;
  checklists: number;
  checklistTasks: number;
  householdMembers: number;
  notifications: number;
}

export function getBackupCounts(payload: SafecalBackupPayload): BackupSummaryCounts {
  return {
    events: payload.data.events.length,
    incidents: payload.data.incidents.length,
    supplies: payload.data.supplies.length,
    vaultEntries: payload.data.vault.length,
    checklists: payload.data.checklists.length,
    checklistTasks: payload.data.checklistTasks.length,
    householdMembers: payload.data.householdMembers.length,
    notifications: payload.data.notifications.length,
  };
}

/**
 * Builds a complete, readable local JSON backup from the active repository.
 * No backend or cloud transmission occurs.
 */
export function createSafecalBackup(
  repo: SafecalRepository,
  schemaVersion: number,
  nowUtc: number = Date.now(),
): SafecalBackupPayload {
  const snap = repo.loadSnapshot();
  return {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_FORMAT_VERSION,
    exportedAtUtc: nowUtc,
    schemaVersion,
    data: {
      settings: snap.settings,
      events: snap.events,
      incidents: snap.incidents,
      incidentActions: snap.incidentActions,
      supplies: snap.supplies,
      vault: snap.vault,
      notifications: snap.notifications,
      guidanceStates: snap.guidanceStates,
      checklists: snap.checklists,
      checklistTasks: snap.checklistTasks,
      householdMembers: snap.householdMembers,
    },
  };
}

/**
 * Strictly validates raw backup JSON before touching the database.
 */
export function validateSafecalBackup(rawJson: string):
  | { ok: true; payload: SafecalBackupPayload; counts: BackupSummaryCounts }
  | { ok: false; error: string } {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, error: 'Backup content is empty.' };
  }

  if (trimmed.length > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      error: `Backup file exceeds the ${Math.round(MAX_BACKUP_BYTES / (1024 * 1024))} MB safety limit.`,
    };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Ensure the backup text is complete and unmodified.' };
  }

  if (typeof parsedRaw !== 'object' || parsedRaw === null) {
    return { ok: false, error: 'Backup root must be a JSON object.' };
  }

  if (containsDangerousJsonKeys(parsedRaw)) {
    return {
      ok: false,
      error: 'Backup rejected: contains disallowed object prototype keys.',
    };
  }

  const formatField = (parsedRaw as Record<string, unknown>)['format'];
  if (formatField !== BACKUP_FORMAT_ID) {
    return { ok: false, error: 'Unrecognized backup format. Expected a Safecal local backup file.' };
  }

  const versionField = (parsedRaw as Record<string, unknown>)['version'];
  if (versionField !== BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup version (${String(versionField)}). Expected v${BACKUP_FORMAT_VERSION}.`,
    };
  }

  const result = SafecalBackupSchema.safeParse(parsedRaw);
  if (!result.success) {
    const first = result.error.issues[0];
    return {
      ok: false,
      error: first
        ? `Backup validation failed at ${first.path.join('.')}: ${first.message}`
        : 'Backup failed schema validation.',
    };
  }

  // Referential sanity check: incident actions must reference an incident in the backup.
  const incidentIds = new Set(result.data.data.incidents.map((i) => i.id));
  const orphanAction = result.data.data.incidentActions.find(
    (a) => !incidentIds.has(a.incidentId),
  );
  if (orphanAction) {
    return {
      ok: false,
      error: `Backup integrity error: action "${orphanAction.title}" references missing incident "${orphanAction.incidentId}".`,
    };
  }

  // Checklist tasks must reference a checklist in the backup.
  const checklistIds = new Set(result.data.data.checklists.map((c) => c.id));
  const orphanTask = result.data.data.checklistTasks.find(
    (t) => !checklistIds.has(t.checklistId),
  );
  if (orphanTask) {
    return {
      ok: false,
      error: `Backup integrity error: task "${orphanTask.title}" references missing checklist "${orphanTask.checklistId}".`,
    };
  }

  // Reject duplicate primary IDs inside any restored collection to avoid silent overwrites.
  const duplicateCheck = (name: string, ids: string[]): string | null => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) return `Duplicate ${name} ID detected in backup: "${id}".`;
      seen.add(id);
    }
    return null;
  };
  const dupError =
    duplicateCheck('event', result.data.data.events.map((e) => e.id)) ??
    duplicateCheck('incident', result.data.data.incidents.map((i) => i.id)) ??
    duplicateCheck('incident action', result.data.data.incidentActions.map((a) => a.id)) ??
    duplicateCheck('checklist', result.data.data.checklists.map((c) => c.id)) ??
    duplicateCheck('checklist task', result.data.data.checklistTasks.map((t) => t.id)) ??
    duplicateCheck('vault entry', result.data.data.vault.map((v) => v.id)) ??
    duplicateCheck('supply item', result.data.data.supplies.map((s) => s.id)) ??
    duplicateCheck('household member', result.data.data.householdMembers.map((m) => m.id));
  if (dupError) {
    return { ok: false, error: dupError };
  }

  return {
    ok: true,
    payload: result.data,
    counts: getBackupCounts(result.data),
  };
}

/**
 * Restores a validated backup payload inside a single atomic SQLite transaction.
 * If any insert fails, the entire database rolls back to its pre-restore state.
 */
export function restoreSafecalBackup(
  db: SqliteExecutor,
  repo: SafecalRepository,
  payload: SafecalBackupPayload,
  nowUtc: number = Date.now(),
  circleId: string = DEFAULT_CIRCLE_ID,
): BackupSummaryCounts {
  try {
    db.transaction(() => {
      // Ensure default circle, local_settings row & starter playbooks exist first
      seedDatabaseIfNeeded(db, { nowUtc, seedStarterData: false });

      db.exec(`
        DELETE FROM outbox_mutations;
        DELETE FROM scheduled_alarms;
        DELETE FROM notifications;
        DELETE FROM guidance_user_state;
        DELETE FROM checklist_tasks;
        DELETE FROM action_checklists;
        DELETE FROM action_event_log;
        DELETE FROM incident_actions;
        DELETE FROM incidents;
        DELETE FROM calendar_events;
        DELETE FROM supply_items;
        DELETE FROM vault_entries;
        DELETE FROM household_members;
      `);

      repo.updateSettings(payload.data.settings, nowUtc);

      for (const evt of payload.data.events) {
        repo.upsertEvent(evt);
      }

      for (const inc of payload.data.incidents) {
        db.run(
          `INSERT INTO incidents (
            id, circle_id, source_playbook_id, playbook_slug, playbook_version,
            title, category, severity, description, notes, source_calendar_event_id,
            state, anchor_time_utc, timezone_iana, started_at_utc,
            resolved_at_utc, version_clock, updated_at_utc, deleted_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            inc.id,
            circleId,
            inc.sourcePlaybookId,
            inc.playbookSlug,
            inc.playbookVersion,
            inc.title,
            inc.category ?? 'general',
            inc.severity ?? 'high',
            inc.description ?? null,
            inc.notes ?? null,
            inc.sourceCalendarEventId ?? null,
            inc.state,
            inc.anchorTimeUtc,
            inc.timezoneIana,
            inc.startedAtUtc,
            inc.resolvedAtUtc,
            inc.versionClock,
            inc.updatedAtUtc,
            inc.deletedAtUtc,
          ],
        );
      }

      for (const a of payload.data.incidentActions) {
        db.run(
          `INSERT INTO incident_actions (
            id, incident_id, sort_order, offset_minutes, due_at_utc, phase, priority,
            role_tag, title, bullets_json, is_critical, escalation_after_min,
            state, deferred_until_utc, completed_at_utc, note, version_clock, updated_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            a.id,
            a.incidentId,
            a.sortOrder,
            a.offsetMinutes,
            a.dueAtUtc,
            a.phase,
            a.priority,
            a.roleTag,
            a.title,
            JSON.stringify(a.bullets),
            a.isCritical ? 1 : 0,
            a.escalationAfterMin,
            a.state,
            a.deferredUntilUtc,
            a.completedAtUtc,
            a.note,
            a.versionClock,
            a.updatedAtUtc,
          ],
        );
      }

      for (const sup of payload.data.supplies) {
        repo.upsertSupplyItem(sup, nowUtc);
      }

      for (const v of payload.data.vault) {
        repo.upsertVaultEntry(v, nowUtc);
      }

      for (const n of payload.data.notifications) {
        repo.addNotification({
          id: n.id,
          title: n.title,
          body: n.body,
          category: n.category,
          createdAtUtc: n.createdAtUtc,
          read: n.read,
          deepLinkUri: n.deepLinkUri,
          isOfficial: n.isOfficial ?? false,
          sourceName: n.sourceName ?? null,
        });
      }

      for (const g of payload.data.guidanceStates) {
        db.run(
          `INSERT OR REPLACE INTO guidance_user_state (
            slug, is_bookmarked, is_offline_saved, last_viewed_at_utc, updated_at_utc
          ) VALUES (?, ?, ?, ?, ?)`,
          [
            g.slug,
            g.isBookmarked ? 1 : 0,
            g.isOfflineSaved ? 1 : 0,
            g.lastViewedAtUtc,
            nowUtc,
          ],
        );
      }

      for (const cl of payload.data.checklists) {
        db.run(
          `INSERT INTO action_checklists (
            id, circle_id, slug, category, title, description, phase,
            source_playbook_slug, source_guidance_slug, source_event_id,
            source_incident_id, source_reference, is_system_template,
            updated_at_utc, deleted_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [
            cl.id,
            circleId,
            cl.slug,
            cl.category,
            cl.title,
            cl.description,
            cl.phase,
            cl.sourcePlaybookSlug,
            cl.sourceGuidanceSlug,
            cl.sourceEventId,
            cl.sourceIncidentId,
            cl.sourceReference,
            cl.isSystemTemplate ? 1 : 0,
            cl.updatedAtUtc,
          ],
        );
      }

      for (const t of payload.data.checklistTasks) {
        db.run(
          `INSERT INTO checklist_tasks (
            id, checklist_id, title, notes, priority, phase, due_on,
            is_completed, completed_at_utc, sort_order, updated_at_utc, deleted_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [
            t.id,
            t.checklistId,
            t.title,
            t.notes,
            t.priority,
            t.phase,
            t.dueOn,
            t.isCompleted ? 1 : 0,
            t.completedAtUtc,
            t.sortOrder,
            t.updatedAtUtc,
          ],
        );
      }

      for (const m of payload.data.householdMembers) {
        repo.upsertHouseholdMember(m, nowUtc);
      }
    });

    return getBackupCounts(payload);
  } catch (error) {
    throw new DatabaseError({
      code: 'DB_TX_FAILED',
      recoverable: true,
      message: 'Failed to restore backup. Existing local data was kept intact.',
      cause: error,
    });
  }
}
