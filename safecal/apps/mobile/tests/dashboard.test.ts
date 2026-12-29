import { describe, expect, it } from 'vitest';
import type { CalendarEvent, Incident, RankedAlarm } from '@safecal/core';
import {
  aggregateDashboardSummary,
  buildDashboardQuickActions,
} from '../src/features/dashboard/dashboardData';

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0);

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'evt-1',
    circleId: 'personal',
    title: 'Smoke alarm test',
    notes: null,
    category: 'fire_safety',
    phase: 'prepare',
    priority: 'high',
    startAtUtc: NOW + 2 * 86_400_000,
    endAtUtc: NOW + 2 * 86_400_000 + 1_800_000,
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
    updatedAtUtc: NOW,
    deletedAtUtc: null,
    ...overrides,
  };
}

describe('Home Dashboard aggregation & navigation actions', () => {
  it('exposes all 5 required quick actions mapped to existing routes', () => {
    const actions = buildDashboardQuickActions();
    expect(actions.map((a) => a.id)).toEqual([
      'incident',
      'contacts',
      'guidance',
      'supplies',
      'calendar',
    ]);
    expect(actions.map((a) => a.route)).toEqual([
      '/modals/quick-playbook-picker',
      '/contacts',
      '/(tabs)/guidance',
      '/(tabs)/vault?segment=supplies',
      '/(tabs)/calendar',
    ]);
  });

  it('handles empty state cleanly without fabricating inventory percentages or alerts', () => {
    const summary = aggregateDashboardSummary({
      nowUtc: NOW,
      incidents: [],
      events: [],
      supplies: [],
      checklistTasks: [],
      checklistTitlesById: new Map(),
      contactsCount: 0,
      checklistsCount: 0,
      scheduledAlarms: [],
      preferredCategories: [],
    });

    expect(summary.activeIncidents).toHaveLength(0);
    expect(summary.upcomingEvents).toHaveLength(0);
    expect(summary.pendingTasks).toHaveLength(0);
    expect(summary.alerts).toHaveLength(0);
    expect(summary.preparedness.inventory.healthyPercentage).toBeNull();
    expect(summary.preparedness.checklists.total).toBe(0);
    expect(summary.emptyFlags).toEqual({
      noEvents: true,
      noSupplies: true,
      noContacts: true,
      noChecklists: true,
    });
  });

  it('aggregates expired supplies, low stock, overdue tasks, upcoming reminders, and personalization', () => {
    const activeInc: Incident = {
      id: 'inc-active',
      circleId: 'personal',
      sourcePlaybookId: null,
      playbookSlug: null,
      playbookVersion: null,
      title: 'Live Flood',
      category: 'flood_rain',
      severity: 'critical',
      description: null,
      notes: null,
      sourceCalendarEventId: null,
      state: 'active',
      anchorTimeUtc: NOW,
      timezoneIana: 'UTC',
      startedAtUtc: NOW,
      resolvedAtUtc: null,
      versionClock: 1,
      updatedAtUtc: NOW,
      deletedAtUtc: null,
    };
    const pausedInc: Incident = {
      ...activeInc,
      id: 'inc-paused',
      title: 'Paused Outage',
      state: 'paused',
    };

    const alarm: RankedAlarm = {
      targetType: 'event',
      targetId: 'evt-flood:60',
      fireAtUtc: NOW + 3_600_000,
      phase: 'prepare',
      priority: 'high',
      isActiveIncident: false,
      priorityScore: 100,
      channel: 'routine',
      title: 'Check sump pump',
      body: 'Due soon',
      deepLinkUri: 'safecal://event/evt-flood',
    };

    const summary = aggregateDashboardSummary({
      nowUtc: NOW,
      incidents: [pausedInc, activeInc],
      events: [
        makeEvent({ id: 'evt-fire', category: 'fire_safety', startAtUtc: NOW + 86_400_000 }),
        makeEvent({ id: 'evt-flood', category: 'flood_rain', startAtUtc: NOW + 3 * 86_400_000 }),
        makeEvent({ id: 'evt-done', status: 'done', startAtUtc: NOW + 3600 }),
      ],
      supplies: [
        {
          id: 's-exp',
          name: 'Old Eye Drops',
          category: 'Medical',
          quantity: 1,
          expiresOn: '2026-12-01', // expired
          leadTimeDays: 30,
          locationNote: 'Cabinet',
        },
        {
          id: 's-low',
          name: 'Flashlight Batteries',
          category: 'Power',
          quantity: 1, // low stock + expiring soon
          expiresOn: '2027-01-10',
          leadTimeDays: 14,
          locationNote: 'Drawer',
        },
        {
          id: 's-ok',
          name: 'Drinking Water',
          category: 'Water',
          quantity: 12,
          expiresOn: '2028-01-01',
          leadTimeDays: 30,
          locationNote: 'Garage',
        },
      ],
      checklistTasks: [
        {
          id: 't-overdue',
          checklistId: 'cl-1',
          title: 'Replace CO detector battery',
          notes: null,
          priority: 'high',
          phase: 'prepare',
          dueOn: '2026-12-20',
          isCompleted: false,
          completedAtUtc: null,
          sortOrder: 1,
          updatedAtUtc: NOW,
        },
        {
          id: 't-done',
          checklistId: 'cl-1',
          title: 'Pack radio',
          notes: null,
          priority: 'normal',
          phase: 'prepare',
          dueOn: null,
          isCompleted: true,
          completedAtUtc: NOW,
          sortOrder: 2,
          updatedAtUtc: NOW,
        },
      ],
      checklistTitlesById: new Map([['cl-1', 'Fire Safety']]),
      contactsCount: 2,
      checklistsCount: 1,
      scheduledAlarms: [alarm],
      preferredCategories: ['flood_rain', 'medical'],
    });

    // Active incident ranks before paused
    expect(summary.activeIncidents.map((i) => i.id)).toEqual(['inc-active', 'inc-paused']);

    // Personalized event ordering puts flood_rain first inside 14-day window; done excluded
    expect(summary.upcomingEvents.map((e) => e.id)).toEqual(['evt-flood', 'evt-fire']);

    // Inventory readiness counts
    expect(summary.preparedness.inventory).toEqual({
      total: 3,
      nonExpired: 2,
      expired: 1,
      expiringSoon: 1,
      lowStock: 2,
      healthyPercentage: 67,
    });

    // Alerts ranked critical -> warning -> info and linked to exact screens
    expect(summary.alerts[0]?.kind).toBe('expired_supply');
    expect(summary.alerts[0]?.route).toBe('/(tabs)/vault?segment=supplies');
    expect(summary.alerts.some((a) => a.kind === 'overdue_task' && a.route === '/checklist/cl-1')).toBe(true);
    expect(summary.alerts.some((a) => a.kind === 'low_stock')).toBe(true);
    expect(summary.alerts.some((a) => a.kind === 'expiring_supply')).toBe(true);
    expect(summary.alerts.some((a) => a.kind === 'upcoming_reminder' && a.route === '/event/evt-flood')).toBe(true);

    // Personalized guidance mapped from preferredCategories
    expect(summary.personalizedGuidanceSlugs).toEqual([
      'floods-heavy-rainfall',
      'medical-emergencies',
    ]);
  });
});
