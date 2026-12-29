import { extractPhoneDigits } from '@safecal/core';
import type { SqliteExecutor } from './adapter';
import { isTransientBusyError } from './errors';
import { parseJsonSafe } from './validation';

export interface DataConsistencyReport {
  checkedAtUtc: number;
  schemaVersion: number;
  quickCheckOk: boolean;
  quickCheckDetail: string;
  foreignKeyViolations: number;
  orphanedIncidentActions: number;
  orphanedChecklistTasks: number;
  brokenIncidentEventLinks: number;
  duplicateContactPhones: number;
  pendingOutboxCount: number;
  failedOutboxCount: number;
  lastAlarmReconcileUtc: number | null;
  healthy: boolean;
  issues: string[];
}

export interface ConsistencyRepairResult {
  clearedBrokenEventLinks: number;
  removedOrphanedActions: number;
  removedOrphanedTasks: number;
  summary: string;
}

/**
 * Retries a local synchronous database write if SQLite reports a transient
 * busy/locked error. Never swallows corruption or validation errors.
 */
export function retryableDbWrite<T>(fn: () => T, maxAttempts = 2): T {
  let attempt = 0;
  let lastErr: unknown;
  while (attempt < maxAttempts) {
    try {
      return fn();
    } catch (error) {
      lastErr = error;
      if (!isTransientBusyError(error) || attempt + 1 >= maxAttempts) {
        throw error;
      }
      attempt += 1;
    }
  }
  throw lastErr;
}

/**
 * Audits database integrity and cross-module relational consistency without
 * mutating any user data.
 */
