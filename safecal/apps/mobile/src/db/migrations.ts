import type { SqliteExecutor } from './adapter';
import { DatabaseError } from './errors';
import { SAFECAL_SCHEMA_SQL } from './schema';

export interface DbMigration {
  version: number;
  name: string;
  sql: string;
  checksum: string;
}

/**
 * Deterministic lightweight FNV-1a hex checksum for migration drift detection.
 * Pure JS so it works identically in Hermes, iOS, Android, and Node tests.
 */
export function computeSqlChecksum(sql: string): string {
  const normalized = sql.replace(/\s+/g, ' ').trim();
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

const MIGRATION_V2_SQL = `
ALTER TABLE local_settings ADD COLUMN display_name TEXT NOT NULL DEFAULT 'Household Guest';
ALTER TABLE local_settings ADD COLUMN email TEXT;
ALTER TABLE local_settings ADD COLUMN household_type TEXT NOT NULL DEFAULT 'family';
ALTER TABLE local_settings ADD COLUMN selected_hazards_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE local_settings ADD COLUMN notifications_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN wake_lock_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN digest_day_of_week INTEGER NOT NULL DEFAULT 6;
ALTER TABLE local_settings ADD COLUMN digest_hour_local INTEGER NOT NULL DEFAULT 10;
ALTER TABLE local_settings ADD COLUMN quiet_hours_start TEXT;
ALTER TABLE local_settings ADD COLUMN quiet_hours_end TEXT;
ALTER TABLE local_settings ADD COLUMN last_export_preview TEXT;
ALTER TABLE local_settings ADD COLUMN updated_at_utc INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at_utc INTEGER NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  deep_link_uri TEXT NOT NULL,
  deleted_at_utc INTEGER
);
CREATE INDEX IF NOT EXISTS idx_notifications_created
  ON notifications(circle_id, deleted_at_utc, created_at_utc);
CREATE INDEX IF NOT EXISTS idx_incidents_circle_updated
  ON incidents(circle_id, deleted_at_utc, updated_at_utc);
`;

const MIGRATION_V3_SQL = `
ALTER TABLE calendar_events ADD COLUMN category TEXT NOT NULL DEFAULT 'general';
ALTER TABLE calendar_events ADD COLUMN checklist_json TEXT NOT NULL DEFAULT '[]';
CREATE INDEX IF NOT EXISTS idx_events_category
  ON calendar_events(circle_id, category, deleted_at_utc);
`;

const MIGRATION_V4_SQL = `
CREATE TABLE IF NOT EXISTS guidance_user_state (
  slug TEXT PRIMARY KEY,
  is_bookmarked INTEGER NOT NULL DEFAULT 0,
  is_offline_saved INTEGER NOT NULL DEFAULT 1,
  last_viewed_at_utc INTEGER,
  updated_at_utc INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_guidance_recent
  ON guidance_user_state(last_viewed_at_utc);
CREATE INDEX IF NOT EXISTS idx_guidance_bookmarked
  ON guidance_user_state(is_bookmarked);
`;

const MIGRATION_V5_SQL = `
CREATE TABLE IF NOT EXISTS action_checklists (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  slug TEXT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  phase TEXT NOT NULL DEFAULT 'prepare',
  source_playbook_slug TEXT,
  source_guidance_slug TEXT,
  source_event_id TEXT,
  source_incident_id TEXT,
  source_reference TEXT,
  is_system_template INTEGER NOT NULL DEFAULT 0,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_checklist_circle_slug
  ON action_checklists(circle_id, slug);
CREATE INDEX IF NOT EXISTS idx_checklists_phase
  ON action_checklists(circle_id, phase, deleted_at_utc);

CREATE TABLE IF NOT EXISTS checklist_tasks (
  id TEXT PRIMARY KEY,
  checklist_id TEXT NOT NULL REFERENCES action_checklists(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  priority TEXT NOT NULL DEFAULT 'normal',
  phase TEXT NOT NULL DEFAULT 'prepare',
  due_on TEXT,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at_utc INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_order
  ON checklist_tasks(checklist_id, deleted_at_utc, sort_order);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_due
  ON checklist_tasks(deleted_at_utc, is_completed, due_on);
`;

const MIGRATION_V6_SQL = `
ALTER TABLE local_settings ADD COLUMN notif_calendar_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN notif_checklist_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN notif_preparation_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN notif_incident_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN notif_sound_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN notif_vibration_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE local_settings ADD COLUMN default_reminder_min INTEGER NOT NULL DEFAULT 60;
ALTER TABLE notifications ADD COLUMN is_official INTEGER NOT NULL DEFAULT 0;
ALTER TABLE notifications ADD COLUMN source_name TEXT;
`;

const MIGRATION_V7_SQL = `
ALTER TABLE incidents ADD COLUMN category TEXT NOT NULL DEFAULT 'general';
ALTER TABLE incidents ADD COLUMN severity TEXT NOT NULL DEFAULT 'high';
ALTER TABLE incidents ADD COLUMN description TEXT;
ALTER TABLE incidents ADD COLUMN notes TEXT;
ALTER TABLE incidents ADD COLUMN source_calendar_event_id TEXT;
`;

const MIGRATION_V8_SQL = `
ALTER TABLE local_settings ADD COLUMN avatar_preset TEXT NOT NULL DEFAULT 'shield';
ALTER TABLE local_settings ADD COLUMN phone TEXT;
ALTER TABLE local_settings ADD COLUMN country_code TEXT NOT NULL DEFAULT 'US';
ALTER TABLE local_settings ADD COLUMN preferred_language TEXT NOT NULL DEFAULT 'en';
ALTER TABLE local_settings ADD COLUMN preferred_categories_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE local_settings ADD COLUMN preparedness_goal TEXT NOT NULL DEFAULT 'balanced';

CREATE TABLE IF NOT EXISTS household_members (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  notes TEXT,
  is_dependent INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at_utc INTEGER NOT NULL,
  deleted_at_utc INTEGER
);
CREATE INDEX IF NOT EXISTS idx_household_members_order
  ON household_members(circle_id, deleted_at_utc, sort_order);
`;

const MIGRATION_V9_SQL = `
CREATE TABLE IF NOT EXISTS regional_resources_cache (
  id TEXT PRIMARY KEY,
  region_code TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  agency_name TEXT NOT NULL,
  phone TEXT,
  official_url TEXT NOT NULL,
  offline_summary TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'verified',
  cached_at_utc INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_regional_resources_region
  ON regional_resources_cache(region_code, category);
`;

export const SAFECAL_MIGRATIONS: readonly DbMigration[] = [
  {
    version: 1,
    name: '001_initial_safecal_schema',
    sql: SAFECAL_SCHEMA_SQL,
    checksum: computeSqlChecksum(SAFECAL_SCHEMA_SQL),
  },
  {
    version: 2,
    name: '002_profile_notifications_and_prefs',
    sql: MIGRATION_V2_SQL,
    checksum: computeSqlChecksum(MIGRATION_V2_SQL),
  },
  {
    version: 3,
    name: '003_calendar_categories_and_checklists',
    sql: MIGRATION_V3_SQL,
    checksum: computeSqlChecksum(MIGRATION_V3_SQL),
  },
  {
    version: 4,
    name: '004_guidance_bookmarks_and_recent_views',
    sql: MIGRATION_V4_SQL,
    checksum: computeSqlChecksum(MIGRATION_V4_SQL),
  },
  {
    version: 5,
    name: '005_emergency_action_checklists',
    sql: MIGRATION_V5_SQL,
    checksum: computeSqlChecksum(MIGRATION_V5_SQL),
  },
  {
    version: 6,
    name: '006_notification_prefs_and_official_source',
    sql: MIGRATION_V6_SQL,
    checksum: computeSqlChecksum(MIGRATION_V6_SQL),
  },
  {
    version: 7,
    name: '007_incident_details_and_notes',
    sql: MIGRATION_V7_SQL,
    checksum: computeSqlChecksum(MIGRATION_V7_SQL),
  },
  {
    version: 8,
    name: '008_profile_personalization_and_household',
    sql: MIGRATION_V8_SQL,
    checksum: computeSqlChecksum(MIGRATION_V8_SQL),
  },
  {
    version: 9,
    name: '009_regional_resources_cache',
    sql: MIGRATION_V9_SQL,
    checksum: computeSqlChecksum(MIGRATION_V9_SQL),
  },
];

export const LATEST_SCHEMA_VERSION =
  SAFECAL_MIGRATIONS[SAFECAL_MIGRATIONS.length - 1]?.version ?? 0;

export interface MigrationResult {
  appliedVersions: number[];
  currentVersion: number;
}

/**
 * Safely runs pending migrations in version order.
 * - Tracks applied versions + checksums in `schema_migrations`.
 * - Each migration executes inside an atomic transaction (rolls back on error).
 * - Rejects tampered/mismatched checksums instead of silently mutating data.
 */
export function runMigrations(
  db: SqliteExecutor,
  migrations: readonly DbMigration[] = SAFECAL_MIGRATIONS,
  nowUtc: number = Date.now(),
): MigrationResult {
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        checksum TEXT NOT NULL,
        applied_at_utc INTEGER NOT NULL
      );
    `);

    const existingRows = db.getAll<{
      version: number;
      name: string;
      checksum: string;
    }>('SELECT version, name, checksum FROM schema_migrations ORDER BY version ASC');

    const appliedMap = new Map<number, { name: string; checksum: string }>();
    for (const row of existingRows) {
      appliedMap.set(Number(row.version), {
        name: String(row.name),
        checksum: String(row.checksum),
      });
    }

    const sorted = [...migrations].sort((a, b) => a.version - b.version);
    const appliedVersions: number[] = [];

    for (const migration of sorted) {
      const prior = appliedMap.get(migration.version);
      if (prior) {
        if (prior.checksum !== migration.checksum) {
          throw new DatabaseError({
            code: 'DB_MIGRATION_FAILED',
            coreCode: 'DB_MIGRATION_FAILED',
            recoverable: false,
            message: `Migration checksum mismatch for v${migration.version} (${migration.name}).`,
          });
        }
        continue;
      }

      db.transaction(() => {
        db.exec(migration.sql);
        db.run(
          `INSERT INTO schema_migrations (version, name, checksum, applied_at_utc)
           VALUES (?, ?, ?, ?)`,
          [migration.version, migration.name, migration.checksum, nowUtc],
        );
      });
      appliedVersions.push(migration.version);
    }

    const latestRow = db.getFirst<{ max_ver: number | null }>(
      'SELECT MAX(version) AS max_ver FROM schema_migrations',
    );
    return {
      appliedVersions,
      currentVersion: Number(latestRow?.max_ver ?? 0),
    };
  } catch (error) {
    if (error instanceof DatabaseError) throw error;
    throw new DatabaseError({
      code: 'DB_MIGRATION_FAILED',
      coreCode: 'DB_MIGRATION_FAILED',
      recoverable: false,
      message: 'Failed to apply local database migrations safely.',
      cause: error,
    });
  }
}

export function getCurrentSchemaVersion(db: SqliteExecutor): number {
  const row = db.getFirst<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'`,
  );
  if (!row) return 0;
  const maxRow = db.getFirst<{ max_ver: number | null }>(
    'SELECT MAX(version) AS max_ver FROM schema_migrations',
  );
  return Number(maxRow?.max_ver ?? 0);
}
