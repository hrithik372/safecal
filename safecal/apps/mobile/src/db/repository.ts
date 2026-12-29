import {
  buildChecklistTasksFromPlaybook,
  hasDuplicateContactPhone,
  hasDuplicateTaskTitle,
  instantiatePlaybook,
  transitionIncidentState,
  type ActionEventLog,
  type ActionLogEventType,
  type ActionState,
  type CalendarEvent,
  type ChecklistCategoryId,
  type ChecklistPhase,
  type ContactCategory,
  type EmergencyContact,
  type EventCategory,
  type EventChecklistItem,
  type EventStatus,
  type HouseholdMember,
  type Incident,
  type IncidentAction,
  type IncidentState,
  type Phase,
  type PlaybookTemplate,
  type PreparednessGoal,
  type Priority,
  type RankedAlarm,
  type RegionalResource,
  type RegionalResourceCategory,
  type ResourceVerificationStatus,
} from '@safecal/core';
import type { SqliteExecutor } from './adapter';
import { DatabaseError } from './errors';
import { DEFAULT_CIRCLE_ID, DEFAULT_SETTINGS_ID, seedDatabaseIfNeeded } from './seed';
import {
  ChecklistCreateSchema,
  ChecklistTaskInputSchema,
  CustomIncidentCreateSchema,
  EmergencyContactInputSchema,
  EventUpsertSchema,
  HouseholdMemberInputSchema,
  IncidentActionCreateSchema,
  IncidentActionUpdateSchema,
  IncidentDetailsUpdateSchema,
  NotificationInputSchema,
  PersistedSettingsSchema,
  PlaybookTemplateSchema,
  SupplyItemInputSchema,
  VaultEntryInputSchema,
  VaultPayloadSchema,
  parseJsonSafe,
  validateOrThrow,
  type PersistedSettings,
} from './validation';

export type VaultKind = 'contact' | 'rally_point' | 'utility' | 'medical' | 'policy';

export interface PersistedSupplyItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit?: string | null;
  expiresOn: string;
  leadTimeDays: number;
  locationNote: string;
  renewalEventId?: string | null;
}

export interface PersistedVaultEntry {
  id: string;
  kind: VaultKind;
  title: string;
  subtitle: string;
  detail: string;
  phone?: string;
  email?: string;
  relationship?: string;
  contactCategory?: ContactCategory;
  isFavorite?: boolean;
  photoLocalUri?: string | null;
  isLocked: boolean;
  sortOrder: number;
}

export interface PersistedNotification {
  id: string;
  title: string;
  body: string;
  category: 'critical' | 'expiring' | 'digest';
  createdAtUtc: number;
  read: boolean;
  deepLinkUri: string;
  isOfficial?: boolean;
  sourceName?: string | null;
}

export interface PersistedGuidanceState {
  slug: string;
  isBookmarked: boolean;
  isOfflineSaved: boolean;
  lastViewedAtUtc: number | null;
}

export interface PersistedChecklist {
  id: string;
  slug: string | null;
  category: ChecklistCategoryId;
  title: string;
  description: string;
  phase: ChecklistPhase;
  sourcePlaybookSlug: string | null;
  sourceGuidanceSlug: string | null;
  sourceEventId: string | null;
  sourceIncidentId: string | null;
  sourceReference: string | null;
  isSystemTemplate: boolean;
  updatedAtUtc: number;
}

export interface PersistedChecklistTask {
  id: string;
  checklistId: string;
  title: string;
  notes: string | null;
  priority: Priority;
  phase: ChecklistPhase;
  dueOn: string | null;
  isCompleted: boolean;
  completedAtUtc: number | null;
  sortOrder: number;
  updatedAtUtc: number;
}

export interface DatabaseSnapshot {
  settings: PersistedSettings;
  events: CalendarEvent[];
  playbooks: PlaybookTemplate[];
  incidents: Incident[];
  incidentActions: IncidentAction[];
  supplies: PersistedSupplyItem[];
  vault: PersistedVaultEntry[];
  notifications: PersistedNotification[];
  guidanceStates: PersistedGuidanceState[];
  checklists: PersistedChecklist[];
  checklistTasks: PersistedChecklistTask[];
  householdMembers: HouseholdMember[];
  regionalResources: Array<RegionalResource & { cachedAtUtc: number }>;
}

export interface IntegrityCheckResult {
  ok: boolean;
  detail: string;
  schemaVersion: number;
}

