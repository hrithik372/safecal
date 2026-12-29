import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
import {
  createSafecalBackup,
  validateSafecalBackup,
} from '../src/db/backup';
import {
  auditDatabaseConsistency,
  repairSafeConsistencyIssues,
  retryableDbWrite,
} from '../src/db/diagnostics';
import {
  DatabaseError,
  isTransientBusyError,
  toSafeDatabaseErrorMessage,
} from '../src/db/errors';
import {
  LATEST_SCHEMA_VERSION,
  SAFECAL_MIGRATIONS,
  getCurrentSchemaVersion,
  runMigrations,
} from '../src/db/migrations';
import { createSafecalRepository } from '../src/db/repository';
import { seedDatabaseIfNeeded } from '../src/db/seed';
import {
  compactOutboxMutations,
  createOfflineOnlySyncAdapter,
  syncMergeResolvers,
} from '../src/services/syncEngine';

function createDiskExecutor(filePath: string): SqliteExecutor {
  const raw = new DatabaseSync(filePath);
  let depth = 0;
  return {
    exec: (sql) => raw.exec(sql),
    run: (sql, params?: readonly SqlParam[]) => {
      const res = raw.prepare(sql).run(...(params ?? []));
      return { changes: Number(res.changes) };
    },
    getFirst: <T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) =>
      (raw.prepare(sql).get(...(params ?? [])) as T | undefined) ?? null,
    getAll: <T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) =>
      raw.prepare(sql).all(...(params ?? [])) as T[],
    transaction: <T,>(fn: () => T): T => {
      const root = depth === 0;
      const sp = `sp_${depth}`;
      depth += 1;
      try {
        raw.exec(root ? 'BEGIN IMMEDIATE;' : `SAVEPOINT ${sp};`);
        const res = fn();
        raw.exec(root ? 'COMMIT;' : `RELEASE SAVEPOINT ${sp};`);
        return res;
      } catch (e) {
        try {
          raw.exec(root ? 'ROLLBACK;' : `ROLLBACK TO SAVEPOINT ${sp}; RELEASE SAVEPOINT ${sp};`);
        } catch {
          // ignore
        }
        throw e;
      } finally {
        depth -= 1;
      }
    },
    close: () => raw.close(),
  };
}

