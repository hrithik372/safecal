import type { CalendarEvent } from '../schemas/domain.js';
interface WallClock {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
}
export interface EventOccurrence {
    occurrenceKey: string;
    startAtUtc: number;
    endAtUtc: number | null;
}
export declare function utcToWallClock(utcMs: number, timeZone: string): WallClock;
export declare function wallClockToUtc(wc: WallClock, timeZone: string): number;
interface ParsedRRule {
    freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
    interval: number;
    count: number | null;
    untilUtc: number | null;
    byDay: number[] | null;
    byMonthDay: number[] | null;
}
export declare function parseRRule(rrule: string): ParsedRRule;
export declare function expandEventOccurrences(params: {
    event: CalendarEvent;
    windowStartUtc: number;
    windowEndUtc: number;
    maxOccurrences?: number;
}): EventOccurrence[];
export {};
