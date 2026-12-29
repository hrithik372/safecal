import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  IOS_LOCAL_ALARM_CAP,
  STALE_ALERT_THRESHOLD_MS,
  evaluateOfficialAlertStatus,
  getUnconnectedAlertFeedSnapshot,
  type CalendarEvent,
  type Incident,
  type IncidentAction,
  type OfficialAlert,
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
import {
  applyQuietHours,
  buildReminderPlan,
  diffScheduledAlarms,
} from '../src/services/reminders';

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

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  const start = Date.UTC(2026, 11, 29, 15, 0, 0);
  return {
    id: 'evt-1',
    circleId: 'personal',
    title: 'Storm shutter check',
    notes: 'Verify latches',
    category: 'severe_weather',
    phase: 'respond',
    priority: 'high',
    startAtUtc: start,
    endAtUtc: start + 3_600_000,
    timezoneIana: 'UTC',
    isAllDay: false,
    rrule: null,
    status: 'pending',
    completedAtUtc: null,
    sourceSupplyId: null,
    sourceIncidentId: null,
    reminderOffsetsMin: [60],
    checklist: [],
    versionClock: 1,
    updatedAtUtc: start - 86_400_000,
    deletedAtUtc: null,
    ...overrides,
  };
}

describe('Quiet hours & notification planning', () => {
  it('shifts routine reminders out of midnight-wrapping quiet hours while bypassing critical alerts', () => {
    // Construct a local timestamp at 23:30
    const lateNight = new Date(2026, 11, 29, 23, 30, 0, 0).getTime();

    const routine = applyQuietHours(lateNight, '22:00', '07:00', false);
    expect(routine.shifted).toBe(true);
    const shiftedDate = new Date(routine.fireAtUtc);
    expect(shiftedDate.getDate()).toBe(30);
    expect(shiftedDate.getHours()).toBe(7);
    expect(shiftedDate.getMinutes()).toBe(0);

    const critical = applyQuietHours(lateNight, '22:00', '07:00', true);
    expect(critical.shifted).toBe(false);
    expect(critical.fireAtUtc).toBe(lateNight);
  });

  it('respects category toggles, handles recurring events, prevents duplicates, and enforces 64-slot cap', () => {
    const now = new Date(2026, 11, 29, 10, 0, 0, 0).getTime();
    const calEvent = makeEvent({
      id: 'evt-cal',
      category: 'power_outage',
      phase: 'respond',
      startAtUtc: now + 2 * 86_400_000,
      endAtUtc: now + 2 * 86_400_000 + 3_600_000,
      reminderOffsetsMin: [1440, 1440, 60], // duplicate offset
      rrule: 'FREQ=WEEKLY',
    });
    const drillEvent = makeEvent({
      id: 'evt-drill',
      title: 'Monthly fire drill',
      category: 'drills',
      phase: 'prepare',
      startAtUtc: now + 3 * 86_400_000,
      endAtUtc: now + 3 * 86_400_000 + 1_800_000,
    });

    const inc: Incident = {
      id: 'inc-1',
      circleId: 'personal',
      sourcePlaybookId: 'pb-1',
      playbookSlug: 'extended-power-outage',
      playbookVersion: 1,
      title: 'Power Outage',
      state: 'active',
      anchorTimeUtc: now,
      timezoneIana: 'UTC',
      startedAtUtc: now,
      resolvedAtUtc: null,
      versionClock: 1,
      updatedAtUtc: now,
      deletedAtUtc: null,
    };
    const incAction: IncidentAction = {
      id: 'act-1',
      incidentId: 'inc-1',
      sortOrder: 1,
      offsetMinutes: 30,
      dueAtUtc: now + 30 * 60_000,
      phase: 'respond',
      priority: 'critical',
      roleTag: 'any_adult',
      title: 'Unplug sensitive electronics',
      bullets: ['Protect appliances from surge'],
      isCritical: true,
      escalationAfterMin: 15,
      state: 'pending',
      deferredUntilUtc: null,
      completedAtUtc: null,
      note: null,
      versionClock: 1,
      updatedAtUtc: now,
    };

    const dueIso = new Date(now + 4 * 86_400_000).toISOString().slice(0, 10);
    const checklistTask = {
      id: 'task-1',
      checklistId: 'chk-1',
      title: 'Charge backup radio',
      notes: 'Hall closet',
      priority: 'high' as const,
      phase: 'prepare' as const,
      dueOn: dueIso,
      isCompleted: false,
      completedAtUtc: null,
      sortOrder: 1,
      updatedAtUtc: now,
    };

    const supply = {
      id: 'sup-1',
      name: 'First-aid bandages',
      category: 'Medical',
      quantity: 1,
      unit: 'box',
      expiresOn: new Date(now + 20 * 86_400_000).toISOString().slice(0, 10),
      leadTimeDays: 10,
      locationNote: 'Bathroom cabinet',
      renewalEventId: null,
    };

    // Disable preparation & checklist categories; calendar & incident remain active
    const filteredPlan = buildReminderPlan({
      events: [calEvent, drillEvent],
      incidents: [inc],
      incidentActions: [incAction],
      checklistTasks: [checklistTask],
      supplies: [supply],
      preferences: {
        notificationsEnabled: true,
        calendarEnabled: true,
        preparationEnabled: false,
        checklistEnabled: false,
        incidentEnabled: true,
      },
      permissionStatus: 'granted',
      nowUtc: now,
    });

    expect(filteredPlan.status).toBe('ready');
    expect(filteredPlan.alarms.some((a) => a.targetType === 'incident_action')).toBe(true);
    expect(filteredPlan.alarms.some((a) => a.deepLinkUri.includes('evt-cal'))).toBe(true);
    expect(filteredPlan.alarms.some((a) => a.deepLinkUri.includes('evt-drill'))).toBe(false);
    expect(filteredPlan.alarms.some((a) => a.targetType === 'supply')).toBe(false);
    expect(filteredPlan.alarms.some((a) => a.targetId.startsWith('cltask:'))).toBe(false);

    // Strictly unique keys
    const keys = new Set(filteredPlan.alarms.map((a) => `${a.targetType}:${a.targetId}`));
    expect(keys.size).toBe(filteredPlan.alarms.length);

    // All categories enabled includes supply & checklist
    const fullPlan = buildReminderPlan({
      events: [calEvent, drillEvent],
      incidents: [inc],
      incidentActions: [incAction],
      checklistTasks: [checklistTask],
      supplies: [supply],
      permissionStatus: 'granted',
      nowUtc: now,
    });
    expect(fullPlan.alarms.some((a) => a.targetType === 'supply')).toBe(true);
    expect(fullPlan.alarms.some((a) => a.targetId.startsWith('cltask:'))).toBe(true);

    // Cap enforcement with 80 events
    const manyEvents = Array.from({ length: 80 }, (_, idx) =>
      makeEvent({
        id: `evt-bulk-${idx}`,
        startAtUtc: now + (idx + 1) * 3_600_000 * 2,
        endAtUtc: now + (idx + 1) * 3_600_000 * 2 + 1_800_000,
        reminderOffsetsMin: [60],
      }),
    );
    const cappedPlan = buildReminderPlan({
      events: manyEvents,
      incidents: [],
      incidentActions: [],
      permissionStatus: 'granted',
      nowUtc: now,
    });
    expect(cappedPlan.alarms.length).toBe(IOS_LOCAL_ALARM_CAP);
    expect(cappedPlan.droppedByCapCount).toBeGreaterThan(0);

    // Permission denied message transparency
    const deniedPlan = buildReminderPlan({
      events: [calEvent],
      incidents: [],
      incidentActions: [],
      permissionStatus: 'denied',
      nowUtc: now,
    });
    expect(deniedPlan.status).toBe('permission_denied');
    expect(deniedPlan.explanation.toLowerCase()).toContain('denied');

    // Unavailable runtime transparency (e.g., web)
    const unavailablePlan = buildReminderPlan({
      events: [calEvent],
      incidents: [],
      incidentActions: [],
      permissionStatus: 'unavailable',
      nowUtc: now,
    });
    expect(unavailablePlan.status).toBe('native_unavailable');
  });

  it('diffs scheduled alarms cleanly for cancellation and rescheduling without duplicates', () => {
    const now = Date.UTC(2026, 11, 29, 10, 0, 0);
    const planV1 = buildReminderPlan({
      events: [
        makeEvent({ id: 'e1', startAtUtc: now + 86_400_000, reminderOffsetsMin: [60] }),
        makeEvent({ id: 'e2', startAtUtc: now + 2 * 86_400_000, reminderOffsetsMin: [60] }),
      ],
      incidents: [],
      incidentActions: [],
      nowUtc: now,
    });
    const currentKeys = planV1.alarms.map((a) => `${a.targetType}:${a.targetId}`);

    // Delete e2, keep e1 unchanged, add e3
    const planV2 = buildReminderPlan({
      events: [
        makeEvent({ id: 'e1', startAtUtc: now + 86_400_000, reminderOffsetsMin: [60] }),
        makeEvent({ id: 'e3', startAtUtc: now + 3 * 86_400_000, reminderOffsetsMin: [60] }),
      ],
      incidents: [],
      incidentActions: [],
      nowUtc: now,
    });

    const diff = diffScheduledAlarms(currentKeys, planV2.alarms);
    expect(diff.toCancel).toHaveLength(1);
    expect(diff.toCancel[0]).toContain('e2');
    expect(diff.toSchedule).toHaveLength(1);
    expect(diff.toSchedule[0]?.targetId).toContain('e3');
  });
});

