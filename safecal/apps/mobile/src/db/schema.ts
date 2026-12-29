import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * Drizzle ORM schema definitions for Safecal's encrypted SQLite/SQLCipher database.
 * All timestamps are UTC epoch milliseconds paired with explicit IANA timezone strings.
 *
 * This file is the single source of truth for BOTH:
 * - Drizzle ORM typed table definitions (used by `drizzle(opSqliteDb, { schema })`)
 * - Initial v1 DDL SQL (`SAFECAL_SCHEMA_SQL`, kept for backwards compatibility)
 */

export const schemaMigrationsTable = sqliteTable('schema_migrations', {
  version: integer('version').primaryKey(),
  name: text('name').notNull(),
  checksum: text('checksum').notNull(),
  appliedAtUtc: integer('applied_at_utc').notNull(),
});

export const localSettingsTable = sqliteTable('local_settings', {
  id: text('id').primaryKey(),
  themeMode: text('theme_mode').notNull().default('system'),
  incidentLightOverride: integer('incident_light_override').notNull().default(0),
  regionCode: text('region_code').notNull().default('US'),
  isGuest: integer('is_guest').notNull().default(1),
  biometricVaultLock: integer('biometric_vault_lock').notNull().default(0),
  onboardingDone: integer('onboarding_done').notNull().default(0),
  lastAlarmReconcileUtc: integer('last_alarm_reconcile_utc'),
  // Added in Migration v2: profile & notification preferences
  displayName: text('display_name').notNull().default('Household Guest'),
  email: text('email'),
  householdType: text('household_type').notNull().default('family'),
  selectedHazardsJson: text('selected_hazards_json').notNull().default('[]'),
  notificationsEnabled: integer('notifications_enabled').notNull().default(1),
  wakeLockEnabled: integer('wake_lock_enabled').notNull().default(1),
  digestDayOfWeek: integer('digest_day_of_week').notNull().default(6),
  digestHourLocal: integer('digest_hour_local').notNull().default(10),
  quietHoursStart: text('quiet_hours_start'),
  quietHoursEnd: text('quiet_hours_end'),
  // Added in Migration v6: granular notification preferences
  notifCalendarEnabled: integer('notif_calendar_enabled').notNull().default(1),
  notifChecklistEnabled: integer('notif_checklist_enabled').notNull().default(1),
  notifPreparationEnabled: integer('notif_preparation_enabled').notNull().default(1),
  notifIncidentEnabled: integer('notif_incident_enabled').notNull().default(1),
  notifSoundEnabled: integer('notif_sound_enabled').notNull().default(1),
  notifVibrationEnabled: integer('notif_vibration_enabled').notNull().default(1),
  defaultReminderMin: integer('default_reminder_min').notNull().default(60),
  // Added in Migration v8: profile & personalization fields
  avatarPreset: text('avatar_preset').notNull().default('shield'),
  phone: text('phone'),
  countryCode: text('country_code').notNull().default('US'),
  preferredLanguage: text('preferred_language').notNull().default('en'),
  preferredCategoriesJson: text('preferred_categories_json').notNull().default('[]'),
  preparednessGoal: text('preparedness_goal').notNull().default('balanced'),
  lastExportPreview: text('last_export_preview'),
  updatedAtUtc: integer('updated_at_utc').notNull().default(0),
});

export const circlesTable = sqliteTable('circles', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  regionCode: text('region_code').notNull(),
  createdAtUtc: integer('created_at_utc').notNull(),
  updatedAtUtc: integer('updated_at_utc').notNull(),
  deletedAtUtc: integer('deleted_at_utc'),
});

