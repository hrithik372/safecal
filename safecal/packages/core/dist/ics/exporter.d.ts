import type { CalendarEvent } from '../schemas/domain.js';
/**
 * RFC 5545 §3.1 content-line folding at 75 UTF-8 octets max per line.
 */
export declare function foldIcsLine(line: string): string;
export declare function exportCalendarToICS(params: {
    calendarName: string;
    events: readonly CalendarEvent[];
    generatedAtUtc: number;
    redactSensitiveTitles?: boolean;
}): string;
