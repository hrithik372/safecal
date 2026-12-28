import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  CONTACT_CATEGORIES,
  filterAndSortContacts,
  hasDuplicateContactPhone,
  isValidPhoneNumber,
  listSupportedRegions,
  normalizePhoneNumber,
  resolveRegionConfig,
} from '@safecal/core';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
import { DatabaseError } from '../src/db/errors';
import { SAFECAL_MIGRATIONS, runMigrations } from '../src/db/migrations';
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

describe('Emergency contact validation & official directory verification', () => {
  it('supports all 7 contact categories and validates phone numbers strictly', () => {
    expect(CONTACT_CATEGORIES.map((c) => c.id)).toEqual([
      'family',
      'friends',
      'medical',
      'neighbours',
      'workplace',
      'emergency_services',
      'other',
    ]);

    expect(isValidPhoneNumber('+1 (212) 555-0199', 'family')).toBe(true);
    expect(isValidPhoneNumber('911', 'family')).toBe(false); // too short for personal
    expect(isValidPhoneNumber('911', 'emergency_services')).toBe(true); // allowed for services
    expect(isValidPhoneNumber('abc-1234', 'family')).toBe(false);
    expect(normalizePhoneNumber('+91 (987) 654-3210')).toBe('+919876543210');
    expect(hasDuplicateContactPhone(['+1-555-123-4567'], '15551234567')).toBe(true);
  });

  it('distinguishes verified official regional directories from unverified fallback', () => {
    for (const region of listSupportedRegions()) {
      expect(region.verified).toBe(true);
      expect(region.sourceName).toBeTruthy();
      expect(region.sourceUrl?.startsWith('https://')).toBe(true);
      expect(region.services.length).toBeGreaterThanOrEqual(1);
    }

    const unknown = resolveRegionConfig('ZZZ');
    expect(unknown.verified).toBe(false);
    expect(unknown.services).toHaveLength(0);
    expect(unknown.verificationNote).toMatch(/NOT been verified/i);
  });
});

describe('SQLite Emergency Contact CRUD, filtering, favourites & persistence', () => {
  it('never seeds fake personal contacts and persists full CRUD across DB reopen', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-contacts-test-'));
    const file = path.join(dir, 'contacts.db');
    const now = Date.UTC(2026, 11, 28, 6, 0, 0);

    try {
      const db1 = createDiskExecutor(file);
      runMigrations(db1, SAFECAL_MIGRATIONS, now);
      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      // Must start with zero fabricated personal contacts
      expect(repo1.listEmergencyContacts()).toHaveLength(0);

      // Validation error on bad phone / email
      expect(() =>
        repo1.upsertEmergencyContact({
          fullName: 'Bad Contact',
          phone: '12',
          relationship: 'Friend',
          category: 'friends',
        }),
      ).toThrow(DatabaseError);

      // Create valid contacts
      const c1 = repo1.upsertEmergencyContact(
        {
          fullName: 'Anita Sharma',
          phone: '+91 98200 12345',
          relationship: 'Spouse',
          category: 'family',
          email: 'anita@example.com',
          notes: 'Primary emergency contact',
          isFavorite: false,
        },
        now,
      );
      const c2 = repo1.upsertEmergencyContact(
        {
          fullName: 'Dr. Ramesh Rao',
          phone: '+91 22 4000 5678',
          relationship: 'Family Physician',
          category: 'medical',
          isFavorite: true,
        },
        now + 100,
      );

      // Reject duplicate phone number even with different formatting
      expect(() =>
        repo1.upsertEmergencyContact({
          fullName: 'Duplicate Entry',
          phone: '919820012345',
          relationship: 'Other',
          category: 'other',
        }),
      ).toThrow(DatabaseError);

      // Edit contact & mark favourite
      repo1.upsertEmergencyContact(
        {
          ...c1,
          notes: 'Updated note: works downtown',
          isFavorite: true,
        },
        now + 200,
      );

      // Reorder so c1 precedes c2
      repo1.reorderVaultEntries([c1.id, c2.id], now + 300);

      db1.close();

      // Reopen DB file (simulated restart)
      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 1000);
      const repo2 = createSafecalRepository(db2);
      const loaded = repo2.listEmergencyContacts();
      expect(loaded).toHaveLength(2);

      const filteredMed = filterAndSortContacts(loaded, { category: 'medical' });
      expect(filteredMed.map((c) => c.fullName)).toEqual(['Dr. Ramesh Rao']);

      const searched = filterAndSortContacts(loaded, { query: 'downtown' });
      expect(searched[0]?.fullName).toBe('Anita Sharma');

      const sortedFavs = filterAndSortContacts(loaded, { favoritesOnly: true });
      expect(sortedFavs[0]?.id).toBe(c1.id);
      expect(sortedFavs[1]?.id).toBe(c2.id);

      // Delete c2 and verify persistence
      repo2.deleteVaultEntry(c2.id, now + 1200);
      expect(repo2.listEmergencyContacts()).toHaveLength(1);

      db2.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
