import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  GUIDANCE_CATALOG,
  GUIDANCE_CATEGORIES,
  getGuidanceByPlaybookSlug,
  getGuidanceBySlug,
  getGuidanceSlugForEventCategory,
  searchGuidance,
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

function createMemoryExecutor(): SqliteExecutor {
  const raw = new DatabaseSync(':memory:');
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

describe('Emergency Guidance catalog & safety requirements', () => {
  it('covers all 10 required categories with complete guidance fields and verified sources', () => {
    expect(GUIDANCE_CATEGORIES).toHaveLength(10);
    expect(GUIDANCE_CATALOG).toHaveLength(10);

    const catIds = new Set(GUIDANCE_CATALOG.map((g) => g.category));
    expect(catIds.size).toBe(10);

    for (const entry of GUIDANCE_CATALOG) {
      expect(entry.offlineAvailable).toBe(true);
      expect(entry.overview.length).toBeGreaterThan(20);
      expect(entry.warningSigns.length).toBeGreaterThanOrEqual(1);
      expect(entry.immediateActions.length).toBeGreaterThanOrEqual(2);
      expect(entry.steps.length).toBeGreaterThanOrEqual(3);
      expect(entry.avoid.length).toBeGreaterThanOrEqual(2);
      expect(entry.supplies.length).toBeGreaterThanOrEqual(2);
      expect(entry.seekHelpWhen.length).toBeGreaterThanOrEqual(1);
      expect(entry.recoverySteps.length).toBeGreaterThanOrEqual(2);
      expect(entry.sources.length).toBeGreaterThanOrEqual(2);
      for (const src of entry.sources) {
        expect(src.url.startsWith('https://')).toBe(true);
        expect(src.requiresInternet).toBe(true);
      }
    }
  });

  it('supports keyword, symptom, and category search plus empty-state results', () => {
    expect(searchGuidance('stroke').some((g) => g.slug === 'medical-emergencies')).toBe(true);
    expect(searchGuidance('generator').some((g) => g.slug === 'power-outages')).toBe(true);
    expect(searchGuidance('drop cover hold').some((g) => g.slug === 'earthquakes')).toBe(true);
    expect(searchGuidance('', 'chemical_exposure').map((g) => g.slug)).toEqual([
      'chemical-exposure',
    ]);
    expect(searchGuidance('xyznonexistenthazard')).toEqual([]);
  });

  it('maps calendar event categories and linked playbooks cleanly', () => {
    expect(getGuidanceSlugForEventCategory('fire_safety')).toBe('fire-emergencies');
    expect(getGuidanceSlugForEventCategory('flood_rain')).toBe('floods-heavy-rainfall');
    expect(getGuidanceByPlaybookSlug('house-fire-evacuation')?.slug).toBe('fire-emergencies');
    expect(getGuidanceBySlug('chemical-exposure')?.category).toBe('chemical_exposure');
  });
});

describe('SQLite migration v4: offline guidance bookmarks & recent views', () => {
  it('persists bookmarks, offline flags, recently viewed order, and clears on reset', () => {
    const db = createMemoryExecutor();
    try {
      const mig = runMigrations(db, SAFECAL_MIGRATIONS, 1000);
      expect(mig.appliedVersions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(getCurrentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db, { nowUtc: 1000, timezoneIana: 'UTC' });
      const repo = createSafecalRepository(db);

      // Bookmark toggle on -> off -> on
      const s1 = repo.toggleGuidanceBookmark('fire-emergencies', 2000);
      expect(s1.isBookmarked).toBe(true);
      expect(s1.isOfflineSaved).toBe(true);

      const s2 = repo.toggleGuidanceBookmark('fire-emergencies', 3000);
      expect(s2.isBookmarked).toBe(false);

      repo.toggleGuidanceBookmark('earthquakes', 4000);

      // Record recent views in order
      repo.recordGuidanceView('floods-heavy-rainfall', 5000);
      repo.recordGuidanceView('extreme-heat', 6000);

      const states = repo.listGuidanceStates();
      expect(states.find((g) => g.slug === 'earthquakes')?.isBookmarked).toBe(true);
      expect(states.find((g) => g.slug === 'fire-emergencies')?.isBookmarked).toBe(false);
      // Most recent view comes first
      expect(states[0]?.slug).toBe('extreme-heat');
      expect(states[1]?.slug).toBe('floods-heavy-rainfall');

      // Linked playbook retrieval still works completely offline
      expect(repo.getPlaybookBySlug('earthquake-response')?.steps.length).toBeGreaterThanOrEqual(5);

      // Reset clears user guidance state cleanly
      repo.resetUserDataAndReseed(7000);
      expect(repo.listGuidanceStates()).toHaveLength(0);
    } finally {
      db.close();
    }
  });
});
