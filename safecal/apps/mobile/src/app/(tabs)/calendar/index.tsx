import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import type { EventCategory } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  EmptyState,
  FilterChips,
  IconButton,
  LoadingIndicator,
  ScreenContainer,
  SegmentedControl,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import {
  MAX_FONT_SCALE,
  RADIUS,
  SPACE,
  TABULAR_NUMS,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import {
  WEEKDAY_LABELS,
  buildMonthGrid,
  buildWeekStrip,
  dateKeyToLocalDate,
  formatFullDateLabel,
  formatMonthTitle,
  groupOccurrencesByDate,
  projectEventsForWindow,
  shiftDateKey,
  shiftMonth,
  toDateKey,
} from '@/features/calendar/calendarUtils';
import { EVENT_CATEGORIES } from '@/features/calendar/categories';
import { EmergencyEventRow } from '@/features/calendar/EventRow';

type CalendarViewMode = 'month' | 'week' | 'day';

const CATEGORY_FILTERS: ReadonlyArray<{ id: 'all' | EventCategory; label: string }> = [
  { id: 'all', label: 'All' },
  ...EVENT_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel })),
];

export default function EmergencyCalendarScreen() {
  const { palette } = useTheme();
  const { events, dbStatus, toggleEventDone } = useSafecal();

  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [cursorMonth, setCursorMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [categoryFilter, setCategoryFilter] = useState<'all' | EventCategory>('all');

  const monthCells = useMemo(
    () => buildMonthGrid(cursorMonth.year, cursorMonth.month, todayKey),
    [cursorMonth.year, cursorMonth.month, todayKey],
  );
  const weekCells = useMemo(
    () => buildWeekStrip(selectedDateKey, todayKey),
    [selectedDateKey, todayKey],
  );

  // Compute projection window covering visible month grid & week strip cleanly.
  const { windowStartUtc, windowEndUtc } = useMemo(() => {
    if (viewMode === 'month') {
      const first = dateKeyToLocalDate(monthCells[0]!.dateKey);
      const last = dateKeyToLocalDate(monthCells[monthCells.length - 1]!.dateKey);
      last.setHours(23, 59, 59, 999);
      return { windowStartUtc: first.getTime(), windowEndUtc: last.getTime() };
    }
    if (viewMode === 'week') {
      const first = dateKeyToLocalDate(weekCells[0]!.dateKey);
      const last = dateKeyToLocalDate(weekCells[6]!.dateKey);
      last.setHours(23, 59, 59, 999);
      return { windowStartUtc: first.getTime(), windowEndUtc: last.getTime() };
    }
    const dayStart = dateKeyToLocalDate(selectedDateKey);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);
    return { windowStartUtc: dayStart.getTime(), windowEndUtc: dayEnd.getTime() };
  }, [viewMode, monthCells, weekCells, selectedDateKey]);

  const filteredEvents = useMemo(
    () =>
      events
        .filter((e) => e.deletedAtUtc === null)
        .filter((e) => (categoryFilter === 'all' ? true : e.category === categoryFilter)),
    [events, categoryFilter],
  );

  const occurrencesByDate = useMemo(() => {
    const projected = projectEventsForWindow(filteredEvents, windowStartUtc, windowEndUtc);
    return groupOccurrencesByDate(projected);
  }, [filteredEvents, windowStartUtc, windowEndUtc]);

  const selectedDayEvents = occurrencesByDate.get(selectedDateKey) ?? [];

  const goToday = () => {
    const now = new Date();
    setSelectedDateKey(toDateKey(now));
    setCursorMonth({ year: now.getFullYear(), month: now.getMonth() });
  };

  const navigatePeriod = (delta: -1 | 1) => {
    if (viewMode === 'month') {
      setCursorMonth((prev) => shiftMonth(prev.year, prev.month, delta));
    } else if (viewMode === 'week') {
      const next = shiftDateKey(selectedDateKey, delta * 7);
      setSelectedDateKey(next);
      const d = dateKeyToLocalDate(next);
      setCursorMonth({ year: d.getFullYear(), month: d.getMonth() });
    } else {
      const next = shiftDateKey(selectedDateKey, delta);
      setSelectedDateKey(next);
      const d = dateKeyToLocalDate(next);
      setCursorMonth({ year: d.getFullYear(), month: d.getMonth() });
    }
  };

  const periodTitle =
    viewMode === 'month'
      ? formatMonthTitle(cursorMonth.year, cursorMonth.month)
      : viewMode === 'week'
        ? `${dateKeyToLocalDate(weekCells[0]!.dateKey).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${dateKeyToLocalDate(weekCells[6]!.dateKey).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
        : formatFullDateLabel(selectedDateKey);

  const dotColorForPriority = (priority: string) =>
    priority === 'critical'
      ? palette.emergency
      : priority === 'high'
        ? palette.warning
        : palette.primary;

  const openEditorForSelectedDate = () =>
    router.push({ pathname: '/modals/event-editor', params: { date: selectedDateKey } });

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Emergency Calendar',
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconButton
                icon="download"
                accessibilityLabel="Export calendar as .ics"
                size={20}
                onPress={() => router.push('/settings/data')}
              />
              <IconButton
                icon="plus"
                accessibilityLabel="Create emergency event"
                color={palette.primary}
                onPress={openEditorForSelectedDate}
              />
            </View>
          ),
        }}
      />

      <ScreenContainer bottomPadding={156}>
        {dbStatus === 'initializing' ? (
          <LoadingIndicator label="Loading encrypted calendar..." />
        ) : (
          <>
            <SegmentedControl<CalendarViewMode>
              options={[
                { id: 'month', label: 'Month' },
                { id: 'week', label: 'Week' },
                { id: 'day', label: 'Day' },
              ]}
              value={viewMode}
              onChange={setViewMode}
            />

            {/* Date / Period Navigation Bar */}
            <View style={styles.periodBar}>
              <IconButton
                icon="chevronLeft"
                accessibilityLabel={`Previous ${viewMode}`}
                onPress={() => navigatePeriod(-1)}
              />
              <Pressable
                onPress={goToday}
                accessibilityRole="button"
                accessibilityLabel={`${periodTitle}. Tap to jump to today.`}
                style={styles.periodTitleWrap}
              >
                <Text
                  maxFontSizeMultiplier={1.4}
                  numberOfLines={1}
                  style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}
                >
                  {periodTitle}
                </Text>
              </Pressable>
              <Button
                label="Today"
                variant="outline"
                size="sm"
                fullWidth={false}
                onPress={goToday}
              />
              <IconButton
                icon="chevronRight"
                accessibilityLabel={`Next ${viewMode}`}
                onPress={() => navigatePeriod(1)}
              />
            </View>

            {/* Month Grid View */}
            {viewMode === 'month' && (
              <Card style={{ gap: SPACE[2], padding: SPACE[3] }}>
                <View style={styles.weekHeader}>
                  {WEEKDAY_LABELS.map((day) => (
                    <Text
                      key={day}
                      maxFontSizeMultiplier={1.3}
                      style={[styles.weekHeaderCell, TYPOGRAPHY.badge, { color: palette.textMuted }]}
                    >
                      {day}
                    </Text>
                  ))}
                </View>

                <View style={styles.monthGrid}>
                  {monthCells.map((cell) => {
                    const dayOccs = occurrencesByDate.get(cell.dateKey) ?? [];
                    const selected = cell.dateKey === selectedDateKey;
                    const dots = dayOccs.slice(0, 3);

                    return (
                      <Pressable
                        key={cell.dateKey}
                        onPress={() => setSelectedDateKey(cell.dateKey)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${cell.dateKey}, ${dayOccs.length} scheduled ${dayOccs.length === 1 ? 'event' : 'events'}${cell.isToday ? ', today' : ''}`}
                        style={[
                          styles.dayCell,
                          {
                            backgroundColor: selected
                              ? palette.primary
                              : cell.isToday
                                ? palette.primarySoft
                                : 'transparent',
                            borderColor: cell.isToday && !selected ? palette.primary : 'transparent',
                            borderWidth: cell.isToday && !selected ? 1.5 : 0,
                          },
                        ]}
                      >
                        <Text
                          maxFontSizeMultiplier={1.3}
                          style={[
                            TYPOGRAPHY.caption,
                            TABULAR_NUMS,
                            {
                              color: selected
                                ? palette.onPrimary
                                : cell.isCurrentMonth
                                  ? palette.textPrimary
                                  : palette.textMuted,
                              fontWeight: selected || cell.isToday ? '700' : '500',
                              opacity: cell.isCurrentMonth || selected ? 1 : 0.5,
                            },
                          ]}
                        >
                          {cell.day}
                        </Text>
                        <View style={styles.dotRow}>
                          {dots.map((occ) => (
                            <View
                              key={occ.occurrenceKey}
                              style={[
                                styles.eventDot,
                                {
                                  backgroundColor: selected
                                    ? palette.onPrimary
                                    : occ.event.status === 'done'
                                      ? palette.success
                                      : dotColorForPriority(occ.event.priority),
                                },
                              ]}
                            />
                          ))}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>
            )}

            {/* Week Strip View */}
            {viewMode === 'week' && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.weekStrip}
              >
                {weekCells.map((cell) => {
                  const dayOccs = occurrencesByDate.get(cell.dateKey) ?? [];
                  const selected = cell.dateKey === selectedDateKey;
                  const weekdayLabel = WEEKDAY_LABELS[dateKeyToLocalDate(cell.dateKey).getDay()];
                  return (
                    <Pressable
                      key={cell.dateKey}
                      onPress={() => setSelectedDateKey(cell.dateKey)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.weekPill,
                        {
                          backgroundColor: selected
                            ? palette.primary
                            : cell.isToday
                              ? palette.primarySoft
                              : palette.card,
                          borderColor: selected || cell.isToday ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text
                        maxFontSizeMultiplier={1.2}
                        style={[
                          TYPOGRAPHY.badge,
                          { color: selected ? palette.onPrimary : palette.textMuted },
                        ]}
                      >
                        {weekdayLabel}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={1.3}
                        style={[
                          TYPOGRAPHY.sectionTitle,
                          TABULAR_NUMS,
                          { color: selected ? palette.onPrimary : palette.textPrimary },
                        ]}
                      >
                        {cell.day}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={1.1}
                        style={[
                          TYPOGRAPHY.badge,
                          {
                            color: selected
                              ? palette.onPrimary
                              : dayOccs.length > 0
                                ? palette.primary
                                : palette.textMuted,
                          },
                        ]}
                      >
                        {dayOccs.length > 0 ? `${dayOccs.length}` : '·'}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {/* Category Filter Chips */}
            <FilterChips
              options={CATEGORY_FILTERS}
              value={categoryFilter}
              onChange={setCategoryFilter}
            />

            {/* Selected Day Agenda */}
            <View style={styles.agendaHeader}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary, flex: 1 }]}
              >
                {selectedDateKey === todayKey
                  ? 'Today'
                  : formatFullDateLabel(selectedDateKey)}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}
              >
                {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
              </Text>
            </View>

            {selectedDayEvents.length === 0 ? (
              <EmptyState
                icon="calendar"
                title={
                  categoryFilter === 'all'
                    ? 'Nothing scheduled for this day'
                    : 'No events in this category'
                }
                message={
                  categoryFilter === 'all'
                    ? 'Schedule preparedness checks, drills, or renewal reminders for this date.'
                    : 'Switch category filters or add a new event.'
                }
                actionLabel="Schedule Event"
                onAction={openEditorForSelectedDate}
                secondaryLabel={categoryFilter !== 'all' ? 'Show All Categories' : undefined}
                onSecondaryAction={
                  categoryFilter !== 'all' ? () => setCategoryFilter('all') : undefined
                }
              />
            ) : (
              <View style={styles.list}>
                {selectedDayEvents.map((occ) => (
                  <EmergencyEventRow
                    key={occ.occurrenceKey}
                    event={occ.event}
                    startAtUtc={occ.startAtUtc}
                    endAtUtc={occ.endAtUtc}
                    onPress={() => router.push(`/event/${occ.event.id}`)}
                    onToggleDone={() => toggleEventDone(occ.event.id)}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  periodBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[1],
  },
  periodTitleWrap: {
    flex: 1,
    paddingHorizontal: SPACE[1],
    minHeight: TOUCH_TARGET.min,
    justifyContent: 'center',
  },
  weekHeader: {
    flexDirection: 'row',
  },
  weekHeaderCell: {
    flex: 1,
    textAlign: 'center',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    minHeight: 46,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 3,
    minHeight: 6,
  },
  eventDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  weekStrip: {
    gap: SPACE[2],
    paddingVertical: 2,
  },
  weekPill: {
    width: 58,
    minHeight: 74,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE[2],
    marginTop: SPACE[1],
  },
  list: {
    gap: SPACE[2],
  },
});
