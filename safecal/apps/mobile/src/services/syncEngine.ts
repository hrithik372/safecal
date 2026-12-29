import {
  mergeCalendarEventLWW,
  mergeIncidentActionState,
  unionActionEventLogs,
  type ActionEventLog,
  type ActionState,
  type CalendarEvent,
} from '@safecal/core';
import type { SqliteExecutor } from '@/db/adapter';

/**
 * Clean synchronization-readiness architecture for Phase 2.
 *
 * Strictly offline-only in this release:
 * - Zero network requests.
 * - Zero fake cloud endpoints.
 * - Local outbox mutations remain persisted & compactable inside SQLite.
 */

export type SyncStatus = 'offline_only' | 'idle' | 'blocked_error';

export interface OutboxMutationRecord {
  opId: string;
  entityType: string;
  entityId: string;
  operation: 'upsert' | 'delete' | 'append_log';
  payloadJson: string;
  createdAtUtc: number;
  retryCount: number;
  lastError: string | null;
}

export interface SyncTransportAdapter {
  readonly kind: 'offline_only' | 'remote';
  pushMutations(mutations: readonly OutboxMutationRecord[]): Promise<{
    acceptedOpIds: string[];
    rejected: Array<{ opId: string; reason: string }>;
  }>;
  pullChanges(cursor: string | null): Promise<{
    nextCursor: string | null;
    events: CalendarEvent[];
    actionLogs: ActionEventLog[];
  }>;
}

/**
 * Default adapter confirming transparently that no backend is connected.
 */
export function createOfflineOnlySyncAdapter(): SyncTransportAdapter {
  return {
    kind: 'offline_only',
    async pushMutations() {
      return { acceptedOpIds: [], rejected: [] };
    },
    async pullChanges(cursor) {
      return { nextCursor: cursor, events: [], actionLogs: [] };
    },
  };
}

export function listPendingOutboxMutations(
  db: SqliteExecutor,
  limit = 100,
): OutboxMutationRecord[] {
  return db
    .getAll<Record<string, unknown>>(
      `SELECT * FROM outbox_mutations ORDER BY created_at_utc ASC LIMIT ?`,
      [limit],
    )
    .map((row) => ({
      opId: String(row['op_id']),
      entityType: String(row['entity_type']),
      entityId: String(row['entity_id']),
      operation: String(row['operation']) as OutboxMutationRecord['operation'],
      payloadJson: String(row['payload_json']),
      createdAtUtc: Number(row['created_at_utc']),
      retryCount: Number(row['retry_count'] ?? 0),
      lastError: row['last_error'] == null ? null : String(row['last_error']),
    }));
}

/**
 * Compacts superseded `upsert` mutations in the outbox for identical
 * `(entity_type, entity_id)` pairs while strictly preserving ALL `append_log`
 * and `delete` operations so audit history and tombstones are never lost.
 */
export function compactOutboxMutations(db: SqliteExecutor): {
  removedCount: number;
  remainingCount: number;
} {
  return db.transaction(() => {
    const upserts = db.getAll<{
      op_id: string;
      entity_type: string;
      entity_id: string;
      created_at_utc: number;
    }>(
      `SELECT op_id, entity_type, entity_id, created_at_utc
       FROM outbox_mutations
       WHERE operation = 'upsert'
       ORDER BY created_at_utc DESC, op_id DESC`,
    );

    const keptKeys = new Set<string>();
    const obsoleteOpIds: string[] = [];

    for (const row of upserts) {
      const key = `${row.entity_type}:${row.entity_id}`;
      if (keptKeys.has(key)) {
        obsoleteOpIds.push(row.op_id);
      } else {
        keptKeys.add(key);
      }
    }

    for (const opId of obsoleteOpIds) {
      db.run(`DELETE FROM outbox_mutations WHERE op_id = ?`, [opId]);
    }

    const rem = db.getFirst<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM outbox_mutations`);
    return {
      removedCount: obsoleteOpIds.length,
      remainingCount: Number(rem?.cnt ?? 0),
    };
  });
}

/**
 * Deterministic conflict resolution contract reusing `@safecal/core`'s
 * safety-first merge primitives.
 */
export const syncMergeResolvers = {
  resolveActionState(
    local: { state: ActionState; updatedAtUtc: number; actorId: string },
    remote: { state: ActionState; updatedAtUtc: number; actorId: string },
  ): ActionState {
    return mergeIncidentActionState(local, remote);
  },
  resolveActionLogs(
    localLogs: readonly ActionEventLog[],
    remoteLogs: readonly ActionEventLog[],
  ): ActionEventLog[] {
    return unionActionEventLogs(localLogs, remoteLogs);
  },
  resolveCalendarEvent(
    local: CalendarEvent,
    localActorId: string,
    remote: CalendarEvent,
    remoteActorId: string,
  ): CalendarEvent {
    return mergeCalendarEventLWW(local, localActorId, remote, remoteActorId);
  },
};