describe('Offline reliability, migration safety, consistency repair & sync readiness', () => {
  it('preserves existing user data when upgrading stepwise from schema v1 to latest v9', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-mig-v1v9-'));
    const file = path.join(dir, 'upgrade.db');
    const now = Date.UTC(2026, 11, 29, 13, 0, 0);

    try {
      const db = createDiskExecutor(file);
      // Apply ONLY v1 initially
      runMigrations(db, [SAFECAL_MIGRATIONS[0]!], now);
      expect(getCurrentSchemaVersion(db)).toBe(1);

      // Insert legacy v1 user records
      db.run(
        `INSERT INTO local_settings (id, theme_mode, region_code, onboarding_done)
         VALUES ('singleton', 'dark', 'CA', 1)`,
      );
      db.run(
        `INSERT INTO circles (id, name, type, region_code, created_at_utc, updated_at_utc)
         VALUES ('personal', 'My Household', 'personal', 'CA', ?, ?)`,
        [now, now],
      );
      db.run(
        `INSERT INTO calendar_events (
          id, circle_id, title, phase, priority, start_at_utc, timezone_iana, updated_at_utc
        ) VALUES ('evt-legacy', 'personal', 'Legacy winter check', 'prepare', 'high', ?, 'America/Toronto', ?)`,
        [now + 86_400_000, now],
      );

      // Upgrade v1 -> v9
      const upgraded = runMigrations(db, SAFECAL_MIGRATIONS, now + 1000);
      expect(upgraded.appliedVersions).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
      expect(getCurrentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db, { nowUtc: now + 1000, timezoneIana: 'UTC', seedStarterData: false });
      const repo = createSafecalRepository(db);

      // Legacy user data survives intact with safe defaults
      expect(repo.getSettings().regionCode).toBe('CA');
      expect(repo.getSettings().themeMode).toBe('dark');
      expect(repo.getSettings().preferredLanguage).toBe('en');
      expect(repo.getEventById('evt-legacy')?.title).toBe('Legacy winter check');
      expect(repo.getEventById('evt-legacy')?.category).toBe('general');

      db.close();
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch {
        // ignore transient Windows lock
      }
    }
  });

  it('audits consistency, repairs dangling links non-destructively, and compacts outbox safely', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-audit-'));
    const file = path.join(dir, 'audit.db');
    const now = Date.UTC(2026, 11, 29, 13, 15, 0);

    try {
      const db = createDiskExecutor(file);
      runMigrations(db, SAFECAL_MIGRATIONS, now);
      seedDatabaseIfNeeded(db, { nowUtc: now, timezoneIana: 'UTC' });
      const repo = createSafecalRepository(db);

      // Start clean
      expect(auditDatabaseConsistency(db, now).healthy).toBe(true);

      // Create incident linked to evt-smoke, then soft-delete evt-smoke
      const inc = repo.createCustomIncident({
        title: 'Smoke Check Incident',
        category: 'fire_safety',
        severity: 'high',
        sourceCalendarEventId: 'evt-smoke',
        timezoneIana: 'UTC',
        nowUtc: now,
      });
      repo.softDeleteEvent('evt-smoke', now + 100);

      // Inject duplicate contact phone directly to verify detection
      db.run(
        `INSERT INTO vault_entries (id, circle_id, kind, title, subtitle, payload_json, is_locked, sort_order, updated_at_utc)
         VALUES ('dup-c1', 'personal', 'contact', 'A', 'Family', '{"detail":"","phone":"+1-555-000-1111"}', 0, 1, ?),
                ('dup-c2', 'personal', 'contact', 'B', 'Friend', '{"detail":"","phone":"15550001111"}', 0, 2, ?)`,
        [now, now],
      );

      const badAudit = auditDatabaseConsistency(db, now + 200);
      expect(badAudit.healthy).toBe(false);
      expect(badAudit.brokenIncidentEventLinks).toBe(1);
      expect(badAudit.duplicateContactPhones).toBe(1);

      // Non-destructive repair clears dangling link WITHOUT deleting the incident or contacts
      const repair = repairSafeConsistencyIssues(db, now + 300);
      expect(repair.clearedBrokenEventLinks).toBe(1);
      const stillExists = repo.listIncidents().find((i) => i.id === inc.incident.id);
      expect(stillExists).toBeDefined();
      expect(stillExists?.sourceCalendarEventId).toBeNull();

      // Outbox compaction collapses repeated upserts while preserving append_log
      repo.updateIncidentDetails(inc.incident.id, { notes: 'v1' }, now + 400);
      repo.updateIncidentDetails(inc.incident.id, { notes: 'v2' }, now + 500);
      const beforeCompact = repo.countPendingOutbox();
      const compacted = compactOutboxMutations(db);
      expect(compacted.removedCount).toBeGreaterThanOrEqual(2);
      expect(compacted.remainingCount).toBeLessThan(beforeCompact);

      // Duplicate ID rejection in backup validation
      const bak = createSafecalBackup(repo, LATEST_SCHEMA_VERSION, now + 600);
      const dupBak = structuredClone(bak);
      dupBak.data.events.push(dupBak.data.events[0]!);
      const check = validateSafecalBackup(JSON.stringify(dupBak));
      expect(check.ok).toBe(false);
      if (!check.ok) {
        expect(check.error).toContain('Duplicate event ID');
      }

      db.close();
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch {
        // ignore transient Windows lock
      }
    }
  });

  it('retries transient SQLITE_BUSY errors, maps safe messages, and stays strictly offline-only for sync', async () => {
    expect(isTransientBusyError(new Error('SQLITE_BUSY: database is locked'))).toBe(true);
    expect(isTransientBusyError(new Error('UNIQUE constraint failed'))).toBe(false);
    expect(toSafeDatabaseErrorMessage(new Error('database is locked'))).toContain('temporarily busy');
    expect(
      toSafeDatabaseErrorMessage(new DatabaseError({ code: 'DB_BUSY', message: 'internal' })),
    ).toContain('temporarily busy');

    let calls = 0;
    const result = retryableDbWrite(() => {
      calls += 1;
      if (calls === 1) throw new Error('SQLITE_BUSY');
      return 'recovered';
    });
    expect(result).toBe('recovered');
    expect(calls).toBe(2);

    // Offline-only sync adapter never makes network requests
    const adapter = createOfflineOnlySyncAdapter();
    expect(adapter.kind).toBe('offline_only');
    expect(await adapter.pushMutations([])).toEqual({ acceptedOpIds: [], rejected: [] });
    expect(await adapter.pullChanges(null)).toEqual({ nextCursor: null, events: [], actionLogs: [] });

    // Safety-first merge keeps 'blocked' over concurrent stale 'pending'
    expect(
      syncMergeResolvers.resolveActionState(
        { state: 'pending', updatedAtUtc: 1000, actorId: 'a' },
        { state: 'blocked', updatedAtUtc: 1000, actorId: 'b' },
      ),
    ).toBe('blocked');
  });
});
