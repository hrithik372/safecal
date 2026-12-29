import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  STARTER_CHECKLIST_TEMPLATES,
  buildChecklistTasksFromPlaybook,
  calculateChecklistProgress,
  getChecklistTemplateByCategory,
  getStarterPlaybookBySlug,
  hasDuplicateTaskTitle,
  recommendChecklistCategoriesFromEvents,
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

describe('Emergency checklist templates & core calculations', () => {
  it('provides all 9 required verified checklist categories with zero duplicate tasks', () => {
    expect(STARTER_CHECKLIST_TEMPLATES).toHaveLength(9);
    const categories = new Set(STARTER_CHECKLIST_TEMPLATES.map((t) => t.category));
    expect(categories.size).toBe(9);
    expect(categories).toContain('general_preparedness');
    expect(categories).toContain('flood_preparedness');
    expect(categories).toContain('fire_safety');
    expect(categories).toContain('cyclone_preparedness');
    expect(categories).toContain('earthquake_preparedness');
    expect(categories).toContain('medical_preparedness');
    expect(categories).toContain('power_outage_preparedness');
    expect(categories).toContain('emergency_evacuation');
    expect(categories).toContain('post_emergency_recovery');

    for (const tpl of STARTER_CHECKLIST_TEMPLATES) {
      expect(tpl.sourceReference.length).toBeGreaterThan(3);
      expect(tpl.tasks.length).toBeGreaterThanOrEqual(4);
      const seen: string[] = [];
      for (const task of tpl.tasks) {
        expect(hasDuplicateTaskTitle(seen, task.title)).toBe(false);
        seen.push(task.title);
      }
    }
    expect(getChecklistTemplateByCategory('fire_safety')?.slug).toBe('chk-fire-safety');
  });

  it('calculates checklist progress, high-priority pending, and overdue counts accurately', () => {
    expect(calculateChecklistProgress([], '2026-12-28')).toEqual({
      total: 0,
      completed: 0,
      pending: 0,
      percentage: 0,
      highPriorityPending: 0,
      overdueCount: 0,
    });

    const summary = calculateChecklistProgress(
      [
        { isCompleted: true, priority: 'critical', dueOn: '2026-12-20' },
        { isCompleted: false, priority: 'critical', dueOn: '2026-12-25' }, // overdue + high priority
        { isCompleted: false, priority: 'high', dueOn: '2027-01-10' }, // high priority
        { isCompleted: false, priority: 'normal', dueOn: null },
      ],
      '2026-12-28',
    );

    expect(summary).toEqual({
      total: 4,
      completed: 1,
      pending: 3,
      percentage: 25,
      highPriorityPending: 2,
      overdueCount: 1,
    });
  });

  it('converts playbooks into deduplicated checklist tasks and recommends based on events', () => {
    const firePb = getStarterPlaybookBySlug('house-fire-evacuation')!;
    const tasks = buildChecklistTasksFromPlaybook(firePb);
    expect(tasks.length).toBe(firePb.steps.length);

    const recs = recommendChecklistCategoriesFromEvents([
      { category: 'flood_rain', status: 'pending', deletedAtUtc: null },
      { category: 'flood_rain', status: 'pending', deletedAtUtc: null },
      { category: 'medical', status: 'pending', deletedAtUtc: null },
      { category: 'fire_safety', status: 'done', deletedAtUtc: null }, // ignored
    ]);
    expect(recs[0]).toBe('flood_preparedness');
    expect(recs[1]).toBe('medical_preparedness');
    expect(recs).not.toContain('fire_safety');
  });
});

