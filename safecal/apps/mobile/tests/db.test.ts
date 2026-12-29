import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
  getItemAsync: async () => null,
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}));

vi.mock('expo-crypto', () => ({
  getRandomBytesAsync: async (len: number) => new Uint8Array(len),
}));
import {
  IOS_LOCAL_ALARM_CAP,
  STARTER_PLAYBOOKS,
  selectAlarmsWithinCap,
  type AlarmCandidate,
} from '@safecal/core';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
import { DatabaseError, isCorruptionError, toSafeDatabaseErrorMessage } from '../src/db/errors';
import {
  deleteDatabaseKey,
  getOrCreateDatabaseKey,
  type KeyStoreAdapter,
} from '../src/db/keyManager';
import {
  LATEST_SCHEMA_VERSION,
  SAFECAL_MIGRATIONS,
  computeSqlChecksum,
  getCurrentSchemaVersion,
  runMigrations,
} from '../src/db/migrations';
import { createSafecalRepository } from '../src/db/repository';
import { seedDatabaseIfNeeded } from '../src/db/seed';

/**
 * Real SQLite executor powered by Node 24's built-in `node:sqlite`.
 * Executes the exact SQL DDL, migrations, constraints, transactions, and
 * repository queries used by Safecal on iOS/Android.
 */
function createNodeSqliteExecutor(dbPath: string): SqliteExecutor {
  const raw = new DatabaseSync(dbPath);
  let txDepth = 0;

  return {
    exec(sql: string) {
      raw.exec(sql);
    },
    run(sql: string, params?: readonly SqlParam[]) {
      const stmt = raw.prepare(sql);
      const res = stmt.run(...(params ?? []));
      return {
        changes: Number(res.changes),
        lastInsertRowid:
          res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : undefined,
      };
    },
    getFirst<T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) {
      const stmt = raw.prepare(sql);
      const row = stmt.get(...(params ?? []));
      return (row as T | undefined) ?? null;
    },
    getAll<T extends Record<string, unknown>>(sql: string, params?: readonly SqlParam[]) {
      const stmt = raw.prepare(sql);
      return stmt.all(...(params ?? [])) as T[];
    },
    transaction<T>(fn: () => T): T {
      const isRoot = txDepth === 0;
      const savepoint = `sp_${txDepth}`;
      txDepth += 1;
      try {
        raw.exec(isRoot ? 'BEGIN IMMEDIATE;' : `SAVEPOINT ${savepoint};`);
        const out = fn();
        raw.exec(isRoot ? 'COMMIT;' : `RELEASE SAVEPOINT ${savepoint};`);
        return out;
      } catch (err) {
        try {
          raw.exec(
            isRoot
              ? 'ROLLBACK;'
              : `ROLLBACK TO SAVEPOINT ${savepoint}; RELEASE SAVEPOINT ${savepoint};`,
          );
        } catch {
          // ignore secondary rollback failure
        }
        throw err;
      } finally {
        txDepth -= 1;
      }
    },
    close() {
      raw.close();
    },
  };
}

function makeTempDbPath(): { dir: string; file: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-db-test-'));
  return { dir, file: path.join(dir, 'safecal.test.db') };
}

function makeMemoryKeyStore(initial: Record<string, string> = {}): KeyStoreAdapter & {
  store: Map<string, string>;
} {
  const store = new Map<string, string>(Object.entries(initial));
  let counter = 1;
  return {
    store,
    async getItemAsync(key) {
      return store.get(key) ?? null;
    },
    async setItemAsync(key, value) {
      store.set(key, value);
    },
    async deleteItemAsync(key) {
      store.delete(key);
    },
    async generateRandomHex(byteLength) {
      const seed = (counter++).toString(16).padStart(2, '0');
      return seed.repeat(byteLength).slice(0, byteLength * 2);
    },
  };
}

