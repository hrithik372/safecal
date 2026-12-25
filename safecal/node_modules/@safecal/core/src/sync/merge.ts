import type { ActionEventLog, ActionState, CalendarEvent } from '../schemas/domain.js';

/**
 * Safety-first monotonic priority for concurrent offline IncidentAction state merges.
 * A teammate's 'blocked' (need help) or 'done' signal is never silently erased by a stale 'pending'.
 */
const ACTION_STATE_RANK: Readonly<Record<ActionState, number>> = {
  blocked: 60,
  done: 50,
  claimed: 40,
  skipped: 30,
  deferred: 20,
  pending: 10,
};

export function mergeIncidentActionState(
  local: { state: ActionState; updatedAtUtc: number; actorId: string },
  remote: { state: ActionState; updatedAtUtc: number; actorId: string },
  concurrentWindowMs: number = 5 * 60_000,
): ActionState {
  const delta = Math.abs(local.updatedAtUtc - remote.updatedAtUtc);
  if (delta <= concurrentWindowMs) {
    return ACTION_STATE_RANK[local.state] >= ACTION_STATE_RANK[remote.state]
      ? local.state
      : remote.state;
  }
  if (local.updatedAtUtc > remote.updatedAtUtc) {
    return local.state;
  }
  if (remote.updatedAtUtc > local.updatedAtUtc) {
    return remote.state;
  }
  return ACTION_STATE_RANK[local.state] >= ACTION_STATE_RANK[remote.state]
    ? local.state
    : remote.state;
}

/**
 * Append-only union deduplicated by opId, ordered chronologically.
 */
export function unionActionEventLogs(
  localLogs: readonly ActionEventLog[],
  remoteLogs: readonly ActionEventLog[],
): ActionEventLog[] {
  const byOpId = new Map<string, ActionEventLog>();
  for (const entry of localLogs) {
    byOpId.set(entry.opId, entry);
  }
  for (const entry of remoteLogs) {
    if (!byOpId.has(entry.opId)) {
      byOpId.set(entry.opId, entry);
    }
  }
  return [...byOpId.values()].sort((a, b) => {
    if (a.occurredAtUtc !== b.occurredAtUtc) {
      return a.occurredAtUtc - b.occurredAtUtc;
    }
    return a.opId.localeCompare(b.opId);
  });
}

/**
 * Field-level Last-Write-Wins merge for CalendarEvent metadata.
 */
export function mergeCalendarEventLWW(
  local: CalendarEvent,
  localActorId: string,
  remote: CalendarEvent,
  remoteActorId: string,
): CalendarEvent {
  if (remote.updatedAtUtc > local.updatedAtUtc) {
    return remote;
  }
  if (local.updatedAtUtc > remote.updatedAtUtc) {
    return local;
  }
  return localActorId.localeCompare(remoteActorId) >= 0 ? local : remote;
}