export function auditDatabaseConsistency(
  db: SqliteExecutor,
  nowUtc: number = Date.now(),
): DataConsistencyReport {
  const issues: string[] = [];

  const verRow = db.getFirst<{ max_ver: number | null }>(
    `SELECT MAX(version) AS max_ver FROM schema_migrations`,
  );
  const schemaVersion = Number(verRow?.max_ver ?? 0);

  const checkRow = db.getFirst<{ quick_check: string }>(`PRAGMA quick_check`);
  const quickCheckDetail = String(checkRow?.quick_check ?? 'unknown');
  const quickCheckOk = quickCheckDetail.toLowerCase() === 'ok';
  if (!quickCheckOk) {
    issues.push(`SQLite integrity check reported: ${quickCheckDetail}`);
  }

  let foreignKeyViolations = 0;
  try {
    const fkRows = db.getAll<Record<string, unknown>>(`PRAGMA foreign_key_check`);
    foreignKeyViolations = fkRows.length;
    if (foreignKeyViolations > 0) {
      issues.push(`${foreignKeyViolations} foreign-key violation(s) detected.`);
    }
  } catch {
    // Some SQLite wrappers restrict pragma result rows; skip gracefully.
  }

  const orphanActRow = db.getFirst<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM incident_actions a
     LEFT JOIN incidents i ON i.id = a.incident_id
     WHERE i.id IS NULL`,
  );
  const orphanedIncidentActions = Number(orphanActRow?.cnt ?? 0);
  if (orphanedIncidentActions > 0) {
    issues.push(`${orphanedIncidentActions} orphaned incident action(s) missing parent incident.`);
  }

  const orphanTaskRow = db.getFirst<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM checklist_tasks t
     LEFT JOIN action_checklists c ON c.id = t.checklist_id
     WHERE c.id IS NULL`,
  );
  const orphanedChecklistTasks = Number(orphanTaskRow?.cnt ?? 0);
  if (orphanedChecklistTasks > 0) {
    issues.push(`${orphanedChecklistTasks} orphaned checklist task(s) missing parent checklist.`);
  }

  let brokenIncidentEventLinks = 0;
  try {
    const brokenRow = db.getFirst<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM incidents i
       LEFT JOIN calendar_events e ON e.id = i.source_calendar_event_id AND e.deleted_at_utc IS NULL
       WHERE i.source_calendar_event_id IS NOT NULL AND e.id IS NULL AND i.deleted_at_utc IS NULL`,
    );
    brokenIncidentEventLinks = Number(brokenRow?.cnt ?? 0);
    if (brokenIncidentEventLinks > 0) {
      issues.push(`${brokenIncidentEventLinks} incident(s) reference deleted or missing calendar events.`);
    }
  } catch {
    // Pre-v7 schemas do not have source_calendar_event_id
  }

  // Detect duplicate normalized contact phone numbers
  const contactRows = db.getAll<{ payload_json: string }>(
    `SELECT payload_json FROM vault_entries WHERE kind = 'contact' AND deleted_at_utc IS NULL`,
  );
  const seenDigits = new Set<string>();
  let duplicateContactPhones = 0;
  for (const row of contactRows) {
    const parsed = parseJsonSafe<{ phone?: string }>(row.payload_json, {});
    const digits = parsed.phone ? extractPhoneDigits(parsed.phone) : '';
    if (!digits) continue;
    if (seenDigits.has(digits)) {
      duplicateContactPhones += 1;
    } else {
      seenDigits.add(digits);
    }
  }
  if (duplicateContactPhones > 0) {
    issues.push(`${duplicateContactPhones} duplicate contact phone number(s) found.`);
  }

  const outboxRow = db.getFirst<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM outbox_mutations`,
  );
  const failedOutboxRow = db.getFirst<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM outbox_mutations WHERE retry_count > 0`,
  );
  const settingsRow = db.getFirst<{ last_alarm_reconcile_utc: number | null }>(
    `SELECT last_alarm_reconcile_utc FROM local_settings LIMIT 1`,
  );

  const healthy =
    quickCheckOk &&
    foreignKeyViolations === 0 &&
    orphanedIncidentActions === 0 &&
    orphanedChecklistTasks === 0 &&
    brokenIncidentEventLinks === 0 &&
    duplicateContactPhones === 0;

  return {
    checkedAtUtc: nowUtc,
    schemaVersion,
    quickCheckOk,
    quickCheckDetail,
    foreignKeyViolations,
    orphanedIncidentActions,
    orphanedChecklistTasks,
    brokenIncidentEventLinks,
    duplicateContactPhones,
    pendingOutboxCount: Number(outboxRow?.cnt ?? 0),
    failedOutboxCount: Number(failedOutboxRow?.cnt ?? 0),
    lastAlarmReconcileUtc:
      settingsRow?.last_alarm_reconcile_utc == null
        ? null
        : Number(settingsRow.last_alarm_reconcile_utc),
    healthy,
    issues,
  };
}

/**
 * Performs safe, non-destructive repairs inside an atomic transaction:
 * - Clears dangling `source_calendar_event_id` links without deleting incidents.
 * - Removes truly parentless orphan rows whose parent table row no longer exists.
 * Never alters or deletes valid user records or duplicate contacts (leaves contact merge to user).
 */
export function repairSafeConsistencyIssues(
  db: SqliteExecutor,
  nowUtc: number = Date.now(),
): ConsistencyRepairResult {
  return db.transaction(() => {
    let clearedBrokenEventLinks = 0;
    try {
      const linkRes = db.run(
        `UPDATE incidents
         SET source_calendar_event_id = NULL, updated_at_utc = ?
         WHERE source_calendar_event_id IS NOT NULL
           AND id IN (
             SELECT i.id FROM incidents i
             LEFT JOIN calendar_events e
               ON e.id = i.source_calendar_event_id AND e.deleted_at_utc IS NULL
             WHERE i.source_calendar_event_id IS NOT NULL AND e.id IS NULL
           )`,
        [nowUtc],
      );
      clearedBrokenEventLinks = linkRes.changes;
    } catch {
      clearedBrokenEventLinks = 0;
    }

    const actRes = db.run(
      `DELETE FROM incident_actions
       WHERE id IN (
         SELECT a.id FROM incident_actions a
         LEFT JOIN incidents i ON i.id = a.incident_id
         WHERE i.id IS NULL
       )`,
    );
    const taskRes = db.run(
      `DELETE FROM checklist_tasks
       WHERE id IN (
         SELECT t.id FROM checklist_tasks t
         LEFT JOIN action_checklists c ON c.id = t.checklist_id
         WHERE c.id IS NULL
       )`,
    );

    return {
      clearedBrokenEventLinks,
      removedOrphanedActions: actRes.changes,
      removedOrphanedTasks: taskRes.changes,
      summary: `Repaired ${clearedBrokenEventLinks} dangling link(s), ${actRes.changes} orphan action(s), and ${taskRes.changes} orphan task(s).`,
    };
  });
}