describe('Official emergency alert verification & unconnected honesty', () => {
  it('never fabricates alerts when unconnected and marks expired/stale/unverified alerts accurately', () => {
    const feed = getUnconnectedAlertFeedSnapshot();
    expect(feed.connectionState).toBe('not_connected');
    expect(feed.alerts).toHaveLength(0);
    expect(feed.statusMessage.toLowerCase()).toContain('not connected');

    const now = Date.UTC(2026, 11, 29, 12, 0, 0);
    const base: OfficialAlert = {
      id: 'cap-1',
      sourceAgency: 'NWS',
      sourceUrl: 'https://www.weather.gov',
      regionCode: 'US',
      headline: 'Flood Watch',
      description: 'Test evaluation contract only',
      severity: 'moderate',
      verificationStatus: 'verified',
      issuedAtUtc: now - 3_600_000,
      expiresAtUtc: now + 3_600_000,
      fetchedAtUtc: now - 60_000,
    };

    expect(evaluateOfficialAlertStatus(base, now)).toBe('verified');
    expect(
      evaluateOfficialAlertStatus({ ...base, verificationStatus: 'unverified' }, now),
    ).toBe('unverified');
    expect(evaluateOfficialAlertStatus({ ...base, expiresAtUtc: now - 1 }, now)).toBe('stale');
    expect(
      evaluateOfficialAlertStatus(
        { ...base, fetchedAtUtc: now - STALE_ALERT_THRESHOLD_MS - 1 },
        now,
      ),
    ).toBe('stale');
  });
});