let idSeq = 0;
function makeId(prefix = 'sc'): string {
  idSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSeq}`;
}

function mapActionStateToLogType(state: ActionState): ActionLogEventType {
  switch (state) {
    case 'claimed':
      return 'claimed';
    case 'done':
      return 'done';
    case 'skipped':
      return 'skipped';
    case 'blocked':
      return 'blocked';
    case 'deferred':
      return 'deferred';
    default:
      return 'reopened';
  }
}

export function createSafecalRepository(
  db: SqliteExecutor,
  circleId: string = DEFAULT_CIRCLE_ID,
) {
  function enqueueOutbox(
    entityType: string,
    entityId: string,
    operation: 'upsert' | 'delete' | 'append_log',
    payload: unknown,
    nowUtc: number,
  ): void {
    db.run(
      `INSERT INTO outbox_mutations (op_id, entity_type, entity_id, operation, payload_json, created_at_utc, retry_count, last_error)
       VALUES (?, ?, ?, ?, ?, ?, 0, NULL)`,
      [makeId('op'), entityType, entityId, operation, JSON.stringify(payload), nowUtc],
    );
  }

  // ── Settings, Profile & Notification Preferences ─────────────────────────
  function getSettings(): PersistedSettings {
    const row = db.getFirst<Record<string, unknown>>(
      `SELECT * FROM local_settings WHERE id = ?`,
      [DEFAULT_SETTINGS_ID],
    );
    if (!row) {
      throw new DatabaseError({
        code: 'DB_NOT_FOUND',
        message: 'Local settings record is missing.',
      });
    }
    return validateOrThrow(
      PersistedSettingsSchema,
      {
        themeMode: String(row['theme_mode'] ?? 'system'),
        incidentLightOverride: Number(row['incident_light_override'] ?? 0) === 1,
        regionCode: String(row['region_code'] ?? 'US'),
        isGuest: Number(row['is_guest'] ?? 1) === 1,
        biometricVaultLock: Number(row['biometric_vault_lock'] ?? 0) === 1,
        onboardingDone: Number(row['onboarding_done'] ?? 0) === 1,
        lastAlarmReconcileUtc:
          row['last_alarm_reconcile_utc'] == null
            ? null
            : Number(row['last_alarm_reconcile_utc']),
        displayName: String(row['display_name'] ?? 'Household Guest'),
        email: row['email'] == null ? null : String(row['email']),
        householdType: String(row['household_type'] ?? 'family'),
        selectedHazards: parseJsonSafe<string[]>(
          String(row['selected_hazards_json'] ?? '[]'),
          [],
        ),
        notificationsEnabled: Number(row['notifications_enabled'] ?? 1) === 1,
        wakeLockEnabled: Number(row['wake_lock_enabled'] ?? 1) === 1,
        digestDayOfWeek: Number(row['digest_day_of_week'] ?? 6),
        digestHourLocal: Number(row['digest_hour_local'] ?? 10),
        quietHoursStart:
          row['quiet_hours_start'] == null ? null : String(row['quiet_hours_start']),
        quietHoursEnd:
          row['quiet_hours_end'] == null ? null : String(row['quiet_hours_end']),
        notifCalendarEnabled: Number(row['notif_calendar_enabled'] ?? 1) === 1,
        notifChecklistEnabled: Number(row['notif_checklist_enabled'] ?? 1) === 1,
        notifPreparationEnabled: Number(row['notif_preparation_enabled'] ?? 1) === 1,
        notifIncidentEnabled: Number(row['notif_incident_enabled'] ?? 1) === 1,
        notifSoundEnabled: Number(row['notif_sound_enabled'] ?? 1) === 1,
        notifVibrationEnabled: Number(row['notif_vibration_enabled'] ?? 1) === 1,
        defaultReminderMin: Number(row['default_reminder_min'] ?? 60),
        avatarPreset: String(row['avatar_preset'] ?? 'shield'),
        phone: row['phone'] == null ? null : String(row['phone']),
        countryCode: String(row['country_code'] ?? row['region_code'] ?? 'US'),
        preferredLanguage: String(row['preferred_language'] ?? 'en'),
        preferredCategories: parseJsonSafe<EventCategory[]>(
          String(row['preferred_categories_json'] ?? '[]'),
          [],
        ),
        preparednessGoal: String(row['preparedness_goal'] ?? 'balanced') as PreparednessGoal,
        lastExportPreview:
          row['last_export_preview'] == null ? null : String(row['last_export_preview']),
        updatedAtUtc: Number(row['updated_at_utc'] ?? 0),
      },
      'Settings',
    );
  }

  function updateSettings(patch: Partial<PersistedSettings>, nowUtc: number = Date.now()): PersistedSettings {
    const current = getSettings();
    const merged = validateOrThrow(
      PersistedSettingsSchema,
      { ...current, ...patch, updatedAtUtc: nowUtc },
      'Settings update',
    );

    db.run(
      `UPDATE local_settings SET
        theme_mode = ?,
        incident_light_override = ?,
        region_code = ?,
        is_guest = ?,
        biometric_vault_lock = ?,
        onboarding_done = ?,
        last_alarm_reconcile_utc = ?,
        display_name = ?,
        email = ?,
        household_type = ?,
        selected_hazards_json = ?,
        notifications_enabled = ?,
        wake_lock_enabled = ?,
        digest_day_of_week = ?,
        digest_hour_local = ?,
        quiet_hours_start = ?,
        quiet_hours_end = ?,
        notif_calendar_enabled = ?,
        notif_checklist_enabled = ?,
        notif_preparation_enabled = ?,
        notif_incident_enabled = ?,
        notif_sound_enabled = ?,
        notif_vibration_enabled = ?,
        default_reminder_min = ?,
        avatar_preset = ?,
        phone = ?,
        country_code = ?,
        preferred_language = ?,
        preferred_categories_json = ?,
        preparedness_goal = ?,
        last_export_preview = ?,
        updated_at_utc = ?
       WHERE id = ?`,
      [
        merged.themeMode,
        merged.incidentLightOverride ? 1 : 0,
        merged.regionCode,
        merged.isGuest ? 1 : 0,
        merged.biometricVaultLock ? 1 : 0,
        merged.onboardingDone ? 1 : 0,
        merged.lastAlarmReconcileUtc,
        merged.displayName,
        merged.email,
        merged.householdType,
        JSON.stringify(merged.selectedHazards),
        merged.notificationsEnabled ? 1 : 0,
        merged.wakeLockEnabled ? 1 : 0,
        merged.digestDayOfWeek,
        merged.digestHourLocal,
        merged.quietHoursStart,
        merged.quietHoursEnd,
        merged.notifCalendarEnabled ? 1 : 0,
        merged.notifChecklistEnabled ? 1 : 0,
        merged.notifPreparationEnabled ? 1 : 0,
        merged.notifIncidentEnabled ? 1 : 0,
        merged.notifSoundEnabled ? 1 : 0,
        merged.notifVibrationEnabled ? 1 : 0,
        merged.defaultReminderMin,
        merged.avatarPreset,
        merged.phone,
        merged.countryCode,
        merged.preferredLanguage,
        JSON.stringify(merged.preferredCategories),
        merged.preparednessGoal,
        merged.lastExportPreview,
        merged.updatedAtUtc,
        DEFAULT_SETTINGS_ID,
      ],
    );
    return merged;
  }

  // ── Calendar Events ──────────────────────────────────────────────────────
  function mapEventRow(row: Record<string, unknown>): CalendarEvent {
    return {
      id: String(row['id']),
      circleId: String(row['circle_id']),
      title: String(row['title']),
      notes: row['notes'] == null ? null : String(row['notes']),
      category: String(row['category'] ?? 'general') as EventCategory,
      phase: String(row['phase']) as Phase,
      priority: String(row['priority']) as Priority,
      startAtUtc: Number(row['start_at_utc']),
      endAtUtc: row['end_at_utc'] == null ? null : Number(row['end_at_utc']),
      timezoneIana: String(row['timezone_iana']),
      isAllDay: Number(row['is_all_day'] ?? 0) === 1,
      rrule: row['rrule'] == null ? null : String(row['rrule']),
      status: String(row['status']) as EventStatus,
      completedAtUtc:
        row['completed_at_utc'] == null ? null : Number(row['completed_at_utc']),
      sourceSupplyId:
        row['source_supply_id'] == null ? null : String(row['source_supply_id']),
      sourceIncidentId:
        row['source_incident_id'] == null ? null : String(row['source_incident_id']),
      reminderOffsetsMin: parseJsonSafe<number[]>(
        String(row['reminder_offsets_json'] ?? '[]'),
        [],
      ),
      checklist: parseJsonSafe<EventChecklistItem[]>(
        String(row['checklist_json'] ?? '[]'),
        [],
      ),
      versionClock: Number(row['version_clock'] ?? 1),
      updatedAtUtc: Number(row['updated_at_utc']),
      deletedAtUtc:
        row['deleted_at_utc'] == null ? null : Number(row['deleted_at_utc']),
    };
  }

  function listEvents(includeDeleted = false): CalendarEvent[] {
    const sql = includeDeleted
      ? `SELECT * FROM calendar_events WHERE circle_id = ? ORDER BY start_at_utc ASC`
      : `SELECT * FROM calendar_events WHERE circle_id = ? AND deleted_at_utc IS NULL ORDER BY start_at_utc ASC`;
    return db.getAll<Record<string, unknown>>(sql, [circleId]).map(mapEventRow);
  }

  function getEventById(eventId: string): CalendarEvent | null {
    const row = db.getFirst<Record<string, unknown>>(
      `SELECT * FROM calendar_events WHERE id = ?`,
      [eventId],
    );
    return row ? mapEventRow(row) : null;
  }

  function upsertEvent(event: CalendarEvent): CalendarEvent {
    const validated = validateOrThrow(EventUpsertSchema, event, 'Calendar event');
    return db.transaction(() => {
      db.run(
        `INSERT INTO calendar_events (
          id, circle_id, title, notes, category, phase, priority, start_at_utc, end_at_utc,
          timezone_iana, is_all_day, rrule, status, completed_at_utc,
          source_supply_id, source_incident_id, reminder_offsets_json, checklist_json,
          version_clock, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          notes = excluded.notes,
          category = excluded.category,
          phase = excluded.phase,
          priority = excluded.priority,
          start_at_utc = excluded.start_at_utc,
          end_at_utc = excluded.end_at_utc,
          timezone_iana = excluded.timezone_iana,
          is_all_day = excluded.is_all_day,
          rrule = excluded.rrule,
          status = excluded.status,
          completed_at_utc = excluded.completed_at_utc,
          source_supply_id = excluded.source_supply_id,
          source_incident_id = excluded.source_incident_id,
          reminder_offsets_json = excluded.reminder_offsets_json,
          checklist_json = excluded.checklist_json,
          version_clock = excluded.version_clock,
          updated_at_utc = excluded.updated_at_utc,
          deleted_at_utc = excluded.deleted_at_utc`,
        [
          validated.id,
          validated.circleId,
          validated.title,
          validated.notes,
          validated.category,
          validated.phase,
          validated.priority,
          validated.startAtUtc,
          validated.endAtUtc,
          validated.timezoneIana,
          validated.isAllDay ? 1 : 0,
          validated.rrule,
          validated.status,
          validated.completedAtUtc,
          validated.sourceSupplyId,
          validated.sourceIncidentId,
          JSON.stringify(validated.reminderOffsetsMin),
          JSON.stringify(validated.checklist),
          validated.versionClock,
          validated.updatedAtUtc,
          validated.deletedAtUtc,
        ],
      );
      enqueueOutbox('calendar_event', validated.id, 'upsert', validated, validated.updatedAtUtc);
      return validated;
    });
  }

  function setEventStatus(
    eventId: string,
    status: EventStatus,
    nowUtc: number = Date.now(),
  ): CalendarEvent {
    const existing = getEventById(eventId);
    if (!existing) {
      throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Calendar event not found.' });
    }
    return upsertEvent({
      ...existing,
      status,
      completedAtUtc: status === 'done' ? nowUtc : null,
      versionClock: existing.versionClock + 1,
      updatedAtUtc: nowUtc,
    });
  }

  function softDeleteEvent(eventId: string, nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.run(
        `UPDATE calendar_events SET deleted_at_utc = ?, updated_at_utc = ?, version_clock = version_clock + 1 WHERE id = ?`,
        [nowUtc, nowUtc, eventId],
      );
      enqueueOutbox('calendar_event', eventId, 'delete', { deletedAtUtc: nowUtc }, nowUtc);
    });
  }

  function restoreEvent(eventId: string, nowUtc: number = Date.now()): CalendarEvent | null {
    db.run(
      `UPDATE calendar_events SET deleted_at_utc = NULL, updated_at_utc = ?, version_clock = version_clock + 1 WHERE id = ?`,
      [nowUtc, eventId],
    );
    return getEventById(eventId);
  }

  // ── Playbooks & Saved Guidance ───────────────────────────────────────────
  function listPlaybooks(): PlaybookTemplate[] {
    const playbookRows = db.getAll<Record<string, unknown>>(
      `SELECT * FROM playbooks WHERE deleted_at_utc IS NULL ORDER BY is_system_template DESC, title ASC`,
    );
    return playbookRows.map((row) => {
      const stepsRows = db.getAll<Record<string, unknown>>(
        `SELECT * FROM playbook_steps WHERE playbook_id = ? ORDER BY sort_order ASC`,
        [String(row['id'])],
      );
      return {
        slug: String(row['slug']),
        version: Number(row['version']),
        category: String(row['category']) as PlaybookTemplate['category'],
        title: String(row['title']),
        anchorLabel: String(row['anchor_label']),
        defaultMode: String(row['default_mode']) as PlaybookTemplate['defaultMode'],
        disclaimerLevel: String(row['disclaimer_level']) as PlaybookTemplate['disclaimerLevel'],
        reviewDate: String(row['review_date']),
        steps: stepsRows.map((s) => ({
          order: Number(s['sort_order']),
          offsetMinutes: Number(s['offset_minutes']),
          phase: String(s['phase']) as Phase,
          priority: String(s['priority']) as Priority,
          roleTag: String(s['role_tag']),
          title: String(s['title']),
          bullets: parseJsonSafe<string[]>(String(s['bullets_json']), []),
          isCritical: Number(s['is_critical']) === 1,
          escalationAfterMin:
            s['escalation_after_min'] == null ? null : Number(s['escalation_after_min']),
        })),
      };
    });
  }

  function getPlaybookBySlug(slug: string): PlaybookTemplate | null {
    const all = listPlaybooks().filter((p) => p.slug === slug);
    all.sort((a, b) => b.version - a.version);
    return all[0] ?? null;
  }

  function upsertPlaybook(
    template: PlaybookTemplate,
    isSystemTemplate = false,
    nowUtc: number = Date.now(),
  ): PlaybookTemplate {
    const validated = validateOrThrow(PlaybookTemplateSchema, template, 'Playbook');
    const playbookId = isSystemTemplate
      ? `tpl:${validated.slug}:v${validated.version}`
      : `usr:${validated.slug}:v${validated.version}`;

    return db.transaction(() => {
      db.run(
        `INSERT INTO playbooks (
          id, circle_id, slug, version, category, title, anchor_label,
          default_mode, disclaimer_level, review_date, is_system_template,
          updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
        ON CONFLICT(slug, version) DO UPDATE SET
          title = excluded.title,
          category = excluded.category,
          anchor_label = excluded.anchor_label,
          default_mode = excluded.default_mode,
          disclaimer_level = excluded.disclaimer_level,
          review_date = excluded.review_date,
          updated_at_utc = excluded.updated_at_utc,
          deleted_at_utc = NULL`,
        [
          playbookId,
          isSystemTemplate ? null : circleId,
          validated.slug,
          validated.version,
          validated.category,
          validated.title,
          validated.anchorLabel,
          validated.defaultMode,
          validated.disclaimerLevel,
          validated.reviewDate,
          isSystemTemplate ? 1 : 0,
          nowUtc,
        ],
      );

      const stored = db.getFirst<{ id: string }>(
        `SELECT id FROM playbooks WHERE slug = ? AND version = ?`,
        [validated.slug, validated.version],
      );
      const effectiveId = stored?.id ?? playbookId;

      db.run(`DELETE FROM playbook_steps WHERE playbook_id = ?`, [effectiveId]);
      for (const step of validated.steps) {
        db.run(
          `INSERT INTO playbook_steps (
            id, playbook_id, sort_order, offset_minutes, phase, priority,
            role_tag, title, bullets_json, is_critical, escalation_after_min
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `${effectiveId}:step:${step.order}`,
            effectiveId,
            step.order,
            step.offsetMinutes,
            step.phase,
            step.priority,
            step.roleTag,
            step.title,
            JSON.stringify(step.bullets),
            step.isCritical ? 1 : 0,
            step.escalationAfterMin,
          ],
        );
      }
      return validated;
    });
  }

  // ── Incidents, Actions & Append-Only Event Log ───────────────────────────
  function mapIncidentRow(row: Record<string, unknown>): Incident {
    return {
      id: String(row['id']),
      circleId: String(row['circle_id']),
      sourcePlaybookId:
        row['source_playbook_id'] == null ? null : String(row['source_playbook_id']),
      playbookSlug:
        row['playbook_slug'] == null ? null : String(row['playbook_slug']),
      playbookVersion:
        row['playbook_version'] == null ? null : Number(row['playbook_version']),
      title: String(row['title']),
      category: (row['category'] == null ? 'general' : String(row['category'])) as EventCategory,
      severity: (row['severity'] == null ? 'high' : String(row['severity'])) as Priority,
      description: row['description'] == null ? null : String(row['description']),
      notes: row['notes'] == null ? null : String(row['notes']),
      sourceCalendarEventId:
        row['source_calendar_event_id'] == null
          ? null
          : String(row['source_calendar_event_id']),
      state: String(row['state']) as IncidentState,
      anchorTimeUtc: Number(row['anchor_time_utc']),
      timezoneIana: String(row['timezone_iana']),
      startedAtUtc:
        row['started_at_utc'] == null ? null : Number(row['started_at_utc']),
      resolvedAtUtc:
        row['resolved_at_utc'] == null ? null : Number(row['resolved_at_utc']),
      versionClock: Number(row['version_clock'] ?? 1),
      updatedAtUtc: Number(row['updated_at_utc']),
      deletedAtUtc:
        row['deleted_at_utc'] == null ? null : Number(row['deleted_at_utc']),
    };
  }

  function mapActionRow(row: Record<string, unknown>): IncidentAction {
    return {
      id: String(row['id']),
      incidentId: String(row['incident_id']),
      sortOrder: Number(row['sort_order']),
      offsetMinutes: Number(row['offset_minutes']),
      dueAtUtc: Number(row['due_at_utc']),
      phase: String(row['phase']) as Phase,
      priority: String(row['priority']) as Priority,
      roleTag: String(row['role_tag']),
      title: String(row['title']),
      bullets: parseJsonSafe<string[]>(String(row['bullets_json'] ?? '[]'), []),
      isCritical: Number(row['is_critical'] ?? 0) === 1,
      escalationAfterMin:
        row['escalation_after_min'] == null ? null : Number(row['escalation_after_min']),
      state: String(row['state']) as ActionState,
      deferredUntilUtc:
        row['deferred_until_utc'] == null ? null : Number(row['deferred_until_utc']),
      completedAtUtc:
        row['completed_at_utc'] == null ? null : Number(row['completed_at_utc']),
      note: row['note'] == null ? null : String(row['note']),
      versionClock: Number(row['version_clock'] ?? 1),
      updatedAtUtc: Number(row['updated_at_utc']),
    };
  }

  function listIncidents(): Incident[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM incidents WHERE circle_id = ? AND deleted_at_utc IS NULL ORDER BY updated_at_utc DESC`,
        [circleId],
      )
      .map(mapIncidentRow);
  }

  function listIncidentActions(incidentId?: string): IncidentAction[] {
    if (incidentId) {
      return db
        .getAll<Record<string, unknown>>(
          `SELECT * FROM incident_actions WHERE incident_id = ? ORDER BY sort_order ASC`,
          [incidentId],
        )
        .map(mapActionRow);
    }
    return db
      .getAll<Record<string, unknown>>(
        `SELECT a.* FROM incident_actions a
         INNER JOIN incidents i ON i.id = a.incident_id
         WHERE i.circle_id = ? AND i.deleted_at_utc IS NULL
         ORDER BY a.due_at_utc ASC, a.sort_order ASC`,
        [circleId],
      )
      .map(mapActionRow);
  }

  function createIncidentFromPlaybook(params: {
    playbook: PlaybookTemplate;
    mode: 'immediate' | 'scheduled';
    anchorTimeUtc: number;
    timezoneIana: string;
    category?: EventCategory;
    severity?: Priority;
    description?: string | null;
    notes?: string | null;
    sourceCalendarEventId?: string | null;
    nowUtc?: number;
  }): { incident: Incident; actions: IncidentAction[]; initialLog: ActionEventLog[] } {
    const nowUtc = params.nowUtc ?? Date.now();
    const { incident, actions, initialLog } = instantiatePlaybook({
      playbook: params.playbook,
      circleId,
      anchorTimeUtc: params.anchorTimeUtc,
      timezoneIana: params.timezoneIana,
      mode: params.mode,
      nowUtc,
      sourcePlaybookId: `tpl:${params.playbook.slug}:v${params.playbook.version}`,
      category: params.category,
      severity: params.severity,
      description: params.description ?? null,
      notes: params.notes ?? null,
      sourceCalendarEventId: params.sourceCalendarEventId ?? null,
      idFactory: () => makeId('inc'),
    });

    db.transaction(() => {
      db.run(
        `INSERT INTO incidents (
          id, circle_id, source_playbook_id, playbook_slug, playbook_version,
          title, category, severity, description, notes, source_calendar_event_id,
          state, anchor_time_utc, timezone_iana, started_at_utc,
          resolved_at_utc, version_clock, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          incident.id,
          incident.circleId,
          incident.sourcePlaybookId,
          incident.playbookSlug,
          incident.playbookVersion,
          incident.title,
          incident.category ?? 'general',
          incident.severity ?? 'high',
          incident.description ?? null,
          incident.notes ?? null,
          incident.sourceCalendarEventId ?? null,
          incident.state,
          incident.anchorTimeUtc,
          incident.timezoneIana,
          incident.startedAtUtc,
          incident.resolvedAtUtc,
          incident.versionClock,
          incident.updatedAtUtc,
        ],
      );

      for (const a of actions) {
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

      for (const log of initialLog) {
        db.run(
          `INSERT INTO action_event_log (id, op_id, incident_action_id, actor_id, event_type, payload_json, occurred_at_utc)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            log.id,
            log.opId,
            log.incidentActionId,
            log.actorId,
            log.eventType,
            log.payload ? JSON.stringify(log.payload) : null,
            log.occurredAtUtc,
          ],
        );
      }

      enqueueOutbox('incident', incident.id, 'upsert', incident, nowUtc);
    });

    return { incident, actions, initialLog };
  }

  function updateIncidentActionState(
    actionId: string,
    nextState: ActionState,
    note?: string,
    nowUtc: number = Date.now(),
  ): IncidentAction {
    const validated = validateOrThrow(
      IncidentActionUpdateSchema,
      {
        state: nextState,
        note: note ?? undefined,
        deferredUntilUtc: nextState === 'deferred' ? nowUtc + 15 * 60_000 : null,
        completedAtUtc: nextState === 'done' ? nowUtc : null,
      },
      'Incident action update',
    );

    return db.transaction(() => {
      const existingRow = db.getFirst<Record<string, unknown>>(
        `SELECT * FROM incident_actions WHERE id = ?`,
        [actionId],
      );
      if (!existingRow) {
        throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Incident action not found.' });
      }
      const existing = mapActionRow(existingRow);
      const updated: IncidentAction = {
        ...existing,
        state: validated.state,
        deferredUntilUtc: validated.deferredUntilUtc ?? null,
        completedAtUtc:
          validated.state === 'done' ? nowUtc : existing.completedAtUtc,
        note: validated.note !== undefined ? validated.note : existing.note,
        versionClock: existing.versionClock + 1,
        updatedAtUtc: nowUtc,
      };

      db.run(
        `UPDATE incident_actions SET
          state = ?, deferred_until_utc = ?, completed_at_utc = ?,
          note = ?, version_clock = ?, updated_at_utc = ?
         WHERE id = ?`,
        [
          updated.state,
          updated.deferredUntilUtc,
          updated.completedAtUtc,
          updated.note,
          updated.versionClock,
          updated.updatedAtUtc,
          actionId,
        ],
      );

      db.run(
        `INSERT INTO action_event_log (id, op_id, incident_action_id, actor_id, event_type, payload_json, occurred_at_utc)
         VALUES (?, ?, ?, NULL, ?, ?, ?)`,
        [
          makeId('log'),
          makeId('op'),
          actionId,
          mapActionStateToLogType(updated.state),
          JSON.stringify({ previousState: existing.state, nextState: updated.state, note: updated.note }),
          nowUtc,
        ],
      );

      enqueueOutbox('incident_action', actionId, 'upsert', updated, nowUtc);
      return updated;
    });
  }

  function transitionIncident(
    incidentId: string,
    nextState: IncidentState,
    nowUtc: number = Date.now(),
  ): Incident {
    return db.transaction(() => {
      const row = db.getFirst<Record<string, unknown>>(
        `SELECT * FROM incidents WHERE id = ?`,
        [incidentId],
      );
      if (!row) {
        throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Incident not found.' });
      }
      const current = mapIncidentRow(row);
      const updated = transitionIncidentState(current, nextState, nowUtc);
      db.run(
        `UPDATE incidents SET
          state = ?, started_at_utc = ?, resolved_at_utc = ?,
          version_clock = ?, updated_at_utc = ?
         WHERE id = ?`,
        [
          updated.state,
          updated.startedAtUtc,
          updated.resolvedAtUtc,
          updated.versionClock,
          updated.updatedAtUtc,
          incidentId,
        ],
      );
      enqueueOutbox('incident', incidentId, 'upsert', updated, nowUtc);
      return updated;
    });
  }

  function createCustomIncident(params: {
    title: string;
    category: EventCategory;
    severity: Priority;
    description?: string | null;
    notes?: string | null;
    startedAtUtc?: number;
    timezoneIana: string;
    sourceCalendarEventId?: string | null;
    initialSteps?: Array<{
      title: string;
      bullets?: string[];
      phase?: Phase;
      priority?: Priority;
    }>;
    nowUtc?: number;
  }): { incident: Incident; actions: IncidentAction[] } {
    const validated = validateOrThrow(CustomIncidentCreateSchema, params, 'Custom incident');
    const nowUtc = params.nowUtc ?? Date.now();
    const startedAtUtc = validated.startedAtUtc ?? nowUtc;
    const incidentId = makeId('inc');

    const defaultSteps =
      validated.initialSteps && validated.initialSteps.length > 0
        ? validated.initialSteps
        : [
            {
              title: 'Assess immediate safety and move away from danger',
              bullets: ['Check everyone in the household is accounted for.'],
              phase: 'respond' as Phase,
              priority: validated.severity,
            },
            {
              title: 'Contact trusted household members or emergency services if needed',
              bullets: ['Only place calls intentionally when safe to do so.'],
              phase: 'respond' as Phase,
              priority: validated.severity,
            },
            {
              title: 'Record observations and follow-up recovery actions',
              bullets: ['Keep user notes updated for post-incident review.'],
              phase: 'recover' as Phase,
              priority: 'normal' as Priority,
            },
          ];

    const incident: Incident = {
      id: incidentId,
      circleId,
      sourcePlaybookId: null,
      playbookSlug: null,
      playbookVersion: null,
      title: validated.title,
      category: validated.category,
      severity: validated.severity,
      description: validated.description ?? null,
      notes: validated.notes ?? null,
      sourceCalendarEventId: validated.sourceCalendarEventId ?? null,
      state: 'active',
      anchorTimeUtc: startedAtUtc,
      timezoneIana: params.timezoneIana,
      startedAtUtc,
      resolvedAtUtc: null,
      versionClock: 1,
      updatedAtUtc: nowUtc,
      deletedAtUtc: null,
    };

    return db.transaction(() => {
      db.run(
        `INSERT INTO incidents (
          id, circle_id, source_playbook_id, playbook_slug, playbook_version,
          title, category, severity, description, notes, source_calendar_event_id,
          state, anchor_time_utc, timezone_iana, started_at_utc,
          resolved_at_utc, version_clock, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?, NULL)`,
        [
          incident.id,
          incident.circleId,
          incident.title,
          incident.category ?? 'general',
          incident.severity ?? 'high',
          incident.description ?? null,
          incident.notes ?? null,
          incident.sourceCalendarEventId ?? null,
          incident.state,
          incident.anchorTimeUtc,
          incident.timezoneIana,
          incident.startedAtUtc,
          incident.updatedAtUtc,
        ],
      );

      const actions: IncidentAction[] = defaultSteps.map((step, idx) => ({
        id: makeId('act'),
        incidentId,
        sortOrder: idx + 1,
        offsetMinutes: idx * 15,
        dueAtUtc: startedAtUtc + idx * 15 * 60_000,
        phase: step.phase ?? 'respond',
        priority: step.priority ?? validated.severity,
        roleTag: 'any_adult',
        title: step.title,
        bullets:
          step.bullets && step.bullets.length > 0
            ? step.bullets
            : ['User-entered emergency step.'],
        isCritical: (step.priority ?? validated.severity) === 'critical',
        escalationAfterMin: null,
        state: 'pending',
        deferredUntilUtc: null,
        completedAtUtc: null,
        note: null,
        versionClock: 1,
        updatedAtUtc: nowUtc,
      }));

      for (const a of actions) {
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
        db.run(
          `INSERT INTO action_event_log (id, op_id, incident_action_id, actor_id, event_type, payload_json, occurred_at_utc)
           VALUES (?, ?, ?, NULL, 'created', ?, ?)`,
          [makeId('log'), makeId('op'), a.id, JSON.stringify({ custom: true }), nowUtc],
        );
      }

      enqueueOutbox('incident', incident.id, 'upsert', incident, nowUtc);
      return { incident, actions };
    });
  }

  function updateIncidentDetails(
    incidentId: string,
    patch: {
      title?: string;
      category?: EventCategory;
      severity?: Priority;
      description?: string | null;
      notes?: string | null;
      startedAtUtc?: number;
    },
    nowUtc: number = Date.now(),
  ): Incident {
    const validated = validateOrThrow(IncidentDetailsUpdateSchema, patch, 'Incident details');
    return db.transaction(() => {
      const row = db.getFirst<Record<string, unknown>>(
        `SELECT * FROM incidents WHERE id = ? AND deleted_at_utc IS NULL`,
        [incidentId],
      );
      if (!row) {
        throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Incident not found.' });
      }
      const existing = mapIncidentRow(row);
      const updated: Incident = {
        ...existing,
        title: validated.title ?? existing.title,
        category: validated.category ?? existing.category ?? 'general',
        severity: validated.severity ?? existing.severity ?? 'high',
        description:
          validated.description !== undefined
            ? validated.description
            : (existing.description ?? null),
        notes: validated.notes !== undefined ? validated.notes : (existing.notes ?? null),
        startedAtUtc:
          validated.startedAtUtc !== undefined ? validated.startedAtUtc : existing.startedAtUtc,
        anchorTimeUtc:
          validated.startedAtUtc !== undefined ? validated.startedAtUtc : existing.anchorTimeUtc,
        versionClock: existing.versionClock + 1,
        updatedAtUtc: nowUtc,
      };
      db.run(
        `UPDATE incidents SET
          title = ?, category = ?, severity = ?, description = ?, notes = ?,
          started_at_utc = ?, anchor_time_utc = ?, version_clock = ?, updated_at_utc = ?
         WHERE id = ?`,
        [
          updated.title,
          updated.category ?? 'general',
          updated.severity ?? 'high',
          updated.description ?? null,
          updated.notes ?? null,
          updated.startedAtUtc,
          updated.anchorTimeUtc,
          updated.versionClock,
          updated.updatedAtUtc,
          incidentId,
        ],
      );
      enqueueOutbox('incident', incidentId, 'upsert', updated, nowUtc);
      return updated;
    });
  }

  function addIncidentAction(
    incidentId: string,
    input: {
      title: string;
      bullets?: string[];
      phase?: Phase;
      priority?: Priority;
      isCritical?: boolean;
    },
    nowUtc: number = Date.now(),
  ): IncidentAction {
    const validated = validateOrThrow(IncidentActionCreateSchema, input, 'Incident action');
    return db.transaction(() => {
      const incRow = db.getFirst<Record<string, unknown>>(
        `SELECT * FROM incidents WHERE id = ? AND deleted_at_utc IS NULL`,
        [incidentId],
      );
      if (!incRow) {
        throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Incident not found.' });
      }
      const existing = listIncidentActions(incidentId);
      const nextOrder = existing.reduce((max, a) => Math.max(max, a.sortOrder), 0) + 1;
      const action: IncidentAction = {
        id: makeId('act'),
        incidentId,
        sortOrder: nextOrder,
        offsetMinutes: 0,
        dueAtUtc: nowUtc,
        phase: validated.phase,
        priority: validated.priority,
        roleTag: 'any_adult',
        title: validated.title,
        bullets:
          validated.bullets && validated.bullets.length > 0
            ? validated.bullets
            : ['User-added action item.'],
        isCritical: validated.isCritical || validated.priority === 'critical',
        escalationAfterMin: null,
        state: 'pending',
        deferredUntilUtc: null,
        completedAtUtc: null,
        note: null,
        versionClock: 1,
        updatedAtUtc: nowUtc,
      };
      db.run(
        `INSERT INTO incident_actions (
          id, incident_id, sort_order, offset_minutes, due_at_utc, phase, priority,
          role_tag, title, bullets_json, is_critical, escalation_after_min,
          state, deferred_until_utc, completed_at_utc, note, version_clock, updated_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          action.id,
          action.incidentId,
          action.sortOrder,
          action.offsetMinutes,
          action.dueAtUtc,
          action.phase,
          action.priority,
          action.roleTag,
          action.title,
          JSON.stringify(action.bullets),
          action.isCritical ? 1 : 0,
          action.escalationAfterMin,
          action.state,
          action.deferredUntilUtc,
          action.completedAtUtc,
          action.note,
          action.versionClock,
          action.updatedAtUtc,
        ],
      );
      db.run(
        `INSERT INTO action_event_log (id, op_id, incident_action_id, actor_id, event_type, payload_json, occurred_at_utc)
         VALUES (?, ?, ?, NULL, 'created', ?, ?)`,
        [makeId('log'), makeId('op'), action.id, JSON.stringify({ userAdded: true }), nowUtc],
      );
      enqueueOutbox('incident_action', action.id, 'upsert', action, nowUtc);
      return action;
    });
  }

  function listIncidentActionLogs(
    incidentId: string,
  ): Array<ActionEventLog & { actionTitle: string }> {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT l.*, a.title AS action_title
         FROM action_event_log l
         INNER JOIN incident_actions a ON a.id = l.incident_action_id
         WHERE a.incident_id = ?
         ORDER BY l.occurred_at_utc DESC`,
        [incidentId],
      )
      .map((row) => ({
        id: String(row['id']),
        opId: String(row['op_id']),
        incidentActionId: String(row['incident_action_id']),
        actorId: row['actor_id'] == null ? null : String(row['actor_id']),
        eventType: String(row['event_type']) as ActionLogEventType,
        payload:
          row['payload_json'] == null
            ? null
            : parseJsonSafe<Record<string, unknown>>(String(row['payload_json']), {}),
        occurredAtUtc: Number(row['occurred_at_utc']),
        actionTitle: String(row['action_title'] ?? ''),
      }));
  }

  function listActionLogs(incidentActionId: string): ActionEventLog[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM action_event_log WHERE incident_action_id = ? ORDER BY occurred_at_utc ASC`,
        [incidentActionId],
      )
      .map((row) => ({
        id: String(row['id']),
        opId: String(row['op_id']),
        incidentActionId: String(row['incident_action_id']),
        actorId: row['actor_id'] == null ? null : String(row['actor_id']),
        eventType: String(row['event_type']) as ActionLogEventType,
        payload:
          row['payload_json'] == null
            ? null
            : parseJsonSafe<Record<string, unknown>>(String(row['payload_json']), {}),
        occurredAtUtc: Number(row['occurred_at_utc']),
      }));
  }

  // ── Supplies Inventory ───────────────────────────────────────────────────
  function listSupplies(): PersistedSupplyItem[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM supply_items WHERE circle_id = ? AND deleted_at_utc IS NULL ORDER BY expires_on ASC`,
        [circleId],
      )
      .map((row) => ({
        id: String(row['id']),
        name: String(row['name']),
        category: String(row['category']),
        quantity: Number(row['quantity']),
        unit: row['unit'] == null ? null : String(row['unit']),
        expiresOn: String(row['expires_on']),
        leadTimeDays: Number(row['lead_time_days']),
        locationNote: String(row['location_note'] ?? ''),
        renewalEventId:
          row['renewal_event_id'] == null ? null : String(row['renewal_event_id']),
      }));
  }

  function upsertSupplyItem(
    input: Omit<PersistedSupplyItem, 'id'> & { id?: string },
    nowUtc: number = Date.now(),
  ): PersistedSupplyItem {
    const validated = validateOrThrow(SupplyItemInputSchema, input, 'Supply item');
    const id = validated.id ?? makeId('sup');
    return db.transaction(() => {
      db.run(
        `INSERT INTO supply_items (
          id, circle_id, name, category, quantity, unit, expires_on,
          lead_time_days, location_note, renewal_event_id, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          category = excluded.category,
          quantity = excluded.quantity,
          unit = excluded.unit,
          expires_on = excluded.expires_on,
          lead_time_days = excluded.lead_time_days,
          location_note = excluded.location_note,
          renewal_event_id = excluded.renewal_event_id,
          updated_at_utc = excluded.updated_at_utc,
          deleted_at_utc = NULL`,
        [
          id,
          circleId,
          validated.name,
          validated.category,
          validated.quantity,
          validated.unit ?? null,
          validated.expiresOn,
          validated.leadTimeDays,
          validated.locationNote,
          validated.renewalEventId ?? null,
          nowUtc,
        ],
      );
      const saved: PersistedSupplyItem = {
        id,
        name: validated.name,
        category: validated.category,
        quantity: validated.quantity,
        unit: validated.unit ?? null,
        expiresOn: validated.expiresOn,
        leadTimeDays: validated.leadTimeDays,
        locationNote: validated.locationNote,
        renewalEventId: validated.renewalEventId ?? null,
      };
      enqueueOutbox('supply_item', id, 'upsert', saved, nowUtc);
      return saved;
    });
  }

  function deleteSupplyItem(id: string, nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.run(
        `UPDATE supply_items SET deleted_at_utc = ?, updated_at_utc = ? WHERE id = ?`,
        [nowUtc, nowUtc, id],
      );
      enqueueOutbox('supply_item', id, 'delete', { deletedAtUtc: nowUtc }, nowUtc);
    });
  }

  // ── Vault & Emergency Contacts ───────────────────────────────────────────
  function listVaultEntries(): PersistedVaultEntry[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM vault_entries WHERE circle_id = ? AND deleted_at_utc IS NULL ORDER BY sort_order ASC, updated_at_utc DESC`,
        [circleId],
      )
      .map((row) => {
        const parsed = VaultPayloadSchema.safeParse(
          parseJsonSafe<Record<string, unknown>>(String(row['payload_json'] ?? '{}'), {}),
        );
        const payload = parsed.success ? parsed.data : { detail: '' };
        return {
          id: String(row['id']),
          kind: String(row['kind']) as VaultKind,
          title: String(row['title']),
          subtitle: String(row['subtitle'] ?? ''),
          detail: payload.detail,
          ...(payload.phone ? { phone: payload.phone } : {}),
          ...(payload.email ? { email: payload.email } : {}),
          ...(payload.relationship ? { relationship: payload.relationship } : {}),
          ...(payload.contactCategory ? { contactCategory: payload.contactCategory } : {}),
          ...(payload.isFavorite !== undefined ? { isFavorite: payload.isFavorite } : {}),
          photoLocalUri:
            row['photo_local_uri'] == null ? null : String(row['photo_local_uri']),
          isLocked: Number(row['is_locked'] ?? 0) === 1,
          sortOrder: Number(row['sort_order'] ?? 0),
        };
      });
  }

  function upsertVaultEntry(
    input: Omit<PersistedVaultEntry, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number },
    nowUtc: number = Date.now(),
  ): PersistedVaultEntry {
    const validated = validateOrThrow(VaultEntryInputSchema, input, 'Vault entry');
    const id = validated.id ?? makeId('v');
    const sortOrder = validated.sortOrder ?? 0;
    const payload = {
      detail: validated.detail,
      ...(validated.phone ? { phone: validated.phone } : {}),
      ...(validated.email ? { email: validated.email } : {}),
      ...(validated.relationship ? { relationship: validated.relationship } : {}),
      ...(validated.contactCategory ? { contactCategory: validated.contactCategory } : {}),
      ...(validated.isFavorite !== undefined ? { isFavorite: validated.isFavorite } : {}),
    };

    return db.transaction(() => {
      db.run(
        `INSERT INTO vault_entries (
          id, circle_id, kind, title, subtitle, payload_json,
          photo_local_uri, is_locked, sort_order, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
        ON CONFLICT(id) DO UPDATE SET
          kind = excluded.kind,
          title = excluded.title,
          subtitle = excluded.subtitle,
          payload_json = excluded.payload_json,
          photo_local_uri = excluded.photo_local_uri,
          is_locked = excluded.is_locked,
          sort_order = excluded.sort_order,
          updated_at_utc = excluded.updated_at_utc,
          deleted_at_utc = NULL`,
        [
          id,
          circleId,
          validated.kind,
          validated.title,
          validated.subtitle,
          JSON.stringify(payload),
          validated.photoLocalUri ?? null,
          validated.isLocked ? 1 : 0,
          sortOrder,
          nowUtc,
        ],
      );
      const saved: PersistedVaultEntry = {
        id,
        kind: validated.kind,
        title: validated.title,
        subtitle: validated.subtitle,
        detail: validated.detail,
        ...(validated.phone ? { phone: validated.phone } : {}),
        ...(validated.email ? { email: validated.email } : {}),
        ...(validated.relationship ? { relationship: validated.relationship } : {}),
        ...(validated.contactCategory ? { contactCategory: validated.contactCategory } : {}),
        ...(validated.isFavorite !== undefined ? { isFavorite: validated.isFavorite } : {}),
        photoLocalUri: validated.photoLocalUri ?? null,
        isLocked: validated.isLocked,
        sortOrder,
      };
      enqueueOutbox('vault_entry', id, 'upsert', saved, nowUtc);
      return saved;
    });
  }

  function deleteVaultEntry(id: string, nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.run(
        `UPDATE vault_entries SET deleted_at_utc = ?, updated_at_utc = ? WHERE id = ?`,
        [nowUtc, nowUtc, id],
      );
      enqueueOutbox('vault_entry', id, 'delete', { deletedAtUtc: nowUtc }, nowUtc);
    });
  }

  function listEmergencyContacts(): EmergencyContact[] {
    return listVaultEntries()
      .filter((v) => v.kind === 'contact' && Boolean(v.phone))
      .map((v) => ({
        id: v.id,
        fullName: v.title,
        phone: v.phone ?? '',
        relationship: v.relationship ?? v.subtitle,
        category: v.contactCategory ?? 'other',
        ...(v.email ? { email: v.email } : {}),
        ...(v.detail ? { notes: v.detail } : {}),
        isFavorite: Boolean(v.isFavorite),
        priorityOrder: v.sortOrder,
      }));
  }

  function upsertEmergencyContact(
    input: {
      id?: string;
      fullName: string;
      phone: string;
      relationship: string;
      category: ContactCategory;
      email?: string;
      notes?: string;
      isFavorite?: boolean;
      priorityOrder?: number;
    },
    nowUtc: number = Date.now(),
  ): EmergencyContact {
    const validated = validateOrThrow(
      EmergencyContactInputSchema,
      {
        ...input,
        email: input.email?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
      },
      'Emergency contact',
    );

    return db.transaction(() => {
      const existingContacts = listEmergencyContacts().filter((c) => c.id !== validated.id);
      if (
        hasDuplicateContactPhone(
          existingContacts.map((c) => c.phone),
          validated.phone,
        )
      ) {
        throw new DatabaseError({
          code: 'DB_VALIDATION_FAILED',
          recoverable: true,
          message: 'A contact with that phone number is already saved.',
        });
      }

      const maxOrder = existingContacts.reduce((max, c) => Math.max(max, c.priorityOrder), 0);
      const saved = upsertVaultEntry(
        {
          id: validated.id,
          kind: 'contact',
          title: validated.fullName,
          subtitle: validated.relationship,
          detail: validated.notes ?? '',
          phone: validated.phone,
          email: validated.email,
          relationship: validated.relationship,
          contactCategory: validated.category,
          isFavorite: validated.isFavorite,
          isLocked: false,
          sortOrder: validated.priorityOrder ?? maxOrder + 1,
        },
        nowUtc,
      );

      return {
        id: saved.id,
        fullName: saved.title,
        phone: saved.phone ?? '',
        relationship: saved.relationship ?? saved.subtitle,
        category: saved.contactCategory ?? 'other',
        ...(saved.email ? { email: saved.email } : {}),
        ...(saved.detail ? { notes: saved.detail } : {}),
        isFavorite: Boolean(saved.isFavorite),
        priorityOrder: saved.sortOrder,
      };
    });
  }

  function reorderVaultEntries(orderedIds: readonly string[], nowUtc: number = Date.now()): void {
    db.transaction(() => {
      orderedIds.forEach((id, idx) => {
        db.run(
          `UPDATE vault_entries SET sort_order = ?, updated_at_utc = ? WHERE id = ? AND deleted_at_utc IS NULL`,
          [idx + 1, nowUtc, id],
        );
      });
    });
  }

  // ── Notifications Inbox ──────────────────────────────────────────────────
  function listNotifications(): PersistedNotification[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM notifications WHERE circle_id = ? AND deleted_at_utc IS NULL ORDER BY created_at_utc DESC`,
        [circleId],
      )
      .map((row) => ({
        id: String(row['id']),
        title: String(row['title']),
        body: String(row['body']),
        category: String(row['category']) as PersistedNotification['category'],
        createdAtUtc: Number(row['created_at_utc']),
        read: Number(row['read'] ?? 0) === 1,
        deepLinkUri: String(row['deep_link_uri']),
        isOfficial: Number(row['is_official'] ?? 0) === 1,
        sourceName: row['source_name'] == null ? null : String(row['source_name']),
      }));
  }

  function addNotification(
    input: Omit<PersistedNotification, 'id' | 'createdAtUtc' | 'read'> & {
      id?: string;
      createdAtUtc?: number;
      read?: boolean;
    },
  ): PersistedNotification {
    const validated = validateOrThrow(NotificationInputSchema, input, 'Notification');
    const saved: PersistedNotification = {
      id: validated.id ?? makeId('n'),
      title: validated.title,
      body: validated.body,
      category: validated.category,
      createdAtUtc: validated.createdAtUtc ?? Date.now(),
      read: validated.read ?? false,
      deepLinkUri: validated.deepLinkUri,
      isOfficial: validated.isOfficial ?? false,
      sourceName: validated.sourceName ?? null,
    };
    db.run(
      `INSERT INTO notifications (
        id, circle_id, title, body, category, created_at_utc, read, deep_link_uri,
        is_official, source_name, deleted_at_utc
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        saved.id,
        circleId,
        saved.title,
        saved.body,
        saved.category,
        saved.createdAtUtc,
        saved.read ? 1 : 0,
        saved.deepLinkUri,
        saved.isOfficial ? 1 : 0,
        saved.sourceName ?? null,
      ],
    );
    return saved;
  }

  function markNotificationRead(id: string): void {
    db.run(`UPDATE notifications SET read = 1 WHERE id = ?`, [id]);
  }

  function markAllNotificationsRead(): void {
    db.run(`UPDATE notifications SET read = 1 WHERE circle_id = ?`, [circleId]);
  }

  function deleteNotification(id: string, nowUtc: number = Date.now()): void {
    db.run(`UPDATE notifications SET deleted_at_utc = ? WHERE id = ?`, [nowUtc, id]);
  }

  function clearAllNotifications(nowUtc: number = Date.now()): void {
    db.run(`UPDATE notifications SET deleted_at_utc = ? WHERE circle_id = ?`, [
      nowUtc,
      circleId,
    ]);
  }

  // ── Scheduled Alarm Metadata (64-slot OS tracking) ───────────────────────
  function replaceScheduledAlarms(alarms: readonly RankedAlarm[], nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.run(`DELETE FROM scheduled_alarms`);
      for (const a of alarms) {
        db.run(
          `INSERT INTO scheduled_alarms (
            alarm_id, os_notification_id, target_type, target_id,
            fire_at_utc, priority_score, channel, title, body, deep_link_uri
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `${a.targetType}:${a.targetId}`,
            `local:${a.targetType}:${a.targetId}`,
            a.targetType,
            a.targetId,
            a.fireAtUtc,
            a.priorityScore,
            a.channel,
            a.title,
            a.body,
            a.deepLinkUri,
          ],
        );
      }
      db.run(
        `UPDATE local_settings SET last_alarm_reconcile_utc = ?, updated_at_utc = ? WHERE id = ?`,
        [nowUtc, nowUtc, DEFAULT_SETTINGS_ID],
      );
    });
  }

  function listScheduledAlarmIds(): string[] {
    return db
      .getAll<{ alarm_id: string }>(`SELECT alarm_id FROM scheduled_alarms ORDER BY priority_score DESC`)
      .map((r) => String(r.alarm_id));
  }

  // ── Outbox & Diagnostics ─────────────────────────────────────────────────
  function countPendingOutbox(): number {
    const row = db.getFirst<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM outbox_mutations`);
    return Number(row?.cnt ?? 0);
  }

  function runIntegrityCheck(): IntegrityCheckResult {
    const verRow = db.getFirst<{ max_ver: number | null }>(
      `SELECT MAX(version) AS max_ver FROM schema_migrations`,
    );
    const check = db.getFirst<{ quick_check: string }>(`PRAGMA quick_check`);
    const status = String(check?.quick_check ?? 'unknown');
    return {
      ok: status.toLowerCase() === 'ok',
      detail: status,
      schemaVersion: Number(verRow?.max_ver ?? 0),
    };
  }

  // ── Guidance Bookmarks & Recent Views ────────────────────────────────────
  function listGuidanceStates(): PersistedGuidanceState[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM guidance_user_state ORDER BY COALESCE(last_viewed_at_utc, 0) DESC`,
      )
      .map((row) => ({
        slug: String(row['slug']),
        isBookmarked: Number(row['is_bookmarked'] ?? 0) === 1,
        isOfflineSaved: Number(row['is_offline_saved'] ?? 1) === 1,
        lastViewedAtUtc:
          row['last_viewed_at_utc'] == null ? null : Number(row['last_viewed_at_utc']),
      }));
  }

  function toggleGuidanceBookmark(
    slug: string,
    nowUtc: number = Date.now(),
  ): PersistedGuidanceState {
    return db.transaction(() => {
      const existing = db.getFirst<Record<string, unknown>>(
        `SELECT * FROM guidance_user_state WHERE slug = ?`,
        [slug],
      );
      const nextBookmarked = existing ? Number(existing['is_bookmarked'] ?? 0) !== 1 : true;
      const lastViewed =
        existing && existing['last_viewed_at_utc'] != null
          ? Number(existing['last_viewed_at_utc'])
          : null;
      db.run(
        `INSERT INTO guidance_user_state (slug, is_bookmarked, is_offline_saved, last_viewed_at_utc, updated_at_utc)
         VALUES (?, ?, 1, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           is_bookmarked = excluded.is_bookmarked,
           updated_at_utc = excluded.updated_at_utc`,
        [slug, nextBookmarked ? 1 : 0, lastViewed, nowUtc],
      );
      return {
        slug,
        isBookmarked: nextBookmarked,
        isOfflineSaved: true,
        lastViewedAtUtc: lastViewed,
      };
    });
  }

  function recordGuidanceView(slug: string, nowUtc: number = Date.now()): void {
    db.run(
      `INSERT INTO guidance_user_state (slug, is_bookmarked, is_offline_saved, last_viewed_at_utc, updated_at_utc)
       VALUES (?, 0, 1, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET
         last_viewed_at_utc = excluded.last_viewed_at_utc,
         updated_at_utc = excluded.updated_at_utc`,
      [slug, nowUtc, nowUtc],
    );
  }

  // ── Emergency Action Checklists & Tasks ──────────────────────────────────
  function mapChecklistRow(row: Record<string, unknown>): PersistedChecklist {
    return {
      id: String(row['id']),
      slug: row['slug'] == null ? null : String(row['slug']),
      category: String(row['category']) as ChecklistCategoryId,
      title: String(row['title']),
      description: String(row['description'] ?? ''),
      phase: String(row['phase'] ?? 'prepare') as ChecklistPhase,
      sourcePlaybookSlug:
        row['source_playbook_slug'] == null ? null : String(row['source_playbook_slug']),
      sourceGuidanceSlug:
        row['source_guidance_slug'] == null ? null : String(row['source_guidance_slug']),
      sourceEventId:
        row['source_event_id'] == null ? null : String(row['source_event_id']),
      sourceIncidentId:
        row['source_incident_id'] == null ? null : String(row['source_incident_id']),
      sourceReference:
        row['source_reference'] == null ? null : String(row['source_reference']),
      isSystemTemplate: Number(row['is_system_template'] ?? 0) === 1,
      updatedAtUtc: Number(row['updated_at_utc'] ?? 0),
    };
  }

  function mapChecklistTaskRow(row: Record<string, unknown>): PersistedChecklistTask {
    return {
      id: String(row['id']),
      checklistId: String(row['checklist_id']),
      title: String(row['title']),
      notes: row['notes'] == null ? null : String(row['notes']),
      priority: String(row['priority'] ?? 'normal') as Priority,
      phase: String(row['phase'] ?? 'prepare') as ChecklistPhase,
      dueOn: row['due_on'] == null ? null : String(row['due_on']),
      isCompleted: Number(row['is_completed'] ?? 0) === 1,
      completedAtUtc:
        row['completed_at_utc'] == null ? null : Number(row['completed_at_utc']),
      sortOrder: Number(row['sort_order'] ?? 0),
      updatedAtUtc: Number(row['updated_at_utc'] ?? 0),
    };
  }

  function listChecklists(): PersistedChecklist[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM action_checklists
         WHERE circle_id = ? AND deleted_at_utc IS NULL
         ORDER BY updated_at_utc DESC, title ASC`,
        [circleId],
      )
      .map(mapChecklistRow);
  }

  function getChecklistById(id: string): PersistedChecklist | null {
    const row = db.getFirst<Record<string, unknown>>(
      `SELECT * FROM action_checklists WHERE id = ? AND deleted_at_utc IS NULL`,
      [id],
    );
    return row ? mapChecklistRow(row) : null;
  }

  function listChecklistTasks(checklistId?: string): PersistedChecklistTask[] {
    if (checklistId) {
      return db
        .getAll<Record<string, unknown>>(
          `SELECT * FROM checklist_tasks
           WHERE checklist_id = ? AND deleted_at_utc IS NULL
           ORDER BY sort_order ASC, updated_at_utc ASC`,
          [checklistId],
        )
        .map(mapChecklistTaskRow);
    }
    return db
      .getAll<Record<string, unknown>>(
        `SELECT t.* FROM checklist_tasks t
         INNER JOIN action_checklists c ON c.id = t.checklist_id
         WHERE c.circle_id = ? AND c.deleted_at_utc IS NULL AND t.deleted_at_utc IS NULL
         ORDER BY t.sort_order ASC, t.updated_at_utc ASC`,
        [circleId],
      )
      .map(mapChecklistTaskRow);
  }

  function touchChecklist(checklistId: string, nowUtc: number): void {
    db.run(`UPDATE action_checklists SET updated_at_utc = ? WHERE id = ?`, [
      nowUtc,
      checklistId,
    ]);
  }

  function createChecklist(
    input: {
      id?: string;
      slug?: string | null;
      category: ChecklistCategoryId;
      title: string;
      description?: string;
      phase: ChecklistPhase;
      sourcePlaybookSlug?: string | null;
      sourceGuidanceSlug?: string | null;
      sourceEventId?: string | null;
      sourceIncidentId?: string | null;
      sourceReference?: string | null;
    },
    nowUtc: number = Date.now(),
  ): PersistedChecklist {
    const validated = validateOrThrow(ChecklistCreateSchema, input, 'Checklist');
    const id = validated.id ?? makeId('cl');
    return db.transaction(() => {
      db.run(
        `INSERT INTO action_checklists (
          id, circle_id, slug, category, title, description, phase,
          source_playbook_slug, source_guidance_slug, source_event_id,
          source_incident_id, source_reference, is_system_template,
          updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL)`,
        [
          id,
          circleId,
          validated.slug ?? null,
          validated.category,
          validated.title,
          validated.description,
          validated.phase,
          validated.sourcePlaybookSlug ?? null,
          validated.sourceGuidanceSlug ?? null,
          validated.sourceEventId ?? null,
          validated.sourceIncidentId ?? null,
          validated.sourceReference ?? null,
          nowUtc,
        ],
      );
      const saved = getChecklistById(id)!;
      enqueueOutbox('action_checklist', id, 'upsert', saved, nowUtc);
      return saved;
    });
  }

  function createChecklistFromPlaybook(
    params: {
      playbook: PlaybookTemplate;
      category?: ChecklistCategoryId;
      sourceEventId?: string | null;
      sourceGuidanceSlug?: string | null;
    },
    nowUtc: number = Date.now(),
  ): { checklist: PersistedChecklist; tasks: PersistedChecklistTask[] } {
    const { playbook } = params;
    const categoryMap: Record<PlaybookTemplate['category'], ChecklistCategoryId> = {
      weather: 'cyclone_preparedness',
      utility: 'power_outage_preparedness',
      home_safety: 'fire_safety',
      natural_hazard: 'earthquake_preparedness',
      medical: 'medical_preparedness',
      preparedness: 'general_preparedness',
    };
    const phase: ChecklistPhase =
      playbook.defaultMode === 'immediate' ? 'respond' : 'prepare';
    const taskDefs = buildChecklistTasksFromPlaybook(playbook);

    return db.transaction(() => {
      const checklist = createChecklist(
        {
          category: params.category ?? categoryMap[playbook.category],
          title: `${playbook.title} Checklist`,
          description: `Created from offline playbook v${playbook.version}.`,
          phase,
          sourcePlaybookSlug: playbook.slug,
          sourceGuidanceSlug: params.sourceGuidanceSlug ?? null,
          sourceEventId: params.sourceEventId ?? null,
          sourceReference: `Safecal Playbook v${playbook.version} (${playbook.reviewDate})`,
        },
        nowUtc,
      );

      const tasks: PersistedChecklistTask[] = [];
      taskDefs.forEach((def, idx) => {
        const taskId = makeId('clt');
        db.run(
          `INSERT INTO checklist_tasks (
            id, checklist_id, title, notes, priority, phase, due_on,
            is_completed, completed_at_utc, sort_order, updated_at_utc, deleted_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, NULL, ?, ?, NULL)`,
          [
            taskId,
            checklist.id,
            def.title,
            def.notes,
            def.priority,
            def.phase,
            idx + 1,
            nowUtc,
          ],
        );
        tasks.push({
          id: taskId,
          checklistId: checklist.id,
          title: def.title,
          notes: def.notes,
          priority: def.priority,
          phase: def.phase,
          dueOn: null,
          isCompleted: false,
          completedAtUtc: null,
          sortOrder: idx + 1,
          updatedAtUtc: nowUtc,
        });
      });

      return { checklist, tasks };
    });
  }

  function addChecklistTask(
    input: {
      checklistId: string;
      title: string;
      notes?: string | null;
      priority?: Priority;
      phase?: ChecklistPhase;
      dueOn?: string | null;
    },
    nowUtc: number = Date.now(),
  ): PersistedChecklistTask {
    const validated = validateOrThrow(ChecklistTaskInputSchema, input, 'Checklist task');
    return db.transaction(() => {
      const parent = getChecklistById(validated.checklistId);
      if (!parent) {
        throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Checklist not found.' });
      }
      const existing = listChecklistTasks(validated.checklistId);
      if (
        hasDuplicateTaskTitle(
          existing.map((t) => t.title),
          validated.title,
        )
      ) {
        throw new DatabaseError({
          code: 'DB_VALIDATION_FAILED',
          recoverable: true,
          message: 'A task with that title already exists in this checklist.',
        });
      }

      const maxOrder = existing.reduce((max, t) => Math.max(max, t.sortOrder), 0);
      const id = validated.id ?? makeId('clt');
      const saved: PersistedChecklistTask = {
        id,
        checklistId: validated.checklistId,
        title: validated.title,
        notes: validated.notes ?? null,
        priority: validated.priority,
        phase: validated.phase,
        dueOn: validated.dueOn ?? null,
        isCompleted: false,
        completedAtUtc: null,
        sortOrder: maxOrder + 1,
        updatedAtUtc: nowUtc,
      };

      db.run(
        `INSERT INTO checklist_tasks (
          id, checklist_id, title, notes, priority, phase, due_on,
          is_completed, completed_at_utc, sort_order, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, NULL)`,
        [
          saved.id,
          saved.checklistId,
          saved.title,
          saved.notes,
          saved.priority,
          saved.phase,
          saved.dueOn,
          saved.sortOrder,
          saved.updatedAtUtc,
        ],
      );
      touchChecklist(validated.checklistId, nowUtc);
      enqueueOutbox('checklist_task', saved.id, 'upsert', saved, nowUtc);
      return saved;
    });
  }

  function updateChecklistTask(
    taskId: string,
    patch: {
      title?: string;
      notes?: string | null;
      priority?: Priority;
      phase?: ChecklistPhase;
      dueOn?: string | null;
    },
    nowUtc: number = Date.now(),
  ): PersistedChecklistTask {
    return db.transaction(() => {
      const row = db.getFirst<Record<string, unknown>>(
        `SELECT * FROM checklist_tasks WHERE id = ? AND deleted_at_utc IS NULL`,
        [taskId],
      );
      if (!row) {
        throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Checklist task not found.' });
      }
      const existing = mapChecklistTaskRow(row);
      const validated = validateOrThrow(
        ChecklistTaskInputSchema,
        {
          id: existing.id,
          checklistId: existing.checklistId,
          title: patch.title ?? existing.title,
          notes: patch.notes !== undefined ? patch.notes : existing.notes,
          priority: patch.priority ?? existing.priority,
          phase: patch.phase ?? existing.phase,
          dueOn: patch.dueOn !== undefined ? patch.dueOn : existing.dueOn,
        },
        'Checklist task update',
      );

      if (patch.title !== undefined) {
        const siblings = listChecklistTasks(existing.checklistId).filter((t) => t.id !== taskId);
        if (
          hasDuplicateTaskTitle(
            siblings.map((t) => t.title),
            validated.title,
          )
        ) {
          throw new DatabaseError({
            code: 'DB_VALIDATION_FAILED',
            recoverable: true,
            message: 'Another task in this checklist already uses that title.',
          });
        }
      }

      const updated: PersistedChecklistTask = {
        ...existing,
        title: validated.title,
        notes: validated.notes ?? null,
        priority: validated.priority,
        phase: validated.phase,
        dueOn: validated.dueOn ?? null,
        updatedAtUtc: nowUtc,
      };

      db.run(
        `UPDATE checklist_tasks SET
          title = ?, notes = ?, priority = ?, phase = ?, due_on = ?, updated_at_utc = ?
         WHERE id = ?`,
        [
          updated.title,
          updated.notes,
          updated.priority,
          updated.phase,
          updated.dueOn,
          updated.updatedAtUtc,
          taskId,
        ],
      );
      touchChecklist(existing.checklistId, nowUtc);
      enqueueOutbox('checklist_task', taskId, 'upsert', updated, nowUtc);
      return updated;
    });
  }

  function toggleChecklistTask(taskId: string, nowUtc: number = Date.now()): PersistedChecklistTask {
    return db.transaction(() => {
      const row = db.getFirst<Record<string, unknown>>(
        `SELECT * FROM checklist_tasks WHERE id = ? AND deleted_at_utc IS NULL`,
        [taskId],
      );
      if (!row) {
        throw new DatabaseError({ code: 'DB_NOT_FOUND', message: 'Checklist task not found.' });
      }
      const existing = mapChecklistTaskRow(row);
      const nextCompleted = !existing.isCompleted;
      const completedAtUtc = nextCompleted ? nowUtc : null;
      db.run(
        `UPDATE checklist_tasks SET is_completed = ?, completed_at_utc = ?, updated_at_utc = ? WHERE id = ?`,
        [nextCompleted ? 1 : 0, completedAtUtc, nowUtc, taskId],
      );
      touchChecklist(existing.checklistId, nowUtc);
      const updated: PersistedChecklistTask = {
        ...existing,
        isCompleted: nextCompleted,
        completedAtUtc,
        updatedAtUtc: nowUtc,
      };
      enqueueOutbox('checklist_task', taskId, 'upsert', updated, nowUtc);
      return updated;
    });
  }

  function deleteChecklistTask(taskId: string, nowUtc: number = Date.now()): void {
    db.transaction(() => {
      const row = db.getFirst<{ checklist_id: string }>(
        `SELECT checklist_id FROM checklist_tasks WHERE id = ?`,
        [taskId],
      );
      if (!row) return;
      db.run(
        `UPDATE checklist_tasks SET deleted_at_utc = ?, updated_at_utc = ? WHERE id = ?`,
        [nowUtc, nowUtc, taskId],
      );
      touchChecklist(String(row.checklist_id), nowUtc);
      enqueueOutbox('checklist_task', taskId, 'delete', { deletedAtUtc: nowUtc }, nowUtc);
    });
  }

  function reorderChecklistTasks(
    checklistId: string,
    orderedTaskIds: readonly string[],
    nowUtc: number = Date.now(),
  ): void {
    db.transaction(() => {
      orderedTaskIds.forEach((taskId, idx) => {
        db.run(
          `UPDATE checklist_tasks SET sort_order = ?, updated_at_utc = ?
           WHERE id = ? AND checklist_id = ? AND deleted_at_utc IS NULL`,
          [idx + 1, nowUtc, taskId, checklistId],
        );
      });
      touchChecklist(checklistId, nowUtc);
    });
  }

  function resetChecklist(checklistId: string, nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.run(
        `UPDATE checklist_tasks SET is_completed = 0, completed_at_utc = NULL, updated_at_utc = ?
         WHERE checklist_id = ? AND deleted_at_utc IS NULL`,
        [nowUtc, checklistId],
      );
      touchChecklist(checklistId, nowUtc);
    });
  }

  function deleteChecklist(checklistId: string, nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.run(
        `UPDATE action_checklists SET deleted_at_utc = ?, updated_at_utc = ? WHERE id = ?`,
        [nowUtc, nowUtc, checklistId],
      );
      enqueueOutbox('action_checklist', checklistId, 'delete', { deletedAtUtc: nowUtc }, nowUtc);
    });
  }

  // ── Household Members (Migration v8) ─────────────────────────────────────
  function listHouseholdMembers(): HouseholdMember[] {
    return db
      .getAll<Record<string, unknown>>(
        `SELECT * FROM household_members WHERE circle_id = ? AND deleted_at_utc IS NULL ORDER BY sort_order ASC, updated_at_utc ASC`,
        [circleId],
      )
      .map((row) => ({
        id: String(row['id']),
        fullName: String(row['full_name']),
        relationship: String(row['relationship']),
        phone: row['phone'] == null ? null : String(row['phone']),
        email: row['email'] == null ? null : String(row['email']),
        notes: row['notes'] == null ? null : String(row['notes']),
        isDependent: Number(row['is_dependent'] ?? 0) === 1,
        sortOrder: Number(row['sort_order'] ?? 0),
      }));
  }

  function upsertHouseholdMember(
    input: {
      id?: string;
      fullName: string;
      relationship: string;
      phone?: string | null;
      email?: string | null;
      notes?: string | null;
      isDependent?: boolean;
      sortOrder?: number;
    },
    nowUtc: number = Date.now(),
  ): HouseholdMember {
    const validated = validateOrThrow(
      HouseholdMemberInputSchema,
      {
        ...input,
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        notes: input.notes?.trim() || null,
      },
      'Household member',
    );
    const id = validated.id ?? makeId('hm');
    return db.transaction(() => {
      const existing = listHouseholdMembers();
      const maxOrder = existing.reduce((max, m) => Math.max(max, m.sortOrder), 0);
      const sortOrder = validated.sortOrder ?? (validated.id ? existing.find((m) => m.id === validated.id)?.sortOrder ?? maxOrder + 1 : maxOrder + 1);
      db.run(
        `INSERT INTO household_members (
          id, circle_id, full_name, relationship, phone, email, notes,
          is_dependent, sort_order, updated_at_utc, deleted_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
        ON CONFLICT(id) DO UPDATE SET
          full_name = excluded.full_name,
          relationship = excluded.relationship,
          phone = excluded.phone,
          email = excluded.email,
          notes = excluded.notes,
          is_dependent = excluded.is_dependent,
          sort_order = excluded.sort_order,
          updated_at_utc = excluded.updated_at_utc,
          deleted_at_utc = NULL`,
        [
          id,
          circleId,
          validated.fullName,
          validated.relationship,
          validated.phone ?? null,
          validated.email ?? null,
          validated.notes ?? null,
          validated.isDependent ? 1 : 0,
          sortOrder,
          nowUtc,
        ],
      );
      const saved: HouseholdMember = {
        id,
        fullName: validated.fullName,
        relationship: validated.relationship,
        phone: validated.phone ?? null,
        email: validated.email ?? null,
        notes: validated.notes ?? null,
        isDependent: validated.isDependent,
        sortOrder,
      };
      enqueueOutbox('household_member', id, 'upsert', saved, nowUtc);
      return saved;
    });
  }

  function deleteHouseholdMember(id: string, nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.run(
        `UPDATE household_members SET deleted_at_utc = ?, updated_at_utc = ? WHERE id = ?`,
        [nowUtc, nowUtc, id],
      );
      enqueueOutbox('household_member', id, 'delete', { deletedAtUtc: nowUtc }, nowUtc);
    });
  }

  // ── Verified Regional Emergency Resources Cache (Migration v9) ───────────
  function listRegionalResources(
    regionCode?: string,
  ): Array<RegionalResource & { cachedAtUtc: number }> {
    const rows = regionCode
      ? db.getAll<Record<string, unknown>>(
          `SELECT * FROM regional_resources_cache WHERE region_code = ? ORDER BY category ASC, title ASC`,
          [regionCode.trim().toUpperCase() === 'GB' ? 'UK' : regionCode.trim().toUpperCase()],
        )
      : db.getAll<Record<string, unknown>>(
          `SELECT * FROM regional_resources_cache ORDER BY region_code ASC, category ASC, title ASC`,
        );

    return rows.map((row) => ({
      id: String(row['id']),
      regionCode: String(row['region_code']),
      category: String(row['category']) as RegionalResourceCategory,
      title: String(row['title']),
      agencyName: String(row['agency_name']),
      phone: row['phone'] == null ? null : String(row['phone']),
      officialUrl: String(row['official_url']),
      offlineSummary: String(row['offline_summary']),
      verifiedAt: String(row['verified_at']),
      status: String(row['status'] ?? 'verified') as ResourceVerificationStatus,
      cachedAtUtc: Number(row['cached_at_utc'] ?? 0),
    }));
  }

  function cacheRegionalResources(
    items: readonly RegionalResource[],
    nowUtc: number = Date.now(),
  ): void {
    db.transaction(() => {
      for (const res of items) {
        db.run(
          `INSERT INTO regional_resources_cache (
            id, region_code, category, title, agency_name, phone,
            official_url, offline_summary, verified_at, status, cached_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            region_code = excluded.region_code,
            category = excluded.category,
            title = excluded.title,
            agency_name = excluded.agency_name,
            phone = excluded.phone,
            official_url = excluded.official_url,
            offline_summary = excluded.offline_summary,
            verified_at = excluded.verified_at,
            status = excluded.status,
            cached_at_utc = excluded.cached_at_utc`,
          [
            res.id,
            res.regionCode,
            res.category,
            res.title,
            res.agencyName,
            res.phone,
            res.officialUrl,
            res.offlineSummary,
            res.verifiedAt,
            res.status,
            nowUtc,
          ],
        );
      }
    });
  }

  function loadSnapshot(): DatabaseSnapshot {
    return {
      settings: getSettings(),
      events: listEvents(false),
      playbooks: listPlaybooks(),
      incidents: listIncidents(),
      incidentActions: listIncidentActions(),
      supplies: listSupplies(),
      vault: listVaultEntries(),
      notifications: listNotifications(),
      guidanceStates: listGuidanceStates(),
      checklists: listChecklists(),
      checklistTasks: listChecklistTasks(),
      householdMembers: listHouseholdMembers(),
      regionalResources: listRegionalResources(),
    };
  }

  function clearDataCategory(
    category:
      | 'events'
      | 'incidents'
      | 'supplies'
      | 'vault'
      | 'contacts'
      | 'notifications'
      | 'household_members'
      | 'checklists',
  ): void {
    db.transaction(() => {
      switch (category) {
        case 'events':
          db.exec(`DELETE FROM calendar_events;`);
          break;
        case 'incidents':
          db.exec(`DELETE FROM action_event_log; DELETE FROM incident_actions; DELETE FROM incidents;`);
          break;
        case 'supplies':
          db.exec(`DELETE FROM supply_items;`);
          break;
        case 'vault':
          db.exec(`DELETE FROM vault_entries WHERE kind != 'contact';`);
          break;
        case 'contacts':
          db.exec(`DELETE FROM vault_entries WHERE kind = 'contact';`);
          break;
        case 'notifications':
          db.exec(`DELETE FROM notifications;`);
          break;
        case 'household_members':
          db.exec(`DELETE FROM household_members;`);
          break;
        case 'checklists':
          db.exec(`DELETE FROM checklist_tasks; DELETE FROM action_checklists;`);
          break;
      }
    });
  }

  function resetUserDataAndReseed(nowUtc: number = Date.now()): void {
    db.transaction(() => {
      db.exec(`
        DELETE FROM outbox_mutations;
        DELETE FROM scheduled_alarms;
        DELETE FROM notifications;
        DELETE FROM guidance_user_state;
        DELETE FROM checklist_tasks;
        DELETE FROM household_members;
        DELETE FROM action_checklists;
        DELETE FROM action_event_log;
        DELETE FROM incident_actions;
        DELETE FROM incidents;
        DELETE FROM calendar_events;
        DELETE FROM supply_items;
        DELETE FROM vault_entries;
        DELETE FROM playbook_steps;
        DELETE FROM playbooks;
        DELETE FROM circles;
        DELETE FROM local_settings;
      `);
    });
    seedDatabaseIfNeeded(db, { nowUtc, seedStarterData: true });
  }

  return {
    getSettings,
    updateSettings,
    listEvents,
    getEventById,
    upsertEvent,
    setEventStatus,
    softDeleteEvent,
    restoreEvent,
    listPlaybooks,
    getPlaybookBySlug,
    upsertPlaybook,
    listIncidents,
    listIncidentActions,
    createIncidentFromPlaybook,
    createCustomIncident,
    updateIncidentDetails,
    addIncidentAction,
    updateIncidentActionState,
    transitionIncident,
    listActionLogs,
    listIncidentActionLogs,
    listSupplies,
    upsertSupplyItem,
    deleteSupplyItem,
    listVaultEntries,
    upsertVaultEntry,
    deleteVaultEntry,
    listEmergencyContacts,
    upsertEmergencyContact,
    reorderVaultEntries,
    listNotifications,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
    replaceScheduledAlarms,
    listScheduledAlarmIds,
    countPendingOutbox,
    runIntegrityCheck,
    listGuidanceStates,
    toggleGuidanceBookmark,
    recordGuidanceView,
    listChecklists,
    getChecklistById,
    listChecklistTasks,
    createChecklist,
    createChecklistFromPlaybook,
    addChecklistTask,
    updateChecklistTask,
    toggleChecklistTask,
    deleteChecklistTask,
    reorderChecklistTasks,
    resetChecklist,
    deleteChecklist,
    listHouseholdMembers,
    upsertHouseholdMember,
    deleteHouseholdMember,
    listRegionalResources,
    cacheRegionalResources,
    loadSnapshot,
    clearDataCategory,
    resetUserDataAndReseed,
  };
}

export type SafecalRepository = ReturnType<typeof createSafecalRepository>;