export const calendarEventsTable = sqliteTable(
  'calendar_events',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id')
      .notNull()
      .references(() => circlesTable.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    notes: text('notes'),
    category: text('category').notNull().default('general'),
    phase: text('phase').notNull(),
    priority: text('priority').notNull(),
    startAtUtc: integer('start_at_utc').notNull(),
    endAtUtc: integer('end_at_utc'),
    timezoneIana: text('timezone_iana').notNull(),
    isAllDay: integer('is_all_day').notNull().default(0),
    rrule: text('rrule'),
    status: text('status').notNull().default('pending'),
    completedAtUtc: integer('completed_at_utc'),
    sourceSupplyId: text('source_supply_id'),
    sourceIncidentId: text('source_incident_id'),
    reminderOffsetsJson: text('reminder_offsets_json').notNull().default('[]'),
    checklistJson: text('checklist_json').notNull().default('[]'),
    versionClock: integer('version_clock').notNull().default(1),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [
    index('idx_events_start').on(table.circleId, table.deletedAtUtc, table.startAtUtc),
    index('idx_events_status').on(table.status, table.phase),
  ],
);

export const playbooksTable = sqliteTable(
  'playbooks',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id'),
    slug: text('slug').notNull(),
    version: integer('version').notNull(),
    category: text('category').notNull(),
    title: text('title').notNull(),
    anchorLabel: text('anchor_label').notNull(),
    defaultMode: text('default_mode').notNull(),
    disclaimerLevel: text('disclaimer_level').notNull(),
    reviewDate: text('review_date').notNull(),
    isSystemTemplate: integer('is_system_template').notNull().default(0),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [uniqueIndex('uniq_playbook_slug_ver').on(table.slug, table.version)],
);

export const playbookStepsTable = sqliteTable(
  'playbook_steps',
  {
    id: text('id').primaryKey(),
    playbookId: text('playbook_id')
      .notNull()
      .references(() => playbooksTable.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
    offsetMinutes: integer('offset_minutes').notNull(),
    phase: text('phase').notNull(),
    priority: text('priority').notNull(),
    roleTag: text('role_tag').notNull(),
    title: text('title').notNull(),
    bulletsJson: text('bullets_json').notNull(),
    isCritical: integer('is_critical').notNull().default(0),
    escalationAfterMin: integer('escalation_after_min'),
  },
  (table) => [index('idx_steps_playbook').on(table.playbookId, table.sortOrder)],
);

export const incidentsTable = sqliteTable(
  'incidents',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id')
      .notNull()
      .references(() => circlesTable.id, { onDelete: 'cascade' }),
    sourcePlaybookId: text('source_playbook_id'),
    playbookSlug: text('playbook_slug'),
    playbookVersion: integer('playbook_version'),
    title: text('title').notNull(),
    // Added in Migration v7: incident category, severity, user details & calendar link
    category: text('category').notNull().default('general'),
    severity: text('severity').notNull().default('high'),
    description: text('description'),
    notes: text('notes'),
    sourceCalendarEventId: text('source_calendar_event_id'),
    state: text('state').notNull(),
    anchorTimeUtc: integer('anchor_time_utc').notNull(),
    timezoneIana: text('timezone_iana').notNull(),
    startedAtUtc: integer('started_at_utc'),
    resolvedAtUtc: integer('resolved_at_utc'),
    versionClock: integer('version_clock').notNull().default(1),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [index('idx_incidents_state').on(table.state, table.anchorTimeUtc)],
);

export const incidentActionsTable = sqliteTable(
  'incident_actions',
  {
    id: text('id').primaryKey(),
    incidentId: text('incident_id')
      .notNull()
      .references(() => incidentsTable.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
    offsetMinutes: integer('offset_minutes').notNull(),
    dueAtUtc: integer('due_at_utc').notNull(),
    phase: text('phase').notNull(),
    priority: text('priority').notNull(),
    roleTag: text('role_tag').notNull(),
    title: text('title').notNull(),
    bulletsJson: text('bullets_json').notNull(),
    isCritical: integer('is_critical').notNull().default(0),
    escalationAfterMin: integer('escalation_after_min'),
    state: text('state').notNull().default('pending'),
    deferredUntilUtc: integer('deferred_until_utc'),
    completedAtUtc: integer('completed_at_utc'),
    note: text('note'),
    versionClock: integer('version_clock').notNull().default(1),
    updatedAtUtc: integer('updated_at_utc').notNull(),
  },
  (table) => [
    index('idx_inc_actions_due').on(table.incidentId, table.sortOrder),
    index('idx_inc_actions_state').on(table.state, table.dueAtUtc),
  ],
);

export const actionEventLogTable = sqliteTable(
  'action_event_log',
  {
    id: text('id').primaryKey(),
    opId: text('op_id').notNull().unique(),
    incidentActionId: text('incident_action_id')
      .notNull()
      .references(() => incidentActionsTable.id, { onDelete: 'cascade' }),
    actorId: text('actor_id'),
    eventType: text('event_type').notNull(),
    payloadJson: text('payload_json'),
    occurredAtUtc: integer('occurred_at_utc').notNull(),
  },
  (table) => [
    index('idx_log_action').on(table.incidentActionId, table.occurredAtUtc),
  ],
);

export const supplyItemsTable = sqliteTable(
  'supply_items',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id')
      .notNull()
      .references(() => circlesTable.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category').notNull(),
    quantity: integer('quantity').notNull().default(1),
    unit: text('unit'),
    expiresOn: text('expires_on').notNull(),
    leadTimeDays: integer('lead_time_days').notNull().default(30),
    locationNote: text('location_note'),
    renewalEventId: text('renewal_event_id'),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [index('idx_supplies_expiry').on(table.circleId, table.expiresOn)],
);

export const vaultEntriesTable = sqliteTable(
  'vault_entries',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id')
      .notNull()
      .references(() => circlesTable.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    payloadJson: text('payload_json').notNull(),
    photoLocalUri: text('photo_local_uri'),
    isLocked: integer('is_locked').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [index('idx_vault_kind').on(table.circleId, table.kind, table.sortOrder)],
);

export const notificationsTable = sqliteTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id')
      .notNull()
      .references(() => circlesTable.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    category: text('category').notNull(),
    createdAtUtc: integer('created_at_utc').notNull(),
    read: integer('read').notNull().default(0),
    deepLinkUri: text('deep_link_uri').notNull(),
    isOfficial: integer('is_official').notNull().default(0),
    sourceName: text('source_name'),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [
    index('idx_notifications_created').on(table.circleId, table.deletedAtUtc, table.createdAtUtc),
  ],
);

export const scheduledAlarmsTable = sqliteTable('scheduled_alarms', {
  alarmId: text('alarm_id').primaryKey(),
  osNotificationId: text('os_notification_id').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  fireAtUtc: integer('fire_at_utc').notNull(),
  priorityScore: integer('priority_score').notNull(),
  channel: text('channel').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  deepLinkUri: text('deep_link_uri').notNull(),
});

export const outboxMutationsTable = sqliteTable('outbox_mutations', {
  opId: text('op_id').primaryKey(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  operation: text('operation').notNull(),
  payloadJson: text('payload_json').notNull(),
  createdAtUtc: integer('created_at_utc').notNull(),
  retryCount: integer('retry_count').notNull().default(0),
  lastError: text('last_error'),
});

// Added in Migration v4: persistent guidance bookmarks & recent views
export const guidanceUserStateTable = sqliteTable('guidance_user_state', {
  slug: text('slug').primaryKey(),
  isBookmarked: integer('is_bookmarked').notNull().default(0),
  isOfflineSaved: integer('is_offline_saved').notNull().default(1),
  lastViewedAtUtc: integer('last_viewed_at_utc'),
  updatedAtUtc: integer('updated_at_utc').notNull(),
});

// Added in Migration v5: persistent emergency action checklists & tasks
export const actionChecklistsTable = sqliteTable(
  'action_checklists',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id')
      .notNull()
      .references(() => circlesTable.id, { onDelete: 'cascade' }),
    slug: text('slug'),
    category: text('category').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    phase: text('phase').notNull().default('prepare'),
    sourcePlaybookSlug: text('source_playbook_slug'),
    sourceGuidanceSlug: text('source_guidance_slug'),
    sourceEventId: text('source_event_id'),
    sourceIncidentId: text('source_incident_id'),
    sourceReference: text('source_reference'),
    isSystemTemplate: integer('is_system_template').notNull().default(0),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [
    uniqueIndex('uniq_checklist_circle_slug').on(table.circleId, table.slug),
    index('idx_checklists_phase').on(table.circleId, table.phase, table.deletedAtUtc),
  ],
);

export const checklistTasksTable = sqliteTable(
  'checklist_tasks',
  {
    id: text('id').primaryKey(),
    checklistId: text('checklist_id')
      .notNull()
      .references(() => actionChecklistsTable.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    notes: text('notes'),
    priority: text('priority').notNull().default('normal'),
    phase: text('phase').notNull().default('prepare'),
    dueOn: text('due_on'),
    isCompleted: integer('is_completed').notNull().default(0),
    completedAtUtc: integer('completed_at_utc'),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [
    index('idx_checklist_tasks_order').on(table.checklistId, table.deletedAtUtc, table.sortOrder),
    index('idx_checklist_tasks_due').on(table.deletedAtUtc, table.isCompleted, table.dueOn),
  ],
);

// Added in Migration v8: household members persisted offline
export const householdMembersTable = sqliteTable(
  'household_members',
  {
    id: text('id').primaryKey(),
    circleId: text('circle_id')
      .notNull()
      .references(() => circlesTable.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    relationship: text('relationship').notNull(),
    phone: text('phone'),
    email: text('email'),
    notes: text('notes'),
    isDependent: integer('is_dependent').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAtUtc: integer('updated_at_utc').notNull(),
    deletedAtUtc: integer('deleted_at_utc'),
  },
  (table) => [
    index('idx_household_members_order').on(table.circleId, table.deletedAtUtc, table.sortOrder),
  ],
);

// Added in Migration v9: offline cache of verified regional emergency resources
export const regionalResourcesCacheTable = sqliteTable(
  'regional_resources_cache',
  {
    id: text('id').primaryKey(),
    regionCode: text('region_code').notNull(),
    category: text('category').notNull(),
    title: text('title').notNull(),
    agencyName: text('agency_name').notNull(),
    phone: text('phone'),
    officialUrl: text('official_url').notNull(),
    offlineSummary: text('offline_summary').notNull(),
    verifiedAt: text('verified_at').notNull(),
    status: text('status').notNull().default('verified'),
    cachedAtUtc: integer('cached_at_utc').notNull(),
  },
  (table) => [
    index('idx_regional_resources_region').on(table.regionCode, table.category),
  ],
);

export const drizzleSchema = {
  schemaMigrationsTable,
  localSettingsTable,
  circlesTable,
  calendarEventsTable,
  playbooksTable,
  playbookStepsTable,
  incidentsTable,
  incidentActionsTable,
  actionEventLogTable,
  supplyItemsTable,
  vaultEntriesTable,
  notificationsTable,
  scheduledAlarmsTable,
  outboxMutationsTable,
  guidanceUserStateTable,
  actionChecklistsTable,
  checklistTasksTable,
  householdMembersTable,
  regionalResourcesCacheTable,
};

/**
 * Legacy v1 DDL SQL preserved as Migration v1 baseline.
 */
export const SAFECAL_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS local_settings (
  id TEXT PRIMARY KEY CHECK (id = 'singleton'),
  theme_mode TEXT NOT NULL DEFAULT 'system',
  incident_light_override INTEGER NOT NULL DEFAULT 0,
  region_code TEXT NOT NULL DEFAULT 'US',
  is_guest INTEGER NOT NULL DEFAULT 1,
  biometric_vault_lock INTEGER NOT NULL DEFAULT 0,
  onboarding_done INTEGER NOT NULL DEFAULT 0,
  last_alarm_reconcile_utc INTEGER
);

CREATE TABLE IF NOT EXISTS circles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  region_code TEXT NOT NULL,
  created_at_utc INTEGER NOT NULL,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  phase TEXT NOT NULL,
  priority TEXT NOT NULL,
  start_at_utc INTEGER NOT NULL,
  end_at_utc INTEGER,
  timezone_iana TEXT NOT NULL,
  is_all_day INTEGER NOT NULL DEFAULT 0,
  rrule TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  completed_at_utc INTEGER,
  source_supply_id TEXT,
  source_incident_id TEXT,
  reminder_offsets_json TEXT NOT NULL DEFAULT '[]',
  version_clock INTEGER NOT NULL DEFAULT 1,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);
CREATE INDEX IF NOT EXISTS idx_events_start ON calendar_events(circle_id, deleted_at_utc, start_at_utc);
CREATE INDEX IF NOT EXISTS idx_events_status ON calendar_events(status, phase);

CREATE TABLE IF NOT EXISTS playbooks (
  id TEXT PRIMARY KEY,
  circle_id TEXT,
  slug TEXT NOT NULL,
  version INTEGER NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  anchor_label TEXT NOT NULL,
  default_mode TEXT NOT NULL,
  disclaimer_level TEXT NOT NULL,
  review_date TEXT NOT NULL,
  is_system_template INTEGER NOT NULL DEFAULT 0,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER,
  UNIQUE(slug, version)
);

CREATE TABLE IF NOT EXISTS playbook_steps (
  id TEXT PRIMARY KEY,
  playbook_id TEXT NOT NULL REFERENCES playbooks(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  offset_minutes INTEGER NOT NULL,
  phase TEXT NOT NULL,
  priority TEXT NOT NULL,
  role_tag TEXT NOT NULL,
  title TEXT NOT NULL,
  bullets_json TEXT NOT NULL,
  is_critical INTEGER NOT NULL DEFAULT 0,
  escalation_after_min INTEGER
);
CREATE INDEX IF NOT EXISTS idx_steps_playbook ON playbook_steps(playbook_id, sort_order);

CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  source_playbook_id TEXT,
  playbook_slug TEXT,
  playbook_version INTEGER,
  title TEXT NOT NULL,
  state TEXT NOT NULL,
  anchor_time_utc INTEGER NOT NULL,
  timezone_iana TEXT NOT NULL,
  started_at_utc INTEGER,
  resolved_at_utc INTEGER,
  version_clock INTEGER NOT NULL DEFAULT 1,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);
CREATE INDEX IF NOT EXISTS idx_incidents_state ON incidents(state, anchor_time_utc);

CREATE TABLE IF NOT EXISTS incident_actions (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  offset_minutes INTEGER NOT NULL,
  due_at_utc INTEGER NOT NULL,
  phase TEXT NOT NULL,
  priority TEXT NOT NULL,
  role_tag TEXT NOT NULL,
  title TEXT NOT NULL,
  bullets_json TEXT NOT NULL,
  is_critical INTEGER NOT NULL DEFAULT 0,
  escalation_after_min INTEGER,
  state TEXT NOT NULL DEFAULT 'pending',
  deferred_until_utc INTEGER,
  completed_at_utc INTEGER,
  note TEXT,
  version_clock INTEGER NOT NULL DEFAULT 1,
  updated_at_utc INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inc_actions_due ON incident_actions(incident_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_inc_actions_state ON incident_actions(state, due_at_utc);

CREATE TABLE IF NOT EXISTS action_event_log (
  id TEXT PRIMARY KEY,
  op_id TEXT NOT NULL UNIQUE,
  incident_action_id TEXT NOT NULL REFERENCES incident_actions(id) ON DELETE CASCADE,
  actor_id TEXT,
  event_type TEXT NOT NULL,
  payload_json TEXT,
  occurred_at_utc INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_log_action ON action_event_log(incident_action_id, occurred_at_utc);

CREATE TABLE IF NOT EXISTS supply_items (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit TEXT,
  expires_on TEXT NOT NULL,
  lead_time_days INTEGER NOT NULL DEFAULT 30,
  location_note TEXT,
  renewal_event_id TEXT,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);
CREATE INDEX IF NOT EXISTS idx_supplies_expiry ON supply_items(circle_id, expires_on);

CREATE TABLE IF NOT EXISTS vault_entries (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  payload_json TEXT NOT NULL,
  photo_local_uri TEXT,
  is_locked INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);
CREATE INDEX IF NOT EXISTS idx_vault_kind ON vault_entries(circle_id, kind, sort_order);

CREATE TABLE IF NOT EXISTS scheduled_alarms (
  alarm_id TEXT PRIMARY KEY,
  os_notification_id TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  fire_at_utc INTEGER NOT NULL,
  priority_score INTEGER NOT NULL,
  channel TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  deep_link_uri TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox_mutations (
  op_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at_utc INTEGER NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);
` as const;