describe('Secure database key custody', () => {
  it('generates, verifies, and reuses a 256-bit hex encryption key', async () => {
    const ks = makeMemoryKeyStore();
    const first = await getOrCreateDatabaseKey(ks);
    expect(first.created).toBe(true);
    expect(first.keyHex).toMatch(/^[0-9a-f]{64}$/i);

    const second = await getOrCreateDatabaseKey(ks);
    expect(second.created).toBe(false);
    expect(second.keyHex).toBe(first.keyHex);

    await deleteDatabaseKey(ks);
    expect(ks.store.size).toBe(0);
  });

  it('throws DB_KEY_UNAVAILABLE for invalid stored keys or unavailable keystore', async () => {
    const bad = makeMemoryKeyStore({ 'safecal.db.encryption_key.v1': 'not-a-valid-hex-key' });
    await expect(getOrCreateDatabaseKey(bad)).rejects.toMatchObject({
      code: 'DB_KEY_UNAVAILABLE',
    });

    const broken: KeyStoreAdapter = {
      async getItemAsync() {
        throw new Error('Keychain locked');
      },
      async setItemAsync() {
        throw new Error('Keychain locked');
      },
      async deleteItemAsync() {
        throw new Error('Keychain locked');
      },
      async generateRandomHex() {
        return 'aa'.repeat(32);
      },
    };
    await expect(getOrCreateDatabaseKey(broken)).rejects.toMatchObject({
      code: 'DB_KEY_UNAVAILABLE',
    });
  });

  it('detects SQLCipher/SQLite corruption messages cleanly', () => {
    expect(isCorruptionError(new Error('SQLITE_NOTADB: file is not a database'))).toBe(true);
    expect(isCorruptionError(new Error('HMAC check failed for page 1'))).toBe(true);
    expect(isCorruptionError(new Error('network timeout'))).toBe(false);
    expect(
      toSafeDatabaseErrorMessage(
        new DatabaseError({ code: 'DB_CORRUPTED', message: 'internal detail' }),
      ),
    ).toContain('damaged');
  });
});

