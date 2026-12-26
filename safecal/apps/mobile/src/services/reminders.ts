import {
  IOS_LOCAL_ALARM_CAP,
  expandEventOccurrences,
  selectAlarmsWithinCap,
  type AlarmCandidate,
  type CalendarEvent,
  type Incident,
  type IncidentAction,
  type RankedAlarm,
} from '@safecal/core';

export type ReminderSchedulingStatus =
  | 'native_scheduler_not_linked'
  | 'disabled_in_settings'
  | 'no_upcoming_reminders';

export interface ReminderPlan {
  status: ReminderSchedulingStatus;
  explanation: string;
  alarms: RankedAlarm[];
  totalCandidatesBeforeCap: number;
  droppedByCapCount: number;
  dedupedCount: number;
}

const ROLLING_WINDOW_MS = 90 * 86_400_000;

/**
 * Pure, deterministic reminder planner for Emergency Calendar events and active incidents.
 *
 * Guarantees:
 * - Expands upcoming recurring RRULE occurrences (90-day rolling window) via `@safecal/core`.
 * - Strictly deduplicates by `targetType:targetId` (zero duplicate notifications).
 * - Excludes deleted events, completed/skipped events, and past trigger instants.
 * - Enforces iOS's 64-notification hard cap using priority ranking.
 * - Honestly reports `native_scheduler_not_linked` until `expo-notifications` / `notifee`
 *   is installed and executed in a native Expo Development Build.
 */
export function buildReminderPlan(params: {
  events: readonly CalendarEvent[];
  incidents: readonly Incident[];
  incidentActions: readonly IncidentAction[];
  notificationsEnabled: boolean;
  nowUtc?: number;
  maxSlots?: number;
}): ReminderPlan {
  const nowUtc = params.nowUtc ?? Date.now();
  const maxSlots = params.maxSlots ?? IOS_LOCAL_ALARM_CAP;

  if (!params.notificationsEnabled) {
    return {
      status: 'disabled_in_settings',
      explanation:
        'Local reminders are turned off in Alert Settings. Enable them to prepare notification schedules.',
      alarms: [],
      totalCandidatesBeforeCap: 0,
      droppedByCapCount: 0,
      dedupedCount: 0,
    };
  }

  const windowEndUtc = nowUtc + ROLLING_WINDOW_MS;
  const activeIncidentIds = new Set(
    params.incidents.filter((i) => i.state === 'active').map((i) => i.id),
  );

  const uniqueCandidates = new Map<string, AlarmCandidate>();
  let dedupedCount = 0;

  for (const event of params.events) {
    if (event.deletedAtUtc !== null || event.status !== 'pending') continue;
    if (event.reminderOffsetsMin.length === 0) continue;

    let occurrences;
    try {
      occurrences = expandEventOccurrences({
        event,
        windowStartUtc: nowUtc - 86_400_000,
        windowEndUtc,
        maxOccurrences: 60,
      });
    } catch {
      occurrences = [
        {
          occurrenceKey: `${event.id}:base`,
          startAtUtc: event.startAtUtc,
          endAtUtc: event.endAtUtc,
        },
      ];
    }

    const uniqueOffsets = [...new Set(event.reminderOffsetsMin)];
    for (const occ of occurrences) {
      for (const offsetMin of uniqueOffsets) {
        const fireAtUtc = occ.startAtUtc - offsetMin * 60_000;
        if (fireAtUtc < nowUtc + 1_000) continue;

        const targetId = `${occ.occurrenceKey}:${offsetMin}`;
        if (uniqueCandidates.has(`event:${targetId}`)) {
          dedupedCount += 1;
          continue;
        }
        uniqueCandidates.set(`event:${targetId}`, {
          targetType: 'event',
          targetId,
          fireAtUtc,
          phase: event.phase,
          priority: event.priority,
          isActiveIncident: false,
          title: event.title,
          body: event.notes ?? 'Upcoming Safecal preparedness event',
          deepLinkUri: `safecal://event/${event.id}`,
        });
      }
    }
  }

  for (const action of params.incidentActions) {
    if (action.state !== 'pending' && action.state !== 'deferred') continue;
    const fireAtUtc = action.deferredUntilUtc ?? action.dueAtUtc;
    if (fireAtUtc < nowUtc + 1_000) continue;

    const key = `incident_action:${action.id}`;
    if (uniqueCandidates.has(key)) {
      dedupedCount += 1;
      continue;
    }
    uniqueCandidates.set(key, {
      targetType: 'incident_action',
      targetId: action.id,
      fireAtUtc,
      phase: action.phase,
      priority: action.priority,
      isActiveIncident: activeIncidentIds.has(action.incidentId),
      title: action.title,
      body: action.bullets[0] ?? 'Open Incident Mode',
      deepLinkUri: `safecal://incident/${action.incidentId}`,
    });
  }

  const allCandidates = [...uniqueCandidates.values()];
  const alarms = selectAlarmsWithinCap(allCandidates, nowUtc, maxSlots);
  const droppedByCapCount = Math.max(0, allCandidates.length - alarms.length);

  if (allCandidates.length === 0) {
    return {
      status: 'no_upcoming_reminders',
      explanation: 'No future reminders are currently queued.',
      alarms: [],
      totalCandidatesBeforeCap: 0,
      droppedByCapCount: 0,
      dedupedCount,
    };
  }

  const capNote =
    droppedByCapCount > 0
      ? ` ${droppedByCapCount} lower-priority reminder(s) deferred to stay within the ${maxSlots}-slot iOS cap.`
      : '';

  return {
    status: 'native_scheduler_not_linked',
    explanation:
      `${alarms.length} reminder(s) are calculated, deduplicated, and saved in local SQLite metadata.` +
      ` Native OS delivery requires linking expo-notifications/notifee in a dev build.${capNote}`,
    alarms,
    totalCandidatesBeforeCap: allCandidates.length,
    droppedByCapCount,
    dedupedCount,
  };
}
