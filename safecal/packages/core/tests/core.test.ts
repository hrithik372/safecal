import { describe, expect, it } from 'vitest';
import {
  ANDROID_LOCAL_ALARM_CAP,
  IOS_LOCAL_ALARM_CAP,
  STARTER_PLAYBOOKS,
  calculateReadinessScore,
  expandEventOccurrences,
  exportCalendarToICS,
  foldIcsLine,
  getStarterPlaybookBySlug,
  instantiatePlaybook,
  listSupportedRegions,
  mergeCalendarEventLWW,
  mergeIncidentActionState,
  resolveRegionConfig,
  selectAlarmsWithinCap,
  shiftIncidentAnchor,
  transitionIncidentState,
  unionActionEventLogs,
  utcToWallClock,
  type AlarmCandidate,
  type CalendarEvent,
} from '../src/index.js';

function makeIdFactory() {
  let seq = 0;
  return () => `id-${++seq}`;
}

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'evt-1',
    circleId: 'circle-personal',
    title: 'Test smoke & CO alarms',
    notes: 'Check basement and bedroom hallway',
    category: 'fire_safety',
    phase: 'prepare',
    priority: 'high',
    startAtUtc: Date.UTC(2025, 0, 1, 15, 0, 0),
    endAtUtc: Date.UTC(2025, 0, 1, 15, 30, 0),
    timezoneIana: 'America/New_York',
    isAllDay: false,
    rrule: null,
    status: 'pending',
    completedAtUtc: null,
    sourceSupplyId: null,
    sourceIncidentId: null,
    reminderOffsetsMin: [60],
    checklist: [],
    versionClock: 1,
    updatedAtUtc: Date.UTC(2025, 0, 1, 12, 0, 0),
    deletedAtUtc: null,
    ...overrides,
  };
}

describe('Starter playbooks & engine', () => {
  it('ships exactly 8 validated household starter playbooks with <=3 bullets per step', () => {
    expect(STARTER_PLAYBOOKS).toHaveLength(8);
    const slugs = new Set(STARTER_PLAYBOOKS.map((p) => p.slug));
    expect(slugs.size).toBe(8);

    for (const pb of STARTER_PLAYBOOKS) {
      expect(pb.steps.length).toBeGreaterThanOrEqual(5);
      for (const step of pb.steps) {
        expect(step.bullets.length).toBeGreaterThanOrEqual(1);
        expect(step.bullets.length).toBeLessThanOrEqual(3);
      }
    }
  });

  it('instantiates immutable snapshots and initial event log', () => {
    const storm = getStarterPlaybookBySlug('severe-storm-hurricane');
    expect(storm).toBeDefined();

    const anchor = Date.UTC(2026, 7, 20, 18, 0, 0);
    const { incident, actions, initialLog } = instantiatePlaybook({
      playbook: storm!,
      circleId: 'circle-home',
      anchorTimeUtc: anchor,
      timezoneIana: 'America/New_York',
      mode: 'scheduled',
      nowUtc: anchor - 86_400_000,
      idFactory: makeIdFactory(),
    });

    expect(incident.state).toBe('scheduled');
    expect(incident.startedAtUtc).toBeNull();
    expect(actions).toHaveLength(storm!.steps.length);
    expect(initialLog).toHaveLength(actions.length);
    // First step is T-48h (-2880m)
    expect(actions[0]?.dueAtUtc).toBe(anchor - 2880 * 60_000);
    // Anchor step (order 5) is T+0
    expect(actions[4]?.dueAtUtc).toBe(anchor);
  });

  it('shifts anchor only for pending and deferred actions', () => {
    const outage = getStarterPlaybookBySlug('extended-power-outage')!;
    const t0 = Date.UTC(2026, 10, 1, 10, 0, 0);
    const { incident, actions } = instantiatePlaybook({
      playbook: outage,
      circleId: 'circle-home',
      anchorTimeUtc: t0,
      timezoneIana: 'UTC',
      mode: 'immediate',
      idFactory: makeIdFactory(),
    });

    const modified = actions.map((a, idx) => {
      if (idx === 0) return { ...a, state: 'done' as const };
      if (idx === 1) return { ...a, state: 'deferred' as const, deferredUntilUtc: t0 + 999 };
      return a;
    });

    const t1 = t0 + 60 * 60_000;
    const shifted = shiftIncidentAnchor(incident, modified, t1, t1);
    expect(shifted.incident.anchorTimeUtc).toBe(t1);
    expect(shifted.updatedActions[0]?.dueAtUtc).toBe(t0); // done stays unchanged
    expect(shifted.updatedActions[1]?.state).toBe('pending');
    expect(shifted.updatedActions[1]?.dueAtUtc).toBe(t1 + 15 * 60_000); // deferred shifted
  });

  it('enforces legal incident lifecycle transitions', () => {
    const fire = getStarterPlaybookBySlug('house-fire-evacuation')!;
    const { incident } = instantiatePlaybook({
      playbook: fire,
      circleId: 'c1',
      anchorTimeUtc: 1_000,
      timezoneIana: 'UTC',
      mode: 'immediate',
      nowUtc: 1_000,
      idFactory: makeIdFactory(),
    });

    const recovering = transitionIncidentState(incident, 'recovering', 2_000);
    const resolved = transitionIncidentState(recovering, 'resolved', 3_000);
    const archived = transitionIncidentState(resolved, 'archived', 4_000);
    expect(archived.resolvedAtUtc).toBe(3_000);
    expect(() => transitionIncidentState(archived, 'active', 5_000)).toThrow(
      /Invalid incident state transition/,
    );
  });
});

