import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
import { DatabaseError } from '../src/db/errors';
import {
  LATEST_SCHEMA_VERSION,
  SAFECAL_MIGRATIONS,
  getCurrentSchemaVersion,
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

describe('User Profile, Personalization & Household Members (Migration v8)', () => {
  it('persists profile fields, emergency preferences, and household member CRUD across restart', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-profile-test-'));
    const file = path.join(dir, 'profile.db');
    const now = Date.UTC(2026, 11, 29, 10, 30, 0);

    try {
      const db1 = createDiskExecutor(file);
      const mig = runMigrations(db1, SAFECAL_MIGRATIONS, now);
      expect(mig.appliedVersions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(getCurrentSchemaVersion(db1)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      // Zero fabricated household members seeded
      expect(repo1.listHouseholdMembers()).toHaveLength(0);

      // Save profile & personalization preferences
      repo1.updateSettings({
        displayName: 'Priya Nair',
        email: 'priya@example.com',
        phone: '+91 98201 11223',
        avatarPreset: 'heartPulse',
        countryCode: 'IN',
        regionCode: 'IN',
        preferredLanguage: 'hi',
        householdType: 'caregiver',
        preferredCategories: ['flood_rain', 'medical', 'power_outage'],
        preparednessGoal: 'comprehensive',
      });

      // Validation rejects invalid phone / email
      expect(() =>
        repo1.upsertHouseholdMember({
          fullName: 'Bad Phone',
          relationship: 'Brother',
          phone: '12',
        }),
      ).toThrow(DatabaseError);

      // Add & edit household members
      const m1 = repo1.upsertHouseholdMember(
        {
          fullName: 'Rohan Nair',
          relationship: 'Spouse',
          phone: '+91 98201 44556',
          email: 'rohan@example.com',
          notes: 'Knows main gas shut-off',
          isDependent: false,
        },
        now + 100,
      );
      const m2 = repo1.upsertHouseholdMember(
        {
          fullName: 'Aarav Nair',
          relationship: 'Son',
          notes: 'Carry asthma inhaler',
          isDependent: true,
        },
        now + 200,
      );

      repo1.upsertHouseholdMember(
        {
          ...m2,
          notes: 'Carry asthma inhaler + school pickup card',
        },
        now + 300,
      );

      db1.close();

      // Reopen DB (simulated app restart)
      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 1000);
      const repo2 = createSafecalRepository(db2);

      const settings = repo2.getSettings();
      expect(settings.displayName).toBe('Priya Nair');
      expect(settings.email).toBe('priya@example.com');
      expect(settings.phone).toBe('+91 98201 11223');
      expect(settings.avatarPreset).toBe('heartPulse');
      expect(settings.countryCode).toBe('IN');
      expect(settings.regionCode).toBe('IN');
      expect(settings.preferredLanguage).toBe('hi');
      expect(settings.householdType).toBe('caregiver');
      expect(settings.preferredCategories).toEqual(['flood_rain', 'medical', 'power_outage']);
      expect(settings.preparednessGoal).toBe('comprehensive');

      const members = repo2.listHouseholdMembers();
      expect(members).toHaveLength(2);
      expect(members.find((m) => m.id === m2.id)?.isDependent).toBe(true);
      expect(members.find((m) => m.id === m2.id)?.notes).toContain('school pickup card');

      // Delete one household member and verify persistence
      repo2.deleteHouseholdMember(m1.id, now + 1500);
      expect(repo2.listHouseholdMembers()).toHaveLength(1);

      db2.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
