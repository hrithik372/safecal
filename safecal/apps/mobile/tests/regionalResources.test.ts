import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  REGIONAL_RESOURCES,
  REGIONAL_RESOURCE_CATEGORIES,
  RESOURCE_STALE_DAYS,
  filterRegionalResources,
  isResourceStale,
  validateRegionalResource,
} from '@safecal/core';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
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

describe('Regional emergency resources validation & filtering', () => {
  it('covers all 7 resource categories and validates every bundled HTTPS agency entry', () => {
    expect(REGIONAL_RESOURCE_CATEGORIES.map((c) => c.id)).toEqual([
      'police',
      'fire',
      'ambulance',
      'disaster_response',
      'weather_warnings',
      'hospitals',
      'public_safety',
    ]);

    for (const res of REGIONAL_RESOURCES) {
      const check = validateRegionalResource(res);
      expect(check.success).toBe(true);
    }

    // Reject insecure HTTP URLs and bad verification dates
    expect(
      validateRegionalResource({
        ...REGIONAL_RESOURCES[0]!,
        officialUrl: 'http://insecure.example.com',
      }).success,
    ).toBe(false);
    expect(
      validateRegionalResource({
        ...REGIONAL_RESOURCES[0]!,
        verifiedAt: '29-12-2026',
      }).success,
    ).toBe(false);
  });

  it('filters accurately by region (with GB -> UK alias), category, and keyword', () => {
    const ukFromGb = filterRegionalResources(REGIONAL_RESOURCES, { regionCode: 'GB' });
    expect(ukFromGb.length).toBeGreaterThanOrEqual(2);
    expect(ukFromGb.every((r) => r.regionCode === 'UK')).toBe(true);

    const indiaWeather = filterRegionalResources(REGIONAL_RESOURCES, {
      regionCode: 'IN',
      category: 'weather_warnings',
    });
    expect(indiaWeather.map((r) => r.id)).toEqual(['in-imd-weather']);

    const poisonSearch = filterRegionalResources(REGIONAL_RESOURCES, { query: 'poison' });
    expect(poisonSearch.length).toBeGreaterThanOrEqual(4);

    const unknownRegion = filterRegionalResources(REGIONAL_RESOURCES, { regionCode: 'ZZZ' });
    expect(unknownRegion).toHaveLength(0);
  });

  it('flags outdated verification dates accurately as stale', () => {
    const now = Date.UTC(2026, 11, 29, 12, 0, 0);
    expect(isResourceStale('2026-12-29', RESOURCE_STALE_DAYS, now)).toBe(false);
    expect(isResourceStale('2025-01-01', RESOURCE_STALE_DAYS, now)).toBe(true);
    expect(isResourceStale('invalid', RESOURCE_STALE_DAYS, now)).toBe(true);
  });
});

describe('SQLite migration v9: offline regional resources cache', () => {
  it('seeds and persists verified regional resources offline across restart', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-res-test-'));
    const file = path.join(dir, 'resources.db');
    const now = Date.UTC(2026, 11, 29, 12, 40, 0);

    try {
      const db1 = createDiskExecutor(file);
      const mig = runMigrations(db1, SAFECAL_MIGRATIONS, now);
      expect(mig.appliedVersions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(getCurrentSchemaVersion(db1)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);
      expect(repo1.listRegionalResources().length).toBe(REGIONAL_RESOURCES.length);
      expect(repo1.listRegionalResources('GB').every((r) => r.regionCode === 'UK')).toBe(true);

      // Update cached verification metadata & reopen
      const sample = repo1.listRegionalResources('US')[0]!;
      repo1.cacheRegionalResources(
        [{ ...sample, status: 'needs_review', verifiedAt: '2026-12-30' }],
        now + 5000,
      );
      db1.close();

      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 6000);
      const repo2 = createSafecalRepository(db2);
      const reloaded = repo2.listRegionalResources('US').find((r) => r.id === sample.id)!;
      expect(reloaded.status).toBe('needs_review');
      expect(reloaded.verifiedAt).toBe('2026-12-30');
      expect(reloaded.cachedAtUtc).toBe(now + 5000);

      db2.close();
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } catch {
        // Ignore transient Windows file lock release delay
      }
    }
  });
});