describe('DST-safe RRULE recurrence expander', () => {
  it('preserves local wall clock across US spring-forward DST transition', () => {
    // 2025-03-08 09:00 EST (UTC-5) -> 14:00 UTC
    const event = makeEvent({
      startAtUtc: Date.UTC(2025, 2, 8, 14, 0, 0),
      endAtUtc: Date.UTC(2025, 2, 8, 14, 30, 0),
      timezoneIana: 'America/New_York',
      rrule: 'FREQ=DAILY;COUNT=3',
    });

    const occ = expandEventOccurrences({
      event,
      windowStartUtc: Date.UTC(2025, 2, 7, 0, 0, 0),
      windowEndUtc: Date.UTC(2025, 2, 12, 0, 0, 0),
    });

    expect(occ).toHaveLength(3);
    for (const item of occ) {
      const wc = utcToWallClock(item.startAtUtc, 'America/New_York');
      expect(wc.hour).toBe(9);
      expect(wc.minute).toBe(0);
    }
    // Day 1 is 14:00 UTC (EST), Days 2 & 3 are 13:00 UTC (EDT)
    expect(new Date(occ[0]!.startAtUtc).getUTCHours()).toBe(14);
    expect(new Date(occ[1]!.startAtUtc).getUTCHours()).toBe(13);
    expect(new Date(occ[2]!.startAtUtc).getUTCHours()).toBe(13);
  });

  it('preserves local wall clock across US fall-back DST transition', () => {
    // 2025-11-01 09:00 EDT (UTC-4) -> 13:00 UTC
    const event = makeEvent({
      startAtUtc: Date.UTC(2025, 10, 1, 13, 0, 0),
      timezoneIana: 'America/New_York',
      rrule: 'FREQ=DAILY;COUNT=3',
    });

    const occ = expandEventOccurrences({
      event,
      windowStartUtc: Date.UTC(2025, 10, 1, 0, 0, 0),
      windowEndUtc: Date.UTC(2025, 10, 5, 0, 0, 0),
    });

    expect(occ).toHaveLength(3);
    expect(new Date(occ[0]!.startAtUtc).getUTCHours()).toBe(13);
    expect(new Date(occ[1]!.startAtUtc).getUTCHours()).toBe(14); // shifted to EST
  });

  it('clamps monthly 31st and yearly leap-day Feb 29 cleanly', () => {
    const monthly = makeEvent({
      startAtUtc: Date.UTC(2025, 0, 31, 10, 0, 0),
      timezoneIana: 'UTC',
      rrule: 'FREQ=MONTHLY;COUNT=3',
    });
    const mOcc = expandEventOccurrences({
      event: monthly,
      windowStartUtc: Date.UTC(2025, 0, 1, 0, 0, 0),
      windowEndUtc: Date.UTC(2025, 5, 1, 0, 0, 0),
    });
    expect(mOcc.map((o) => o.occurrenceKey)).toEqual([
      'evt-1:2025-01-31T10:00',
      'evt-1:2025-02-28T10:00',
      'evt-1:2025-03-31T10:00',
    ]);

    const leap = makeEvent({
      startAtUtc: Date.UTC(2024, 1, 29, 10, 0, 0),
      timezoneIana: 'UTC',
      rrule: 'FREQ=YEARLY;COUNT=2',
    });
    const lOcc = expandEventOccurrences({
      event: leap,
      windowStartUtc: Date.UTC(2024, 0, 1, 0, 0, 0),
      windowEndUtc: Date.UTC(2026, 0, 1, 0, 0, 0),
    });
    expect(lOcc.map((o) => o.occurrenceKey)).toEqual([
      'evt-1:2024-02-29T10:00',
      'evt-1:2025-02-28T10:00',
    ]);
  });

  it('supports WEEKLY BYDAY and suppresses deleted events', () => {
    const weekly = makeEvent({
      startAtUtc: Date.UTC(2025, 0, 6, 9, 0, 0), // Monday
      timezoneIana: 'UTC',
      rrule: 'FREQ=WEEKLY;BYDAY=MO,FR;COUNT=4',
    });
    const wOcc = expandEventOccurrences({
      event: weekly,
      windowStartUtc: Date.UTC(2025, 0, 1, 0, 0, 0),
      windowEndUtc: Date.UTC(2025, 1, 1, 0, 0, 0),
    });
    expect(wOcc.map((o) => o.occurrenceKey)).toEqual([
      'evt-1:2025-01-06T09:00',
      'evt-1:2025-01-10T09:00',
      'evt-1:2025-01-13T09:00',
      'evt-1:2025-01-17T09:00',
    ]);

    expect(
      expandEventOccurrences({
        event: { ...weekly, deletedAtUtc: Date.now() },
        windowStartUtc: 0,
        windowEndUtc: Date.UTC(2030, 0, 1),
      }),
    ).toEqual([]);
  });
});