describe('SQLite migration v6: notification preferences & history persistence', () => {
  it('persists v6 notification preferences, official source flags, and clearAllNotifications across restart', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safecal-notif-test-'));
    const file = path.join(dir, 'notif.db');
    const now = Date.UTC(2026, 11, 29, 8, 0, 0);

    try {
      const db1 = createDiskExecutor(file);
      const mig = runMigrations(db1, SAFECAL_MIGRATIONS, now);
      expect(mig.appliedVersions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(getCurrentSchemaVersion(db1)).toBe(LATEST_SCHEMA_VERSION);

      seedDatabaseIfNeeded(db1, { nowUtc: now, timezoneIana: 'UTC' });
      const repo1 = createSafecalRepository(db1);

      repo1.updateSettings({
        notifCalendarEnabled: false,
        notifChecklistEnabled: true,
        notifPreparationEnabled: false,
        notifIncidentEnabled: true,
        notifSoundEnabled: false,
        notifVibrationEnabled: false,
        defaultReminderMin: 1440,
        quietHoursStart: '22:30',
        quietHoursEnd: '06:30',
      });

      const n1 = repo1.addNotification({
        title: 'Local Drill Reminder',
        body: 'Household fire drill in 1 hour',
        category: 'digest',
        deepLinkUri: 'safecal://event/evt-smoke',
        isOfficial: false,
        sourceName: null,
      });
      repo1.addNotification({
        title: 'Verified Agency Test',
        body: 'Schema persistence check',
        category: 'critical',
        deepLinkUri: 'safecal://notifications',
        isOfficial: true,
        sourceName: 'Test Agency Schema',
      });

      repo1.markNotificationRead(n1.id);
      db1.close();

      // Reopen DB
      const db2 = createDiskExecutor(file);
      runMigrations(db2, SAFECAL_MIGRATIONS, now + 1000);
      const repo2 = createSafecalRepository(db2);

      const settings = repo2.getSettings();
      expect(settings.notifCalendarEnabled).toBe(false);
      expect(settings.notifChecklistEnabled).toBe(true);
      expect(settings.notifPreparationEnabled).toBe(false);
      expect(settings.notifIncidentEnabled).toBe(true);
      expect(settings.notifSoundEnabled).toBe(false);
      expect(settings.notifVibrationEnabled).toBe(false);
      expect(settings.defaultReminderMin).toBe(1440);
      expect(settings.quietHoursStart).toBe('22:30');
      expect(settings.quietHoursEnd).toBe('06:30');

      const list = repo2.listNotifications();
      const loadedOfficial = list.find((n) => n.isOfficial);
      expect(loadedOfficial?.sourceName).toBe('Test Agency Schema');
      expect(list.find((n) => n.id === n1.id)?.read).toBe(true);

      // Clear all notifications persists
      repo2.clearAllNotifications(now + 2000);
      expect(repo2.listNotifications()).toHaveLength(0);

      db2.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
