const WEEKDAY_TO_JS = {
    SU: 0,
    MO: 1,
    TU: 2,
    WE: 3,
    TH: 4,
    FR: 5,
    SA: 6,
};
function getFormatter(timeZone) {
    return new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}
export function utcToWallClock(utcMs, timeZone) {
    const parts = getFormatter(timeZone).formatToParts(new Date(utcMs));
    const map = {};
    for (const part of parts) {
        if (part.type !== 'literal') {
            map[part.type] = Number.parseInt(part.value, 10);
        }
    }
    const hour = map['hour'] === 24 ? 0 : (map['hour'] ?? 0);
    return {
        year: map['year'] ?? 1970,
        month: map['month'] ?? 1,
        day: map['day'] ?? 1,
        hour,
        minute: map['minute'] ?? 0,
        second: map['second'] ?? 0,
    };
}
function getTzOffsetMs(utcMs, timeZone) {
    const wc = utcToWallClock(utcMs, timeZone);
    const asUtc = Date.UTC(wc.year, wc.month - 1, wc.day, wc.hour, wc.minute, wc.second);
    const flooredUtc = Math.floor(utcMs / 1000) * 1000;
    return asUtc - flooredUtc;
}
export function wallClockToUtc(wc, timeZone) {
    const naiveUtc = Date.UTC(wc.year, wc.month - 1, wc.day, wc.hour, wc.minute, wc.second);
    const firstOffset = getTzOffsetMs(naiveUtc, timeZone);
    const candidate = naiveUtc - firstOffset;
    const secondOffset = getTzOffsetMs(candidate, timeZone);
    if (secondOffset === firstOffset) {
        return candidate;
    }
    const refined = naiveUtc - secondOffset;
    const refinedWc = utcToWallClock(refined, timeZone);
    // If we hit a DST spring-forward gap where the wall clock does not exist,
    // advance forward cleanly to the first valid post-gap moment.
    if (refinedWc.hour !== wc.hour || refinedWc.day !== wc.day) {
        return candidate;
    }
    return refined;
}
function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
function pad2(n) {
    return String(n).padStart(2, '0');
}
function formatOccurrenceKey(eventId, wc) {
    return `${eventId}:${wc.year}-${pad2(wc.month)}-${pad2(wc.day)}T${pad2(wc.hour)}:${pad2(wc.minute)}`;
}
function parseUntilUtc(raw) {
    const match = raw.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/);
    if (!match)
        return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = match[4] ? Number(match[4]) : 23;
    const minute = match[5] ? Number(match[5]) : 59;
    const second = match[6] ? Number(match[6]) : 59;
    return Date.UTC(year, month - 1, day, hour, minute, second);
}
export function parseRRule(rrule) {
    const cleaned = rrule.trim().replace(/^RRULE:/i, '');
    const kv = new Map();
    for (const token of cleaned.split(';')) {
        const eqIdx = token.indexOf('=');
        if (eqIdx === -1)
            continue;
        kv.set(token.slice(0, eqIdx).toUpperCase(), token.slice(eqIdx + 1).toUpperCase());
    }
    const freqRaw = kv.get('FREQ');
    if (freqRaw !== 'DAILY' && freqRaw !== 'WEEKLY' && freqRaw !== 'MONTHLY' && freqRaw !== 'YEARLY') {
        throw new Error(`Unsupported RRULE FREQ: ${String(freqRaw)}`);
    }
    const intervalRaw = kv.get('INTERVAL');
    const interval = intervalRaw ? Math.max(1, Number.parseInt(intervalRaw, 10)) : 1;
    const countRaw = kv.get('COUNT');
    const count = countRaw ? Math.max(1, Number.parseInt(countRaw, 10)) : null;
    const untilRaw = kv.get('UNTIL');
    const untilUtc = untilRaw ? parseUntilUtc(untilRaw) : null;
    const byDayRaw = kv.get('BYDAY');
    const byDay = byDayRaw
        ? byDayRaw
            .split(',')
            .map((d) => WEEKDAY_TO_JS[d.slice(-2)])
            .filter((v) => v !== undefined)
        : null;
    const byMonthDayRaw = kv.get('BYMONTHDAY');
    const byMonthDay = byMonthDayRaw
        ? byMonthDayRaw
            .split(',')
            .map((d) => Number.parseInt(d, 10))
            .filter((v) => !Number.isNaN(v) && v >= 1 && v <= 31)
        : null;
    return { freq: freqRaw, interval, count, untilUtc, byDay, byMonthDay };
}
export function expandEventOccurrences(params) {
    const { event, windowStartUtc, windowEndUtc } = params;
    const maxOccurrences = params.maxOccurrences ?? 200;
    if (event.deletedAtUtc !== null || windowEndUtc < windowStartUtc) {
        return [];
    }
    const durationMs = event.endAtUtc !== null ? Math.max(0, event.endAtUtc - event.startAtUtc) : null;
    const baseWc = utcToWallClock(event.startAtUtc, event.timezoneIana);
    if (!event.rrule) {
        if (event.startAtUtc >= windowStartUtc && event.startAtUtc <= windowEndUtc) {
            return [
                {
                    occurrenceKey: formatOccurrenceKey(event.id, baseWc),
                    startAtUtc: event.startAtUtc,
                    endAtUtc: durationMs !== null ? event.startAtUtc + durationMs : null,
                },
            ];
        }
        return [];
    }
    const rule = parseRRule(event.rrule);
    const results = [];
    let emittedCount = 0;
    const pushIfValid = (wc) => {
        const startUtc = wallClockToUtc(wc, event.timezoneIana);
        if (startUtc < event.startAtUtc)
            return true;
        if (rule.untilUtc !== null && startUtc > rule.untilUtc)
            return false;
        if (rule.count !== null && emittedCount >= rule.count)
            return false;
        emittedCount += 1;
        if (startUtc >= windowStartUtc && startUtc <= windowEndUtc) {
            results.push({
                occurrenceKey: formatOccurrenceKey(event.id, wc),
                startAtUtc: startUtc,
                endAtUtc: durationMs !== null ? startUtc + durationMs : null,
            });
        }
        if (results.length >= maxOccurrences)
            return false;
        if (startUtc > windowEndUtc)
            return false;
        return true;
    };
    if (rule.freq === 'DAILY') {
        let dayOffset = 0;
        for (let guard = 0; guard < 10_000; guard += 1) {
            const d = new Date(Date.UTC(baseWc.year, baseWc.month - 1, baseWc.day + dayOffset));
            const wc = {
                year: d.getUTCFullYear(),
                month: d.getUTCMonth() + 1,
                day: d.getUTCDate(),
                hour: baseWc.hour,
                minute: baseWc.minute,
                second: baseWc.second,
            };
            if (!pushIfValid(wc))
                break;
            dayOffset += rule.interval;
        }
    }
    else if (rule.freq === 'WEEKLY') {
        const anchorDayOfWeek = new Date(Date.UTC(baseWc.year, baseWc.month - 1, baseWc.day)).getUTCDay();
        const targetDays = rule.byDay && rule.byDay.length > 0 ? [...new Set(rule.byDay)].sort((a, b) => a - b) : [anchorDayOfWeek];
        const weekStartDate = new Date(Date.UTC(baseWc.year, baseWc.month - 1, baseWc.day - anchorDayOfWeek));
        let weekIndex = 0;
        let keepGoing = true;
        for (let guard = 0; guard < 2_000 && keepGoing; guard += 1) {
            for (const dow of targetDays) {
                const d = new Date(weekStartDate.getTime() + (weekIndex * rule.interval * 7 + dow) * 86_400_000);
                const wc = {
                    year: d.getUTCFullYear(),
                    month: d.getUTCMonth() + 1,
                    day: d.getUTCDate(),
                    hour: baseWc.hour,
                    minute: baseWc.minute,
                    second: baseWc.second,
                };
                if (!pushIfValid(wc)) {
                    keepGoing = false;
                    break;
                }
            }
            weekIndex += 1;
        }
    }
    else if (rule.freq === 'MONTHLY') {
        let monthOffset = 0;
        let keepGoing = true;
        for (let guard = 0; guard < 1_200 && keepGoing; guard += 1) {
            const totalMonths = baseWc.month - 1 + monthOffset;
            const year = baseWc.year + Math.floor(totalMonths / 12);
            const month = ((totalMonths % 12) + 12) % 12 + 1;
            const maxDay = daysInMonth(year, month);
            const targetDays = rule.byMonthDay && rule.byMonthDay.length > 0 ? rule.byMonthDay : [baseWc.day];
            for (const rawDay of targetDays) {
                // Clamp 31st -> 30/28/29 cleanly for shorter months.
                const day = Math.min(rawDay, maxDay);
                const wc = {
                    year,
                    month,
                    day,
                    hour: baseWc.hour,
                    minute: baseWc.minute,
                    second: baseWc.second,
                };
                if (!pushIfValid(wc)) {
                    keepGoing = false;
                    break;
                }
            }
            monthOffset += rule.interval;
        }
    }
    else if (rule.freq === 'YEARLY') {
        let yearOffset = 0;
        for (let guard = 0; guard < 200; guard += 1) {
            const year = baseWc.year + yearOffset;
            const maxDay = daysInMonth(year, baseWc.month);
            // Leap-day Feb 29 clamps cleanly to Feb 28 in non-leap years.
            const wc = {
                year,
                month: baseWc.month,
                day: Math.min(baseWc.day, maxDay),
                hour: baseWc.hour,
                minute: baseWc.minute,
                second: baseWc.second,
            };
            if (!pushIfValid(wc))
                break;
            yearOffset += rule.interval;
        }
    }
    return results;
}
//# sourceMappingURL=rrule.js.map