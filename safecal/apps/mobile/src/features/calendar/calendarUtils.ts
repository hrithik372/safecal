import { expandEventOccurrences, type CalendarEvent } from '@safecal/core';

export interface CalendarDayCell {
  dateKey: string; // YYYY-MM-DD (local device calendar)
  year: number;
  month: number; // 0..11
  day: number; // 1..31
  isCurrentMonth: boolean;
  isToday: boolean;
}

export interface ProjectedEventOccurrence {
  occurrenceKey: string;
  event: CalendarEvent;
  startAtUtc: number;
  endAtUtc: number | null;
  dateKey: string; // local YYYY-MM-DD
  isRecurringInstance: boolean;
}

export interface RecurrencePreset {
  id: string;
  label: string;
  rrule: string | null;
}

export const RECURRENCE_PRESETS: readonly RecurrencePreset[] = [
  { id: 'none', label: 'Does not repeat', rrule: null },
  { id: 'daily', label: 'Daily', rrule: 'FREQ=DAILY' },
  { id: 'weekly', label: 'Weekly', rrule: 'FREQ=WEEKLY' },
  { id: 'monthly', label: 'Monthly', rrule: 'FREQ=MONTHLY' },
  { id: 'semi_annual', label: 'Every 6 months', rrule: 'FREQ=MONTHLY;INTERVAL=6' },
  { id: 'yearly', label: 'Yearly', rrule: 'FREQ=YEARLY' },
] as const;

export interface ReminderOption {
  minutes: number;
  label: string;
}

export const REMINDER_OPTIONS: readonly ReminderOption[] = [
  { minutes: 0, label: 'At time of event' },
  { minutes: 15, label: '15 min before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 1440, label: '1 day before' },
  { minutes: 10080, label: '1 week before' },
] as const;

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toTimeInput(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function dateKeyToLocalDate(dateKey: string): Date {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0);
}

/**
 * Strictly validates YYYY-MM-DD (rejects invalid calendar dates like 2026-02-30).
 */
export function isValidDateInput(raw: string): boolean {
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

/**
 * Strictly validates 24-hour HH:MM input.
 */
export function isValidTimeInput(raw: string): boolean {
  const match = raw.trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

/**
 * Combines validated local YYYY-MM-DD and HH:MM strings into UTC epoch ms.
 */
export function parseLocalDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  isAllDay: boolean,
): number | null {
  if (!isValidDateInput(dateStr)) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  if (y === undefined || m === undefined || d === undefined) return null;

  if (isAllDay) {
    return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  }
  if (!isValidTimeInput(timeStr)) return null;
  const [h, min] = timeStr.trim().split(':').map(Number);
  if (h === undefined || min === undefined) return null;
  return new Date(y, m - 1, d, h, min, 0, 0).getTime();
}

export function validateEventSchedule(params: {
  title: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  isAllDay: boolean;
}): {
  ok: true;
  startAtUtc: number;
  endAtUtc: number;
} | {
  ok: false;
  field: 'title' | 'start' | 'end';
  message: string;
} {
  if (!params.title.trim()) {
    return {
      ok: false,
      field: 'title',
      message: 'Enter a short title for this emergency event.',
    };
  }
  const startAtUtc = parseLocalDateTimeToUtc(
    params.startDate,
    params.startTime,
    params.isAllDay,
  );
  if (startAtUtc === null) {
    return {
      ok: false,
      field: 'start',
      message: params.isAllDay
        ? 'Enter a valid start date (YYYY-MM-DD).'
        : 'Enter a valid start date (YYYY-MM-DD) and time (HH:MM).',
    };
  }

  let endAtUtc = parseLocalDateTimeToUtc(
    params.endDate,
    params.endTime,
    params.isAllDay,
  );
  if (endAtUtc === null) {
    return {
      ok: false,
      field: 'end',
      message: params.isAllDay
        ? 'Enter a valid end date (YYYY-MM-DD).'
        : 'Enter a valid end date (YYYY-MM-DD) and time (HH:MM).',
    };
  }

  if (params.isAllDay) {
    // Store exclusive end-of-day boundary so multi-day all-day events span cleanly.
    const endDateObj = dateKeyToLocalDate(params.endDate);
    endAtUtc = new Date(
      endDateObj.getFullYear(),
      endDateObj.getMonth(),
      endDateObj.getDate(),
      23,
      59,
      59,
      0,
    ).getTime();
  }

  if (endAtUtc < startAtUtc) {
    return {
      ok: false,
      field: 'end',
      message: 'End date and time must be on or after the start.',
    };
  }

  return { ok: true, startAtUtc, endAtUtc };
}

export function buildMonthGrid(
  year: number,
  month: number,
  todayKey: string = toDateKey(new Date()),
): CalendarDayCell[] {
  const firstDayOfMonth = new Date(year, month, 1);
  const startOffset = firstDayOfMonth.getDay(); // 0=Sun
  const gridStart = new Date(year, month, 1 - startOffset);

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const key = toDateKey(d);
    cells.push({
      dateKey: key,
      year: d.getFullYear(),
      month: d.getMonth(),
      day: d.getDate(),
      isCurrentMonth: d.getMonth() === month && d.getFullYear() === year,
      isToday: key === todayKey,
    });
  }
  return cells;
}

export function buildWeekStrip(
  anchorDateKey: string,
  todayKey: string = toDateKey(new Date()),
): CalendarDayCell[] {
  const anchor = dateKeyToLocalDate(anchorDateKey);
  const sunday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - anchor.getDay());
  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i);
    const key = toDateKey(d);
    cells.push({
      dateKey: key,
      year: d.getFullYear(),
      month: d.getMonth(),
      day: d.getDate(),
      isCurrentMonth: d.getMonth() === anchor.getMonth(),
      isToday: key === todayKey,
    });
  }
  return cells;
}