describe('64-slot Local Alarm Reconciler', () => {
  it('caps at 64 on iOS and prioritizes active-incident & critical alarms over routine', () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0);
    const candidates: AlarmCandidate[] = [];

    // 80 routine alarms firing sooner
    for (let i = 0; i < 80; i++) {
      candidates.push({
        targetType: 'event',
        targetId: `routine-${i}`,
        fireAtUtc: now + (i + 1) * 60_000,
        phase: 'prepare',
        priority: 'normal',
        isActiveIncident: false,
        title: `Routine ${i}`,
        body: 'Check',
        deepLinkUri: `safecal://event/routine-${i}`,
      });
    }
    // 10 active incident critical alarms firing later
    for (let i = 0; i < 10; i++) {
      candidates.push({
        targetType: 'incident_action',
        targetId: `inc-${i}`,
        fireAtUtc: now + (1000 + i) * 60_000,
        phase: 'respond',
        priority: 'critical',
        isActiveIncident: true,
        title: `Incident Step ${i}`,
        body: 'Act now',
        deepLinkUri: `safecal://incident/abc`,
      });
    }
    // 1 past alarm (must be dropped)
    candidates.push({
      targetType: 'event',
      targetId: 'past-1',
      fireAtUtc: now - 5_000,
      phase: 'respond',
      priority: 'critical',
      isActiveIncident: true,
      title: 'Old',
      body: 'Past',
      deepLinkUri: 'safecal://today',
    });

    const selected = selectAlarmsWithinCap(candidates, now, IOS_LOCAL_ALARM_CAP);
    expect(selected).toHaveLength(64);
    expect(selected.slice(0, 10).every((a) => a.isActiveIncident)).toBe(true);
    expect(selected.find((a) => a.targetId === 'past-1')).toBeUndefined();
    expect(ANDROID_LOCAL_ALARM_CAP).toBe(200);
  });
});

describe('Readiness score', () => {
  it('computes transparent 40/35/25 score and prioritizes missing contacts first', () => {
    const low = calculateReadinessScore({
      checksDueLast90d: 4,
      checksCompletedOnTime: 2,
      totalTrackedSupplies: 4,
      nonExpiredSupplies: 4,
      hasEmergencyContact: false,
      hasRallyPoint: false,
      hasUtilityShutoff: false,
    });
    expect(low.breakdown).toEqual({ checks: 20, supplies: 35, vault: 0 });
    expect(low.score).toBe(55);
    expect(low.nextHighestImpactTip).toMatch(/emergency contact/i);

    const perfect = calculateReadinessScore({
      checksDueLast90d: 5,
      checksCompletedOnTime: 5,
      totalTrackedSupplies: 6,
      nonExpiredSupplies: 6,
      hasEmergencyContact: true,
      hasRallyPoint: true,
      hasUtilityShutoff: true,
    });
    expect(perfect.score).toBe(100);
  });
});

