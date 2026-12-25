import type { ActionEventLog, ActionState, CalendarEvent } from '../schemas/domain.js';
export declare function mergeIncidentActionState(local: {
    state: ActionState;
    updatedAtUtc: number;
    actorId: string;
}, remote: {
    state: ActionState;
    updatedAtUtc: number;
    actorId: string;
}, concurrentWindowMs?: number): ActionState;
/**
 * Append-only union deduplicated by opId, ordered chronologically.
 */
export declare function unionActionEventLogs(localLogs: readonly ActionEventLog[], remoteLogs: readonly ActionEventLog[]): ActionEventLog[];
/**
 * Field-level Last-Write-Wins merge for CalendarEvent metadata.
 */
export declare function mergeCalendarEventLWW(local: CalendarEvent, localActorId: string, remote: CalendarEvent, remoteActorId: string): CalendarEvent;
