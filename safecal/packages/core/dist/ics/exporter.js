function pad2(n) {
    return String(n).padStart(2, '0');
}
function formatIcsUtc(utcMs) {
    const d = new Date(utcMs);
    return (`${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
        `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`);
}
function formatIcsDateOnly(utcMs) {
    const d = new Date(utcMs);
    return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
}
function escapeIcsText(input) {
    return input
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
}
/**
 * RFC 5545 §3.1 content-line folding at 75 UTF-8 octets max per line.
 */
export function foldIcsLine(line) {
    const encoder = new TextEncoder();
    if (encoder.encode(line).length <= 75) {
        return line;
    }
    const chunks = [];
    let current = '';
    let currentBytes = 0;
    let limit = 75;
    for (const char of line) {
        const charBytes = encoder.encode(char).length;
        if (currentBytes + charBytes > limit) {
            chunks.push(current);
            current = char;
            currentBytes = charBytes;
            limit = 74; // account for leading continuation space
        }
        else {
            current += char;
            currentBytes += charBytes;
        }
    }
    if (current.length > 0) {
        chunks.push(current);
    }
    return chunks.join('\r\n ');
}
function pushLine(lines, rawLine) {
    lines.push(foldIcsLine(rawLine));
}
export function exportCalendarToICS(params) {
    const lines = [];
    pushLine(lines, 'BEGIN:VCALENDAR');
    pushLine(lines, 'VERSION:2.0');
    pushLine(lines, 'PRODID:-//Safecal//Emergency Calendar//EN');
    pushLine(lines, 'CALSCALE:GREGORIAN');
    pushLine(lines, 'METHOD:PUBLISH');
    pushLine(lines, `X-WR-CALNAME:${escapeIcsText(params.calendarName)}`);
    const dtStamp = formatIcsUtc(params.generatedAtUtc);
    for (const event of params.events) {
        if (event.deletedAtUtc !== null)
            continue;
        pushLine(lines, 'BEGIN:VEVENT');
        pushLine(lines, `UID:${event.id}@safecal.app`);
        pushLine(lines, `DTSTAMP:${dtStamp}`);
        if (event.isAllDay) {
            pushLine(lines, `DTSTART;VALUE=DATE:${formatIcsDateOnly(event.startAtUtc)}`);
            const endMs = event.endAtUtc ?? event.startAtUtc + 86_400_000;
            pushLine(lines, `DTEND;VALUE=DATE:${formatIcsDateOnly(endMs)}`);
        }
        else {
            pushLine(lines, `DTSTART:${formatIcsUtc(event.startAtUtc)}`);
            const endMs = event.endAtUtc ?? event.startAtUtc + 1_800_000;
            pushLine(lines, `DTEND:${formatIcsUtc(endMs)}`);
        }
        const summary = params.redactSensitiveTitles
            ? `Safecal ${event.phase.toUpperCase()} Check`
            : event.title;
        pushLine(lines, `SUMMARY:${escapeIcsText(summary)}`);
        if (event.notes && !params.redactSensitiveTitles) {
            pushLine(lines, `DESCRIPTION:${escapeIcsText(event.notes)}`);
        }
        pushLine(lines, `CATEGORIES:${event.phase.toUpperCase()}`);
        if (event.priority === 'critical') {
            pushLine(lines, 'PRIORITY:1');
        }
        else if (event.priority === 'high') {
            pushLine(lines, 'PRIORITY:3');
        }
        else {
            pushLine(lines, 'PRIORITY:5');
        }
        if (event.rrule) {
            const normalized = event.rrule.trim().replace(/^RRULE:/i, '');
            pushLine(lines, `RRULE:${normalized}`);
        }
        for (const offsetMin of event.reminderOffsetsMin) {
            pushLine(lines, 'BEGIN:VALARM');
            pushLine(lines, 'ACTION:DISPLAY');
            pushLine(lines, `DESCRIPTION:${escapeIcsText(summary)}`);
            pushLine(lines, `TRIGGER:-PT${offsetMin}M`);
            pushLine(lines, 'END:VALARM');
        }
        pushLine(lines, 'END:VEVENT');
    }
    pushLine(lines, 'END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
}
//# sourceMappingURL=exporter.js.map