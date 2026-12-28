import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { CalendarEvent } from '@safecal/core';
import type { SqlParam, SqliteExecutor } from '../src/db/adapter';
import {
  LATEST_SCHEMA_VERSION,
  SAFECAL_MIGRATIONS,
  getCurrentSchemaVersion,
  runMigrations,
} from '../src/db/migrations';
import { createSafecalRepository } from '../src/db/repository';
import { seedDatabaseIfNeeded } from '../src/db/seed';
import {
  buildMonthGrid,
  buildWeekStrip,
  formatRecurrenceLabel,
  formatReminderLabel,
  groupOccurrencesByDate,
  isValidDateInput,
  isValidTimeInput,
  projectEventsForWindow,
  validateEventSchedule,
} from '../src/features/calendar/calendarUtils';
import { EVENT_CATEGORIES } from '../src/features/calendar/categories';
import { buildReminderPlan } from '../src/services/reminders';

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

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  const now = Date.UTC(2026, 5, 1, 9, 0, 0);
  return {
    id: 'evt-test',
    circleId: 'personal',
    title: 'Test sump pump',
    notes: 'Verify float switch and battery backup',
    category: 'flood_rain',
    phase: 'prepare',
    priority: 'high',
    startAtUtc: now,
    endAtUtc: now + 1_800_000,
    timezoneIana: 'UTC',
    isAllDay: false,
    rrule: null,
    status: 'pending',
    completedAtUtc: null,
    sourceSupplyId: null,
    sourceIncidentId: null,
    reminderOffsetsMin: [1440, 60],
    checklist: [{ id: 'c1', text: 'Pour water test', done: false }],
    versionClock: 1,
    updatedAtUtc: now,
    deletedAtUtc: null,
    ...overrides,
  };
}

describe('Calendar date validation & grids', () => {
  it('supports all 8 emergency categories', () => {
    expect(EVENT_CATEGORIES.map((c) => c.id)).toEqual([
      'severe_weather',
      'flood_rain',
      'fire_safety',
      'medical',
      'power_outage',
      'personal_safety',
      'drills',
      'general',
    ]);
  });

  it('strictly validates dates, times, and end-after-start rules', () => {
    expect(isValidDateInput('2026-02-28')).toBe(true);
    expect(isValidDateInput('2026-02-30')).toBe(false);
    expect(isValidDateInput('2024-02-29')).toBe(true);
    expect(isValidTimeInput('09:30')).toBe(true);
    expect(isValidTimeInput('25:00')).toBe(false);

    expect(
      validateEventSchedule({
        title: '',
        startDate: '2026-06-01',
        startTime: '09:00',
        endDate: '2026-06-01',
        endTime: '10:00',
        isAllDay: false,
      }),
    ).toMatchObject({ ok: false, field: 'title' });

    expect(
      validateEventSchedule({
        title: 'Flood prep',
        startDate: '2026-06-02',
        startTime: '10:00',
        endDate: '2026-06-02',
        endTime: '09:00',
        isAllDay: false,
      }),
    ).toMatchObject({ ok: false, field: 'end' });

    const validAllDay = validateEventSchedule({
      title: 'Storm watch window',
      startDate: '2026-06-02',
      startTime: '00:00',
      endDate: '2026-06-03',
      endTime: '00:00',
      isAllDay: true,
    });
    expect(validAllDay.ok).toBe(true);
    if (validAllDay.ok) {
      expect(validAllDay.endAtUtc).toBeGreaterThan(validAllDay.startAtUtc);
    }
  });

  it('builds a 42-cell month grid and 7-day week strip with today markers', () => {
    const month = buildMonthGrid(2026, 11, '2026-12-26'); // Dec 2026
    expect(month).toHaveLength(42);
    expect(month.find((c) => c.dateKey === '2026-12-26')?.isToday).toBe(true);
    expect(month.filter((c) => c.isCurrentMonth)).toHaveLength(31);

    const week = buildWeekStrip('2026-12-26', '2026-12-26');
    expect(week).toHaveLength(7);
    expect(week.some((c) => c.isToday)).toBe(true);
  });

  it('formats recurrence and reminder labels cleanly', () => {
    expect(formatRecurrenceLabel(null)).toBe('One-time');
    expect(formatRecurrenceLabel('FREQ=MONTHLY;INTERVAL=6')).toBe('Every 6 months');
    expect(formatReminderLabel(0)).toBe('At event start');
    expect(formatReminderLabel(60)).toBe('1 hour before');
    expect(formatReminderLabel(1440)).toBe('1 day before');
    expect(formatReminderLabel(10080)).toBe('1 week before');
  });
});

