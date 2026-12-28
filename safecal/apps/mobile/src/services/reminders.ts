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
import type { PersistedChecklistTask, PersistedSupplyItem } from '@/db';

export type ReminderSchedulingStatus =
  | 'ready'
  | 'permission_denied'
  | 'native_unavailable'
  | 'disabled_in_settings'
  | 'no_upcoming_reminders';

export interface NotificationPreferences {
  notificationsEnabled: boolean;
  calendarEnabled: boolean;
  checklistEnabled: boolean;
  preparationEnabled: boolean;
  incidentEnabled: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  defaultReminderMin: number;
  quietHoursStart: string | null; // HH:MM
  quietHoursEnd: string | null; // HH:MM
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  notificationsEnabled: true,
  calendarEnabled: true,
  checklistEnabled: true,
  preparationEnabled: true,
  incidentEnabled: true,
  soundEnabled: true,
  vibrationEnabled: true,
  defaultReminderMin: 60,
  quietHoursStart: null,
  quietHoursEnd: null,
};

export interface ReminderPlan {
  status: ReminderSchedulingStatus;
  explanation: string;
  alarms: RankedAlarm[];
  totalCandidatesBeforeCap: number;
  droppedByCapCount: number;
  dedupedCount: number;
  shiftedByQuietHoursCount: number;
}

const ROLLING_WINDOW_MS = 90 * 86_400_000;

