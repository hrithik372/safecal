/**
 * Safety-first monotonic priority for concurrent offline IncidentAction state merges.
 * A teammate's 'blocked' (need help) or 'done' signal is never silently erased by a stale 'pending'.
 */
const ACTION_STATE_RANK = {
    blocked: 60,
    done: 50,
    claimed: 40,
    skipped: 30,
    deferred: 20,
    pending: 10,
};
export function mergeIncidentActionState(local, remote, concurrentWindowMs = 5 * 60_000) {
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
export function unionActionEventLogs(localLogs, remoteLogs) {
    const byOpId = new Map();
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
export function mergeCalendarEventLWW(local, localActorId, remote, remoteActorId) {
    if (remote.updatedAtUtc > local.updatedAtUtc) {
        return remote;
    }
    if (local.updatedAtUtc > remote.updatedAtUtc) {
        return local;
    }
    return localActorId.localeCompare(remoteActorId) >= 0 ? local : remote;
}
//# sourceMappingURL=merge.js.map