describe('RFC 5545 .ics export', () => {
  it('emits valid CRLF structure, folds >75-octet lines, and redacts sensitive titles when enabled', () => {
    const longEvent = makeEvent({
      title:
        'Verify pediatric epinephrine auto-injector expiration dates and backup storage cooler readiness',
      notes: 'Keep spare kit in hallway; check battery, lamp, and seal.',
      rrule: 'FREQ=MONTHLY;INTERVAL=6',
      reminderOffsetsMin: [1440, 60],
    });

    const ics = exportCalendarToICS({
      calendarName: 'Family Safety Plan',
      events: [longEvent],
      generatedAtUtc: Date.UTC(2026, 0, 1, 0, 0, 0),
    });

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('RRULE:FREQ=MONTHLY;INTERVAL=6\r\n');
    expect(ics).toContain('TRIGGER:-PT1440M\r\n');
    expect(ics).toContain('TRIGGER:-PT60M\r\n');
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }

    const folded = foldIcsLine('SUMMARY:' + 'A'.repeat(120));
    expect(folded).toContain('\r\n ');

    const redacted = exportCalendarToICS({
      calendarName: 'Family Safety Plan',
      events: [longEvent],
      generatedAtUtc: Date.UTC(2026, 0, 1, 0, 0, 0),
      redactSensitiveTitles: true,
    });
    expect(redacted).not.toContain('epinephrine');
    expect(redacted).toContain('SUMMARY:Safecal PREPARE Check');
  });
});

describe('Regions & offline conflict merge', () => {
  it('resolves regional emergency numbers and falls back to 112 internationally', () => {
    expect(resolveRegionConfig('us').emergencyNumber).toBe('911');
    expect(resolveRegionConfig('IN').emergencyNumber).toBe('112');
    expect(resolveRegionConfig('UK').emergencyNumber).toBe('999');
    expect(resolveRegionConfig('AU').emergencyNumber).toBe('000');
    expect(resolveRegionConfig('ZZ').emergencyNumber).toBe('112');
    expect(listSupportedRegions().length).toBeGreaterThanOrEqual(8);
  });

  it('applies safety-first monotonic state merge & append-only log union', () => {
    const t = Date.UTC(2026, 0, 1, 10, 0, 0);
    // Concurrent stale pending must never overwrite blocked or done
    expect(
      mergeIncidentActionState(
        { state: 'pending', updatedAtUtc: t + 10_000, actorId: 'a' },
        { state: 'done', updatedAtUtc: t, actorId: 'b' },
      ),
    ).toBe('done');
    expect(
      mergeIncidentActionState(
        { state: 'done', updatedAtUtc: t, actorId: 'a' },
        { state: 'blocked', updatedAtUtc: t + 5_000, actorId: 'b' },
      ),
    ).toBe('blocked');

    const logs = unionActionEventLogs(
      [{ id: '1', opId: 'op-1', incidentActionId: 'a1', actorId: 'u1', eventType: 'created', payload: null, occurredAtUtc: 100 }],
      [
        { id: '1b', opId: 'op-1', incidentActionId: 'a1', actorId: 'u1', eventType: 'created', payload: null, occurredAtUtc: 100 },
        { id: '2', opId: 'op-2', incidentActionId: 'a1', actorId: 'u2', eventType: 'done', payload: null, occurredAtUtc: 200 },
      ],
    );
    expect(logs).toHaveLength(2);
    expect(logs.map((l) => l.opId)).toEqual(['op-1', 'op-2']);

    const e1 = makeEvent({ id: 'e', title: 'Old', updatedAtUtc: 100 });
    const e2 = makeEvent({ id: 'e', title: 'New', updatedAtUtc: 200 });
    expect(mergeCalendarEventLWW(e1, 'a', e2, 'b').title).toBe('New');
  });
});