function parseTimeMinutes(raw: string | null): number | null {
  if (!raw) return null;
  const match = raw.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Checks whether `fireAtUtc` falls inside local quiet hours [start, end).
 * If so, shifts the timestamp to the end of the quiet-hours window so routine
 * reminders do not wake the household overnight. Critical/incident alerts bypass.
 */
export function applyQuietHours(
  fireAtUtc: number,
  quietHoursStart: string | null,
  quietHoursEnd: string | null,
  bypassQuietHours: boolean,
): { fireAtUtc: number; shifted: boolean } {
  if (bypassQuietHours) return { fireAtUtc, shifted: false };
  const startMin = parseTimeMinutes(quietHoursStart);
  const endMin = parseTimeMinutes(quietHoursEnd);
  if (startMin === null || endMin === null || startMin === endMin) {
    return { fireAtUtc, shifted: false };
  }

  const d = new Date(fireAtUtc);
  const curMin = d.getHours() * 60 + d.getMinutes();

  const wrapsMidnight = startMin > endMin;
  const inQuietWindow = wrapsMidnight
    ? curMin >= startMin || curMin < endMin
    : curMin >= startMin && curMin < endMin;

  if (!inQuietWindow) {
    return { fireAtUtc, shifted: false };
  }

  const target = new Date(fireAtUtc);
  const endHour = Math.floor(endMin / 60);
  const endMinute = endMin % 60;
  if (wrapsMidnight && curMin >= startMin) {
    target.setDate(target.getDate() + 1);
  }
  target.setHours(endHour, endMinute, 0, 0);
  return { fireAtUtc: target.getTime(), shifted: true };
}

/**
 * Single unified deterministic notification planner for Safecal.
 *
 * Covers:
 * - Upcoming emergency calendar events (incl. recurring RRULE expansion)
 * - Safety drills & preparation reminders
 * - Incomplete high-priority checklist deadlines
 * - Emergency supply inspection/expiration reminders
 * - Incident action & recovery reminders
 *
 * Respects all user preferences (category toggles, quiet hours, default offset),
 * strictly deduplicates by `targetType:targetId`, excludes deleted/completed/past
 * items, and enforces iOS's 64-notification cap.
 */
export function buildReminderPlan(params: {
  events: readonly CalendarEvent[];
  incidents: readonly Incident[];
  incidentActions: readonly IncidentAction[];
  checklistTasks?: readonly PersistedChecklistTask[];
  supplies?: readonly PersistedSupplyItem[];
  preferences?: Partial<NotificationPreferences>;
  notificationsEnabled?: boolean;
  permissionStatus?: 'granted' | 'denied' | 'undetermined' | 'unavailable';
  nowUtc?: number;
  maxSlots?: number;
}): ReminderPlan {
  const nowUtc = params.nowUtc ?? Date.now();
  const maxSlots = params.maxSlots ?? IOS_LOCAL_ALARM_CAP;
  const prefs: NotificationPreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...params.preferences,
    ...(params.notificationsEnabled !== undefined
      ? { notificationsEnabled: params.notificationsEnabled }
      : {}),
  };

  if (!prefs.notificationsEnabled) {
    return {
      status: 'disabled_in_settings',
      explanation:
        'Local reminders are turned off in Alert Settings. Enable them to schedule upcoming notifications.',
      alarms: [],
      totalCandidatesBeforeCap: 0,
      droppedByCapCount: 0,
      dedupedCount: 0,
      shiftedByQuietHoursCount: 0,
    };
  }

  const windowEndUtc = nowUtc + ROLLING_WINDOW_MS;
  const activeIncidentIds = new Set(
    params.incidents.filter((i) => i.state === 'active').map((i) => i.id),
  );

  const uniqueCandidates = new Map<string, AlarmCandidate>();
  let dedupedCount = 0;
  let shiftedByQuietHoursCount = 0;

  const tryAdd = (candidate: AlarmCandidate, bypassQuiet: boolean) => {
    const adjusted = applyQuietHours(
      candidate.fireAtUtc,
      prefs.quietHoursStart,
      prefs.quietHoursEnd,
      bypassQuiet,
    );
    if (adjusted.fireAtUtc < nowUtc + 1_000) return;

    const key = `${candidate.targetType}:${candidate.targetId}`;
    if (uniqueCandidates.has(key)) {
      dedupedCount += 1;
      return;
    }
    if (adjusted.shifted) shiftedByQuietHoursCount += 1;
    uniqueCandidates.set(key, { ...candidate, fireAtUtc: adjusted.fireAtUtc });
  };

  // 1. Calendar events & drills / preparation reminders
  for (const event of params.events) {
    if (event.deletedAtUtc !== null || event.status !== 'pending') continue;
    const isPrepOrDrill = event.category === 'drills' || event.phase === 'prepare';
    if (isPrepOrDrill && !prefs.preparationEnabled) continue;
    if (!isPrepOrDrill && !prefs.calendarEnabled) continue;

    const rawOffsets =
      event.reminderOffsetsMin.length > 0
        ? event.reminderOffsetsMin
        : [prefs.defaultReminderMin];
    const uniqueOffsets = [...new Set(rawOffsets)];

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

    for (const occ of occurrences) {
      for (const offsetMin of uniqueOffsets) {
        tryAdd(
          {
            targetType: 'event',
            targetId: `${occ.occurrenceKey}:${offsetMin}`,
            fireAtUtc: occ.startAtUtc - offsetMin * 60_000,
            phase: event.phase,
            priority: event.priority,
            isActiveIncident: false,
            title: event.title,
            body: event.notes ?? 'Upcoming Safecal preparedness event',
            deepLinkUri: `safecal://event/${event.id}`,
          },
          event.priority === 'critical' || event.phase === 'respond',
        );
      }
    }
  }

  // 2. Incomplete checklist deadline reminders
  if (prefs.checklistEnabled && params.checklistTasks) {
    for (const task of params.checklistTasks) {
      if (task.isCompleted || !task.dueOn) continue;
      const match = task.dueOn.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) continue;
      const dueLocal = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        9,
        0,
        0,
        0,
      ).getTime();

      tryAdd(
        {
          targetType: 'event',
          targetId: `cltask:${task.id}:${task.dueOn}`,
          fireAtUtc: dueLocal - prefs.defaultReminderMin * 60_000,
          phase: task.phase,
          priority: task.priority,
          isActiveIncident: false,
          title: `Checklist Due: ${task.title}`,
          body: task.notes ?? 'Incomplete emergency checklist task',
          deepLinkUri: `safecal://checklist/${task.checklistId}`,
        },
        task.priority === 'critical',
      );
    }
  }

  // 3. Supply expiration / inspection reminders
  if (prefs.preparationEnabled && params.supplies) {
    for (const supply of params.supplies) {
      const match = supply.expiresOn.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) continue;
      const expiryLocal = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        10,
        0,
        0,
        0,
      ).getTime();
      const leadMs = Math.max(0, supply.leadTimeDays) * 86_400_000;
      tryAdd(
        {
          targetType: 'supply',
          targetId: `${supply.id}:${supply.expiresOn}:${supply.leadTimeDays}`,
          fireAtUtc: expiryLocal - leadMs,
          phase: 'expire',
          priority: 'high',
          isActiveIncident: false,
          title: `Inspect Supply: ${supply.name}`,
          body: `Expires ${supply.expiresOn} · ${supply.locationNote}`,
          deepLinkUri: 'safecal://vault',
        },
        false,
      );
    }
  }

  // 4. Active / scheduled incident actions & recovery reminders
  if (prefs.incidentEnabled) {
    for (const action of params.incidentActions) {
      if (action.state !== 'pending' && action.state !== 'deferred') continue;
      const fireAtUtc = action.deferredUntilUtc ?? action.dueAtUtc;
      tryAdd(
        {
          targetType: 'incident_action',
          targetId: action.id,
          fireAtUtc,
          phase: action.phase,
          priority: action.priority,
          isActiveIncident: activeIncidentIds.has(action.incidentId),
          title: action.title,
          body: action.bullets[0] ?? 'Open Incident Mode',
          deepLinkUri: `safecal://incident/${action.incidentId}`,
        },
        action.priority === 'critical' || activeIncidentIds.has(action.incidentId),
      );
    }
  }

  const allCandidates = [...uniqueCandidates.values()];
  const alarms = selectAlarmsWithinCap(allCandidates, nowUtc, maxSlots);
  const droppedByCapCount = Math.max(0, allCandidates.length - alarms.length);

  if (params.permissionStatus === 'denied') {
    return {
      status: 'permission_denied',
      explanation:
        `Notifications permission is denied on this device. ${alarms.length} reminder(s) are prepared locally but cannot alert you until enabled in OS Settings.`,
      alarms,
      totalCandidatesBeforeCap: allCandidates.length,
      droppedByCapCount,
      dedupedCount,
      shiftedByQuietHoursCount,
    };
  }

  if (params.permissionStatus === 'unavailable') {
    return {
      status: 'native_unavailable',
      explanation:
        `${alarms.length} reminder(s) are calculated and stored locally. Native OS delivery requires an iOS/Android Expo Development Build.`,
      alarms,
      totalCandidatesBeforeCap: allCandidates.length,
      droppedByCapCount,
      dedupedCount,
      shiftedByQuietHoursCount,
    };
  }

  if (allCandidates.length === 0) {
    return {
      status: 'no_upcoming_reminders',
      explanation: 'No future reminders are currently queued.',
      alarms: [],
      totalCandidatesBeforeCap: 0,
      droppedByCapCount: 0,
      dedupedCount,
      shiftedByQuietHoursCount,
    };
  }

  const capNote =
    droppedByCapCount > 0
      ? ` ${droppedByCapCount} lower-priority reminder(s) deferred to stay within the ${maxSlots}-slot iOS cap.`
      : '';
  const quietNote =
    shiftedByQuietHoursCount > 0
      ? ` ${shiftedByQuietHoursCount} routine reminder(s) shifted outside quiet hours.`
      : '';

  return {
    status: 'ready',
    explanation: `${alarms.length} local reminder(s) synced and deduplicated.${capNote}${quietNote}`,
    alarms,
    totalCandidatesBeforeCap: allCandidates.length,
    droppedByCapCount,
    dedupedCount,
    shiftedByQuietHoursCount,
  };
}

/**
 * Pure diff helper comparing currently scheduled OS alarm IDs against the
 * newly computed desired plan so updates cancel stale alarms and never duplicate.
 */
export function diffScheduledAlarms(
  currentKeys: readonly string[],
  desiredAlarms: readonly RankedAlarm[],
): {
  toCancel: string[];
  toSchedule: RankedAlarm[];
} {
  const desiredMap = new Map<string, RankedAlarm>();
  for (const a of desiredAlarms) {
    desiredMap.set(`${a.targetType}:${a.targetId}`, a);
  }
  const currentSet = new Set(currentKeys);

  const toCancel = currentKeys.filter((k) => !desiredMap.has(k));
  const toSchedule = desiredAlarms.filter(
    (a) => !currentSet.has(`${a.targetType}:${a.targetId}`),
  );

  return { toCancel, toSchedule };
}