describe('SQLite migration v5 & persistent checklist CRUD across restart', () => {
  it('supports create, edit, duplicate check, toggle, reorder, reset, delete, and playbook conversion', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-cl-test-'));
    const file = path.join(dir, 'checklists.db');
    const now = Date.UTC(2026, 11, 28, 5, 0, 0);

    try {
      // Session 1
      const db1 = createDiskExecutor(file);
      const mig = runMigrations(db1, SAFECAL_MIGRATIONS, now);
      expect(mig.appliedVersions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(getCurrentSchemaVersion(db1)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      expect(repo1.listChecklists()).toHaveLength(9);
      const fireChecklist = repo1.listChecklists().find((c) => c.category === 'fire_safety')!;
      const initialTasks = repo1.listChecklistTasks(fireChecklist.id);
      expect(initialTasks.length).toBeGreaterThanOrEqual(5);

      // Add custom task with notes, priority, deadline
      const customTask = repo1.addChecklistTask(
        {
          checklistId: fireChecklist.id,
          title: 'Pack spare inhaler near exit',
          notes: 'Inside front closet red pouch',
          priority: 'critical',
          phase: 'prepare',
          dueOn: '2027-01-05',
        },
        now + 100,
      );

      // Reject duplicate title (case/whitespace insensitive)
      expect(() =>
        repo1.addChecklistTask({
          checklistId: fireChecklist.id,
          title: '  pack   spare inhaler near exit ',
        }),
      ).toThrow(DatabaseError);

      // Edit task
      repo1.updateChecklistTask(
        customTask.id,
        { notes: 'Updated: shelf 2', priority: 'high', dueOn: '2027-01-12' },
        now + 200,
      );

      // Complete task
      const toggled = repo1.toggleChecklistTask(customTask.id, now + 300);
      expect(toggled.isCompleted).toBe(true);
      expect(toggled.completedAtUtc).toBe(now + 300);

      // Reorder custom task to top
      const currentIds = repo1.listChecklistTasks(fireChecklist.id).map((t) => t.id);
      const reorderedIds = [
        customTask.id,
        ...currentIds.filter((id) => id !== customTask.id),
      ];
      repo1.reorderChecklistTasks(fireChecklist.id, reorderedIds, now + 400);

      // Delete one task
      const victimId = reorderedIds[reorderedIds.length - 1]!;
      repo1.deleteChecklistTask(victimId, now + 500);

      // Create reusable checklist from playbook
      const pb = repo1.getPlaybookBySlug('boil-water-advisory')!;
      const fromPb = repo1.createChecklistFromPlaybook({ playbook: pb }, now + 600);
      expect(fromPb.tasks.length).toBe(pb.steps.length);

      db1.close();

      // Session 2: Verify persistence across full DB reopen
      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 1000);
      const repo2 = createSafecalRepository(db2);

      const reloadedTasks = repo2.listChecklistTasks(fireChecklist.id);
      expect(reloadedTasks[0]?.id).toBe(customTask.id);
      expect(reloadedTasks[0]?.isCompleted).toBe(true);
      expect(reloadedTasks[0]?.notes).toBe('Updated: shelf 2');
      expect(reloadedTasks[0]?.dueOn).toBe('2027-01-12');
      expect(reloadedTasks.find((t) => t.id === victimId)).toBeUndefined();

      expect(repo2.getChecklistById(fromPb.checklist.id)?.title).toContain('Boil-Water Advisory');

      // Reset checklist clears completions cleanly without removing tasks
      repo2.resetChecklist(fireChecklist.id, now + 1100);
      const afterReset = repo2.listChecklistTasks(fireChecklist.id);
      expect(afterReset.every((t) => !t.isCompleted)).toBe(true);
      expect(afterReset.length).toBe(reloadedTasks.length);

      // Delete custom playbook-derived checklist
      repo2.deleteChecklist(fromPb.checklist.id, now + 1200);
      expect(repo2.getChecklistById(fromPb.checklist.id)).toBeNull();

      // Re-seeding does NOT resurrect deleted starter task or duplicate checklists
      seedDatabaseIfNeeded(db2, { nowUtc: now + 1300, timezoneIana: 'UTC' });
      expect(repo2.listChecklists()).toHaveLength(9);
      expect(repo2.listChecklistTasks(fireChecklist.id).find((t) => t.id === victimId)).toBeUndefined();

      db2.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
