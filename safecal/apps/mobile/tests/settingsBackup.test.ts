import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
import {
  BACKUP_FORMAT_ID,
  BACKUP_FORMAT_VERSION,
  createSafecalBackup,
  restoreSafecalBackup,
  validateSafecalBackup,
} from '../src/db/backup';
import {
  LATEST_SCHEMA_VERSION,
  SAFECAL_MIGRATIONS,
  runMigrations,
} from '../src/db/migrations';
import { createSafecalRepository } from '../src/db/repository';
import { seedDatabaseIfNeeded } from '../src/db/seed';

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

describe('Settings persistence, local backup/restore validation & selective deletion', () => {
  it('rejects malformed, wrong-format, wrong-version, and referentially broken backups', () => {
    expect(validateSafecalBackup('')).toEqual({
      ok: false,
      error: 'Backup content is empty.',
    });
    expect(validateSafecalBackup('{bad json').ok).toBe(false);
    expect(validateSafecalBackup(JSON.stringify({ format: 'other' })).ok).toBe(false);
    expect(
      validateSafecalBackup(
        JSON.stringify({ format: BACKUP_FORMAT_ID, version: 99 }),
      ).ok,
    ).toBe(false);

    // Build a valid backup first, then corrupt an incidentId reference
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-bak-val-'));
    const file = path.join(dir, 'val.db');
    try {
      const db = createDiskExecutor(file);
      runMigrations(db, SAFECAL_MIGRATIONS, 1000);
      seedDatabaseIfNeeded(db, { nowUtc: 1000, timezoneIana: 'UTC' });
      const repo = createSafecalRepository(db);
      const customInc = repo.createCustomIncident({
        title: 'Test Leak',
        category: 'flood_rain',
        severity: 'high',
        timezoneIana: 'UTC',
        nowUtc: 1000,
      });
      expect(customInc.actions.length).toBeGreaterThan(0);

      const backup = createSafecalBackup(repo, LATEST_SCHEMA_VERSION, 2000);
      expect(backup.format).toBe(BACKUP_FORMAT_ID);
      expect(backup.version).toBe(BACKUP_FORMAT_VERSION);

      const corrupted = structuredClone(backup);
      corrupted.data.incidentActions[0]!.incidentId = 'missing-inc-id';
      const check = validateSafecalBackup(JSON.stringify(corrupted));
      expect(check.ok).toBe(false);
      if (!check.ok) {
        expect(check.error).toContain('missing incident');
      }

      db.close();
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch {
        // Ignore transient Windows handle release delay on temp dir cleanup
      }
    }
  });

  it('exports, selectively clears, fully restores atomically, and resets cleanly across restart', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-bak-rt-'));
    const file = path.join(dir, 'backup.db');
    const now = Date.UTC(2026, 11, 29, 12, 30, 0);

    try {
      const db1 = createDiskExecutor(file);
      runMigrations(db1, SAFECAL_MIGRATIONS, now);
      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      repo1.updateSettings({
        themeMode: 'dark',
        preferredLanguage: 'es',
        preparednessGoal: 'comprehensive',
        displayName: 'Carlos Mendez',
        quietHoursStart: '23:00',
        quietHoursEnd: '06:00',
      });
      const contact = repo1.upsertEmergencyContact(
        {
          fullName: 'Lucia Mendez',
          phone: '+1 555 222 3333',
          relationship: 'Sister',
          category: 'family',
          isFavorite: true,
        },
        now,
      );
      repo1.upsertHouseholdMember(
        {
          fullName: 'Sofia Mendez',
          relationship: 'Daughter',
          isDependent: true,
        },
        now,
      );
      const customInc = repo1.createCustomIncident({
        title: 'Power Outage Check',
        category: 'power_outage',
        severity: 'high',
        timezoneIana: 'UTC',
        nowUtc: now,
      });

      // Create full readable JSON backup
      const json = JSON.stringify(createSafecalBackup(repo1, LATEST_SCHEMA_VERSION, now + 100));

      // Selective deletion: clear ONLY contacts, keep supplies & events intact
      const eventsBefore = repo1.listEvents().length;
      const suppliesBefore = repo1.listSupplies().length;
      repo1.clearDataCategory('contacts');
      expect(repo1.listEmergencyContacts()).toHaveLength(0);
      expect(repo1.listEvents()).toHaveLength(eventsBefore);
      expect(repo1.listSupplies()).toHaveLength(suppliesBefore);

      // Erase all local data & reseed defaults
      repo1.resetUserDataAndReseed(now + 200);
      expect(repo1.getSettings().displayName).toBe('Household Guest');
      expect(repo1.listEmergencyContacts()).toHaveLength(0);
      expect(repo1.listHouseholdMembers()).toHaveLength(0);

      // Validate and restore backup atomically
      const validation = validateSafecalBackup(json);
      expect(validation.ok).toBe(true);
      if (validation.ok) {
        restoreSafecalBackup(db1, repo1, validation.payload, now + 300);
      }

      db1.close();

      // Reopen DB (simulated app restart) to verify full restored persistence
      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 1000);
      const repo2 = createSafecalRepository(db2);

      const settings = repo2.getSettings();
      expect(settings.displayName).toBe('Carlos Mendez');
      expect(settings.themeMode).toBe('dark');
      expect(settings.preferredLanguage).toBe('es');
      expect(settings.preparednessGoal).toBe('comprehensive');
      expect(settings.quietHoursStart).toBe('23:00');
      expect(repo2.listEmergencyContacts().map((c) => c.id)).toEqual([contact.id]);
      expect(repo2.listHouseholdMembers()).toHaveLength(1);
      expect(repo2.listIncidents().some((i) => i.id === customInc.incident.id)).toBe(true);

      db2.close();
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch {
        // Ignore transient Windows handle release delay on temp dir cleanup
      }
    }
  });
});