describe('Migrations & idempotent seeding', () => {
  it('applies v1 -> v2 migrations cleanly, stays idempotent, and rejects checksum drift', () => {
    const db = createNodeSqliteExecutor(':memory:');
    try {
      const first = runMigrations(db, SAFECAL_MIGRATIONS, 1000);
      expect(first.appliedVersions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(first.currentVersion).toBe(LATEST_SCHEMA_VERSION);
      expect(getCurrentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);

      // Re-running is a no-op
      const second = runMigrations(db, SAFECAL_MIGRATIONS, 2000);
      expect(second.appliedVersions).toEqual([]);
      expect(second.currentVersion).toBe(LATEST_SCHEMA_VERSION);

      // Tampered checksum throws DB_MIGRATION_FAILED
      const tampered = SAFECAL_MIGRATIONS.map((m) =>
        m.version === 2 ? { ...m, checksum: 'deadbeef' } : m,
      );
      expect(() => runMigrations(db, tampered, 3000)).toThrow(DatabaseError);
    } finally {
      db.close();
    }
  });

  it('rolls back a failing migration atomically without advancing schema version', () => {
    const db = createNodeSqliteExecutor(':memory:');
    try {
      runMigrations(db, SAFECAL_MIGRATIONS, 1000);
      const badSql = `
        CREATE TABLE temp_should_rollback (id TEXT PRIMARY KEY);
        INVALID SQL SYNTAX HERE;
      `;
      const withBrokenV10 = [
        ...SAFECAL_MIGRATIONS,
        { version: 10, name: '010_broken', sql: badSql, checksum: computeSqlChecksum(badSql) },
      ];
      expect(() => runMigrations(db, withBrokenV10, 2000)).toThrow(DatabaseError);
      expect(getCurrentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);

      const leaked = db.getFirst<{ name: string }>(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'temp_should_rollback'`,
      );
      expect(leaked).toBeNull();
    } finally {
      db.close();
    }
  });

  it('seeds all 8 starter playbooks and sample household records exactly once', () => {
    const db = createNodeSqliteExecutor(':memory:');
    try {
      runMigrations(db);
      const seed1 = seedDatabaseIfNeeded(db, { nowUtc: 1_700_000_000_000, timezoneIana: 'UTC' });
      expect(seed1.seededPlaybooks).toBe(STARTER_PLAYBOOKS.length);
      expect(seed1.seededFreshUserData).toBe(true);

      const repo = createSafecalRepository(db);
      expect(repo.listPlaybooks()).toHaveLength(8);
      expect(repo.listEvents()).toHaveLength(3);
      expect(repo.listSupplies()).toHaveLength(3);
      expect(repo.listVaultEntries()).toHaveLength(3); // no fake contact seeded
      expect(repo.listNotifications()).toHaveLength(2);

      // Re-seeding never duplicates or resurrects deleted events
      repo.softDeleteEvent('evt-smoke', 1_700_000_001_000);
      const seed2 = seedDatabaseIfNeeded(db, { nowUtc: 1_700_000_002_000, timezoneIana: 'UTC' });
      expect(seed2.seededPlaybooks).toBe(0);
      expect(seed2.seededFreshUserData).toBe(false);
      expect(repo.listEvents()).toHaveLength(2);
    } finally {
      db.close();
    }
  });
});

describe('Full CRUD persistence across simulated app restart', () => {
  it('persists profile, events, contacts, supplies, playbooks, incidents, logs, and notifications on disk', () => {
    const { dir, file } = makeTempDbPath();
    const now = Date.UTC(2026, 11, 26, 12, 0, 0);

    try {
      // Session 1: Create, update, and soft-delete records
      const db1 = createNodeSqliteExecutor(file);
      runMigrations(db1, SAFECAL_MIGRATIONS, now);
      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      // Profile, theme, region, and notification prefs
      repo1.updateSettings({
        onboardingDone: true,
        displayName: 'Maya Patel',
        email: 'maya@example.com',
        isGuest: false,
        themeMode: 'dark',
        incidentLightOverride: true,
        regionCode: 'IN',
        householdType: 'caregiver',
        notificationsEnabled: false,
        digestDayOfWeek: 0,
        digestHourLocal: 8,
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
        biometricVaultLock: true,
        wakeLockEnabled: false,
      });

      // Calendar events CRUD
      repo1.upsertEvent({
        id: 'evt-custom',
        circleId: 'personal',
        title: 'Inspect generator fuel stabilizer',
        notes: 'Check shed shelf A',
        category: 'power_outage',
        phase: 'prepare',
        priority: 'critical',
        startAtUtc: now + 86_400_000,
        endAtUtc: now + 88_200_000,
        timezoneIana: 'Asia/Kolkata',
        isAllDay: false,
        rrule: 'FREQ=MONTHLY;INTERVAL=3',
        status: 'pending',
        completedAtUtc: null,
        sourceSupplyId: null,
        sourceIncidentId: null,
        reminderOffsetsMin: [1440, 60],
        checklist: [],
        versionClock: 1,
        updatedAtUtc: now,
        deletedAtUtc: null,
      });
      repo1.setEventStatus('evt-custom', 'done', now + 1000);
      repo1.softDeleteEvent('evt-rally', now + 1000);

      // Supplies CRUD + validation check
      expect(() =>
        repo1.upsertSupplyItem({
          name: 'Bad date item',
          category: 'Medical',
          quantity: 1,
          expiresOn: '12/25/2027',
          leadTimeDays: 30,
          locationNote: 'Closet',
        }),
      ).toThrow(DatabaseError);

      const savedSupply = repo1.upsertSupplyItem(
        {
          name: 'Spare Lithium Batteries (AA)',
          category: 'Power',
          quantity: 16,
          expiresOn: '2031-05-01',
          leadTimeDays: 60,
          locationNote: 'Hall drawer',
        },
        now,
      );
      repo1.upsertSupplyItem({ ...savedSupply, quantity: 24 }, now + 500);
      repo1.deleteSupplyItem('sup-ext', now + 500);

      // Vault / Contacts CRUD
      const contact = repo1.upsertVaultEntry(
        {
          kind: 'contact',
          title: 'Pediatrician On-Call',
          subtitle: 'Clinic after-hours line',
          detail: 'Ask for triage nurse.',
          phone: '+91-22-5555-0100',
          isLocked: false,
        },
        now,
      );
      repo1.upsertVaultEntry({ ...contact, detail: 'Updated triage note.' }, now + 500);

      // Custom playbook saved offline
      repo1.upsertPlaybook(
        {
          slug: 'heatwave-household',
          version: 1,
          category: 'weather',
          title: 'Extreme Heatwave Check',
          anchorLabel: 'Heat advisory issued',
          defaultMode: 'immediate',
          reviewDate: '2026-12-26',
          disclaimerLevel: 'standard',
          steps: [
            {
              order: 1,
              offsetMinutes: 0,
              phase: 'respond',
              priority: 'high',
              roleTag: 'any_adult',
              title: 'Close blinds and prep cold drinking water',
              bullets: ['Hydrate regularly.', 'Check elderly relatives twice daily.'],
              isCritical: true,
              escalationAfterMin: 30,
            },
          ],
        },
        false,
        now,
      );

      // Incident + checklist + append-only event log
      const outagePb = repo1.getPlaybookBySlug('extended-power-outage')!;
      const created = repo1.createIncidentFromPlaybook({
        playbook: outagePb,
        mode: 'immediate',
        anchorTimeUtc: now,
        timezoneIana: 'Asia/Kolkata',
        nowUtc: now,
      });
      const step1 = created.actions[0]!;
      repo1.updateIncidentActionState(step1.id, 'blocked', 'Breaker box jammed', now + 200);
      repo1.updateIncidentActionState(step1.id, 'done', 'Utility crew cleared', now + 400);
      repo1.transitionIncident(created.incident.id, 'recovering', now + 600);
      repo1.transitionIncident(created.incident.id, 'resolved', now + 800);

      // Notifications CRUD
      const notif = repo1.addNotification({
        title: 'Heatwave alert logged',
        body: 'Stay indoors 12pm-4pm.',
        category: 'critical',
        deepLinkUri: 'safecal://guidance/heatwave-household',
      });
      repo1.markNotificationRead(notif.id);

      // Alarms metadata cap tracking
      const candidates: AlarmCandidate[] = Array.from({ length: 80 }, (_, idx) => ({
        targetType: 'event',
        targetId: `a-${idx}`,
        fireAtUtc: now + (idx + 10) * 60_000,
        phase: idx < 5 ? 'respond' : 'prepare',
        priority: idx < 5 ? 'critical' : 'normal',
        isActiveIncident: idx < 2,
        title: `Alarm ${idx}`,
        body: 'Body',
        deepLinkUri: 'safecal://today',
      }));
      repo1.replaceScheduledAlarms(selectAlarmsWithinCap(candidates, now, IOS_LOCAL_ALARM_CAP), now);
      expect(repo1.listScheduledAlarmIds()).toHaveLength(64);
      expect(repo1.countPendingOutbox()).toBeGreaterThan(0);

      db1.close();

      // Session 2: Reopen SAME disk file (simulates full app kill & relaunch)
      const db2 = createNodeSqliteExecutor(file);
      const migrationsAgain = runMigrations(db2, SAFECAL_MIGRATIONS, now + 10_000);
      expect(migrationsAgain.appliedVersions).toEqual([]);
      const repo2 = createSafecalRepository(db2);
      const snap = repo2.loadSnapshot();

      expect(snap.settings.onboardingDone).toBe(true);
      expect(snap.settings.displayName).toBe('Maya Patel');
      expect(snap.settings.email).toBe('maya@example.com');
      expect(snap.settings.isGuest).toBe(false);
      expect(snap.settings.themeMode).toBe('dark');
      expect(snap.settings.incidentLightOverride).toBe(true);
      expect(snap.settings.regionCode).toBe('IN');
      expect(snap.settings.notificationsEnabled).toBe(false);
      expect(snap.settings.quietHoursStart).toBe('22:00');
      expect(snap.settings.biometricVaultLock).toBe(true);

      const customEvt = snap.events.find((e) => e.id === 'evt-custom');
      expect(customEvt?.status).toBe('done');
      expect(snap.events.find((e) => e.id === 'evt-rally')).toBeUndefined();

      const restoredSupply = snap.supplies.find((s) => s.id === savedSupply.id);
      expect(restoredSupply?.quantity).toBe(24);
      expect(snap.supplies.find((s) => s.id === 'sup-ext')).toBeUndefined();

      const restoredContact = snap.vault.find((v) => v.id === contact.id);
      expect(restoredContact?.detail).toBe('Updated triage note.');
      expect(restoredContact?.phone).toBe('+91-22-5555-0100');

      expect(repo2.getPlaybookBySlug('heatwave-household')?.title).toBe('Extreme Heatwave Check');

      const restoredInc = snap.incidents.find((i) => i.id === created.incident.id);
      expect(restoredInc?.state).toBe('resolved');
      const restoredLogs = repo2.listActionLogs(step1.id);
      expect(restoredLogs.map((l) => l.eventType)).toEqual(['created', 'blocked', 'done']);

      expect(snap.notifications.find((n) => n.id === notif.id)?.read).toBe(true);
      expect(repo2.runIntegrityCheck().ok).toBe(true);

      // Soft-delete restore check
      const restoredEvent = repo2.restoreEvent('evt-rally', now + 20_000);
      expect(restoredEvent?.deletedAtUtc).toBeNull();

      // Explicit reset & reseed
      repo2.resetUserDataAndReseed(now + 30_000);
      expect(repo2.getSettings().onboardingDone).toBe(false);
      expect(repo2.listIncidents()).toHaveLength(0);
      expect(repo2.listPlaybooks()).toHaveLength(8);

      db2.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rolls back nested transactions cleanly when an error is thrown mid-write', () => {
    const db = createNodeSqliteExecutor(':memory:');
    try {
      runMigrations(db);
      seedDatabaseIfNeeded(db);
      const repo = createSafecalRepository(db);

      expect(() =>
        db.transaction(() => {
          repo.upsertVaultEntry({
            kind: 'contact',
            title: 'Should Rollback',
            subtitle: '',
            detail: 'Temp',
            isLocked: false,
          });
          throw new Error('Simulated crash mid-transaction');
        }),
      ).toThrow(/Simulated crash/);

      expect(repo.listVaultEntries().find((v) => v.title === 'Should Rollback')).toBeUndefined();
    } finally {
      db.close();
    }
  });
});
