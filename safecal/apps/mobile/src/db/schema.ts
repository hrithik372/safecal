/**
 * SQLite / SQLCipher DDL Contract (Sprint 2 will bind to Drizzle + op-sqlite).
 * All timestamps are UTC epoch milliseconds paired with IANA timezone strings.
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
