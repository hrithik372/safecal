import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  canTransitionIncidentState,
  mapPlaybookCategoryToEventCategory,
} from '@safecal/core';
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

describe('Active Emergency Incident Management (Migration v7)', () => {
  it('maps playbook categories accurately and enforces valid lifecycle transitions', () => {
    expect(mapPlaybookCategoryToEventCategory('utility')).toBe('power_outage');
    expect(mapPlaybookCategoryToEventCategory('home_safety')).toBe('fire_safety');
    expect(mapPlaybookCategoryToEventCategory('medical')).toBe('medical');

    expect(canTransitionIncidentState('active', 'paused')).toBe(true);
    expect(canTransitionIncidentState('paused', 'active')).toBe(true);
    expect(canTransitionIncidentState('active', 'recovering')).toBe(true);
    expect(canTransitionIncidentState('recovering', 'resolved')).toBe(true);
    expect(canTransitionIncidentState('resolved', 'recovering')).toBe(true);
    expect(canTransitionIncidentState('archived', 'active')).toBe(false);
  });

  it('creates, edits, adds custom steps, resolves, reopens, and persists incidents across restart', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-inc-test-'));
    const file = path.join(dir, 'incidents.db');
    const now = Date.UTC(2026, 11, 29, 10, 0, 0);

    try {
      const db1 = createDiskExecutor(file);
      const mig = runMigrations(db1, SAFECAL_MIGRATIONS, now);
      expect(mig.appliedVersions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(getCurrentSchemaVersion(db1)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      // 1) Playbook incident with user metadata & calendar link
      const firePb = repo1.getPlaybookBySlug('house-fire-evacuation')!;
      const pbCreated = repo1.createIncidentFromPlaybook({
        playbook: firePb,
        mode: 'immediate',
        anchorTimeUtc: now,
        timezoneIana: 'UTC',
        description: 'Smoke alarm in hallway',
        notes: 'Family exiting via front stairs',
        sourceCalendarEventId: 'evt-smoke',
        nowUtc: now,
      });
      expect(pbCreated.incident.category).toBe('fire_safety');
      expect(pbCreated.incident.severity).toBe('critical');
      expect(pbCreated.incident.sourceCalendarEventId).toBe('evt-smoke');

      // 2) Custom incident validation & creation
      expect(() =>
        repo1.createCustomIncident({
          title: '   ',
          category: 'flood_rain',
          severity: 'high',
          timezoneIana: 'UTC',
        }),
      ).toThrow(DatabaseError);

      const custom = repo1.createCustomIncident({
        title: 'Basement Water Leak',
        category: 'flood_rain',
        severity: 'high',
        description: 'Pipe burst near utility wall',
        notes: 'Shut off main water valve',
        startedAtUtc: now + 5000,
        timezoneIana: 'UTC',
        nowUtc: now + 5000,
      });
      expect(custom.actions.length).toBeGreaterThanOrEqual(3);

      // 3) Update incident details (including custom start time) & add custom action step
      const adjustedStart = now + 2000;
      repo1.updateIncidentDetails(
        custom.incident.id,
        {
          severity: 'critical',
          startedAtUtc: adjustedStart,
          notes: 'Water shut off. Waiting for plumber.',
        },
        now + 10_000,
      );
      const extraStep = repo1.addIncidentAction(
        custom.incident.id,
        {
          title: 'Take photos of affected wall for insurance',
          phase: 'recover',
          priority: 'normal',
        },
        now + 12_000,
      );
      repo1.updateIncidentActionState(extraStep.id, 'done', 'Captured 6 photos', now + 15_000);

      // 4) Pause -> Resume -> Recovering -> Resolved
      repo1.transitionIncident(custom.incident.id, 'paused', now + 20_000);
      repo1.transitionIncident(custom.incident.id, 'active', now + 25_000);
      repo1.transitionIncident(custom.incident.id, 'recovering', now + 30_000);
      repo1.transitionIncident(custom.incident.id, 'resolved', now + 35_000);

      db1.close();

      // Reopen DB (simulated app restart)
      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 40_000);
      const repo2 = createSafecalRepository(db2);

      const loaded = repo2.listIncidents().find((i) => i.id === custom.incident.id)!;
      expect(loaded.title).toBe('Basement Water Leak');
      expect(loaded.category).toBe('flood_rain');
      expect(loaded.severity).toBe('critical');
      expect(loaded.startedAtUtc).toBe(adjustedStart);
      expect(loaded.anchorTimeUtc).toBe(adjustedStart);
      expect(loaded.notes).toBe('Water shut off. Waiting for plumber.');
      expect(loaded.state).toBe('resolved');
      expect(loaded.resolvedAtUtc).toBe(now + 35_000);

      const actions = repo2.listIncidentActions(custom.incident.id);
      expect(actions.find((a) => a.id === extraStep.id)?.state).toBe('done');

      const logs = repo2.listIncidentActionLogs(custom.incident.id);
      expect(logs.some((l) => l.eventType === 'done' && l.incidentActionId === extraStep.id)).toBe(
        true,
      );

      // Invalid transition from resolved directly to paused fails cleanly
      expect(() => repo2.transitionIncident(custom.incident.id, 'paused')).toThrow();

      // Valid reopen path: resolved -> recovering -> active
      repo2.transitionIncident(custom.incident.id, 'recovering', now + 50_000);
      repo2.transitionIncident(custom.incident.id, 'active', now + 55_000);
      expect(repo2.listIncidents().find((i) => i.id === custom.incident.id)?.state).toBe('active');

      db2.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