describe('Recurring event projection & reminder planning', () => {
  it('expands recurring events across month window and groups by date', () => {
    const event = makeEvent({
      id: 'evt-drill',
      title: 'Weekly flashlight check',
      category: 'drills',
      rrule: 'FREQ=WEEKLY',
      startAtUtc: Date.UTC(2026, 5, 1, 9, 0, 0),
    });

    const projected = projectEventsForWindow(
      [event],
      Date.UTC(2026, 5, 1, 0, 0, 0),
      Date.UTC(2026, 5, 30, 23, 59, 59),
    );
    expect(projected.length).toBe(5); // Jun 1, 8, 15, 22, 29
    const grouped = groupOccurrencesByDate(projected);
    expect(grouped.size).toBe(5);
  });

  it('deduplicates reminders, skips completed/deleted events, and reports scheduling status honestly', () => {
    const now = Date.UTC(2026, 5, 1, 8, 0, 0);
    const active = makeEvent({
      id: 'evt-1',
      startAtUtc: now + 3 * 86_400_000,
      rrule: 'FREQ=WEEKLY',
      reminderOffsetsMin: [1440, 1440, 60], // intentional duplicate offset
    });
    const completed = makeEvent({
      id: 'evt-done',
      status: 'done',
      startAtUtc: now + 2 * 86_400_000,
    });
    const deleted = makeEvent({
      id: 'evt-del',
      deletedAtUtc: now,
      startAtUtc: now + 2 * 86_400_000,
    });

    const disabledPlan = buildReminderPlan({
      events: [active],
      incidents: [],
      incidentActions: [],
      notificationsEnabled: false,
      nowUtc: now,
    });
    expect(disabledPlan.status).toBe('disabled_in_settings');
    expect(disabledPlan.alarms).toHaveLength(0);

    const enabledPlan = buildReminderPlan({
      events: [active, completed, deleted],
      incidents: [],
      incidentActions: [],
      notificationsEnabled: true,
      nowUtc: now,
    });
    expect(enabledPlan.status).toBe('native_scheduler_not_linked');
    expect(enabledPlan.explanation).toContain('expo-notifications');
    expect(enabledPlan.alarms.every((a) => !a.deepLinkUri.includes('evt-done'))).toBe(true);
    expect(enabledPlan.alarms.every((a) => !a.deepLinkUri.includes('evt-del'))).toBe(true);

    const keys = new Set(enabledPlan.alarms.map((a) => `${a.targetType}:${a.targetId}`));
    expect(keys.size).toBe(enabledPlan.alarms.length); // strictly zero duplicates
  });
});

describe('SQLite migration v3 & event category/checklist CRUD', () => {
  it('migrates to v3 and persists event edits, category, recurrence, reminders, checklist, and deletion', () => {
    const db = createMemoryExecutor();
    try {
      const mig = runMigrations(db, SAFECAL_MIGRATIONS, 1000);
      expect(mig.appliedVersions).toEqual([1, 2, 3, 4, 5]);
      expect(getCurrentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db, { nowUtc: 1000, timezoneIana: 'UTC' });
      const repo = createSafecalRepository(db);

      // Verify seeded event picked up category + checklist
      const smoke = repo.getEventById('evt-smoke');
      expect(smoke?.category).toBe('fire_safety');
      expect(smoke?.checklist.length).toBeGreaterThanOrEqual(2);

      // Create new event with category, checklist, recurrence, multiple reminders
      const created = makeEvent({
        id: 'evt-flood-check',
        title: 'Inspect sandbags & sump pump',
        category: 'flood_rain',
        priority: 'critical',
        rrule: 'FREQ=MONTHLY',
        reminderOffsetsMin: [10080, 1440, 60],
        checklist: [
          { id: 'chk-1', text: 'Check backup battery', done: false },
          { id: 'chk-2', text: 'Clear basement drain', done: false },
        ],
      });
      repo.upsertEvent(created);

      // Edit category + toggle checklist item
      repo.upsertEvent({
        ...created,
        title: 'Inspect sump pump & storm drain',
        category: 'severe_weather',
        checklist: [
          { id: 'chk-1', text: 'Check backup battery', done: true },
          { id: 'chk-2', text: 'Clear basement drain', done: false },
        ],
        versionClock: 2,
      });

      const reloaded = repo.getEventById('evt-flood-check');
      expect(reloaded?.title).toBe('Inspect sump pump & storm drain');
      expect(reloaded?.category).toBe('severe_weather');
      expect(reloaded?.rrule).toBe('FREQ=MONTHLY');
      expect(reloaded?.reminderOffsetsMin).toEqual([10080, 1440, 60]);
      expect(reloaded?.checklist[0]?.done).toBe(true);

      // Soft delete
      repo.softDeleteEvent('evt-flood-check', 2000);
      expect(repo.listEvents().find((e) => e.id === 'evt-flood-check')).toBeUndefined();
    } finally {
      db.close();
    }
  });
});