export function shiftDateKey(dateKey: string, daysDelta: number): string {
  const d = dateKeyToLocalDate(dateKey);
  d.setDate(d.getDate() + daysDelta);
  return toDateKey(d);
}

export function shiftMonth(year: number, month: number, monthsDelta: number): { year: number; month: number } {
  const d = new Date(year, month + monthsDelta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function formatMonthTitle(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function formatFullDateLabel(dateKey: string): string {
  return dateKeyToLocalDate(dateKey).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatEventTimeRange(event: CalendarEvent, startAtUtc = event.startAtUtc, endAtUtc = event.endAtUtc): string {
  if (event.isAllDay) return 'All day';
  const startStr = new Date(startAtUtc).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (endAtUtc === null || endAtUtc === startAtUtc) return startStr;
  const endStr = new Date(endAtUtc).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${startStr} – ${endStr}`;
}

export function formatRecurrenceLabel(rrule: string | null): string {
  if (!rrule) return 'One-time';
  const normalized = rrule.trim().replace(/^RRULE:/i, '').toUpperCase();
  const match = RECURRENCE_PRESETS.find((p) => p.rrule === normalized);
  if (match) return match.label;
  return `Repeats (${normalized})`;
}

export function formatReminderLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'At event start';
  if (offsetMinutes < 60) return `${offsetMinutes}m before`;
  if (offsetMinutes % 10080 === 0) {
    const weeks = offsetMinutes / 10080;
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} before`;
  }
  if (offsetMinutes % 1440 === 0) {
    const days = offsetMinutes / 1440;
    return `${days} ${days === 1 ? 'day' : 'days'} before`;
  }
  if (offsetMinutes % 60 === 0) {
    const hours = offsetMinutes / 60;
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} before`;
  }
  return `${offsetMinutes}m before`;
}

/**
 * Projects active events (expanding recurring RRULEs via @safecal/core) into
 * local calendar occurrences within [windowStartUtc, windowEndUtc].
 */
export function projectEventsForWindow(
  events: readonly CalendarEvent[],
  windowStartUtc: number,
  windowEndUtc: number,
): ProjectedEventOccurrence[] {
  const projected: ProjectedEventOccurrence[] = [];

  for (const event of events) {
    if (event.deletedAtUtc !== null) continue;
    let occurrences;
    try {
      occurrences = expandEventOccurrences({
        event,
        windowStartUtc,
        windowEndUtc,
        maxOccurrences: 120,
      });
    } catch {
      // Malformed custom RRULE never crashes the calendar — fall back to base start date.
      occurrences =
        event.startAtUtc >= windowStartUtc && event.startAtUtc <= windowEndUtc
          ? [
              {
                occurrenceKey: `${event.id}:base`,
                startAtUtc: event.startAtUtc,
                endAtUtc: event.endAtUtc,
              },
            ]
          : [];
    }

    for (const occ of occurrences) {
      const dateKey = toDateKey(new Date(occ.startAtUtc));
      projected.push({
        occurrenceKey: occ.occurrenceKey,
        event,
        startAtUtc: occ.startAtUtc,
        endAtUtc: occ.endAtUtc,
        dateKey,
        isRecurringInstance: Boolean(event.rrule),
      });
    }
  }

  projected.sort((a, b) => {
    if (a.startAtUtc !== b.startAtUtc) return a.startAtUtc - b.startAtUtc;
    return a.event.title.localeCompare(b.event.title);
  });

  return projected;
}

export function groupOccurrencesByDate(
  occurrences: readonly ProjectedEventOccurrence[],
): Map<string, ProjectedEventOccurrence[]> {
  const map = new Map<string, ProjectedEventOccurrence[]>();
  for (const occ of occurrences) {
    const existing = map.get(occ.dateKey);
    if (existing) {
      existing.push(occ);
    } else {
      map.set(occ.dateKey, [occ]);
    }
  }
  return map;
}
