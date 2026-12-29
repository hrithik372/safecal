import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CalendarEvent } from '@safecal/core';
import { AppIcon, PriorityBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, OPACITY, RADIUS, SPACE, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import { formatEventTimeRange } from './calendarUtils';
import { getCategoryMeta } from './categories';

export const EmergencyEventRow = React.memo(function EmergencyEventRow({
  event,
  startAtUtc = event.startAtUtc,
  endAtUtc = event.endAtUtc,
  showDate = false,
  onPress,
  onToggleDone,
}: {
  event: CalendarEvent;
  startAtUtc?: number;
  endAtUtc?: number | null;
  showDate?: boolean;
  onPress: () => void;
  onToggleDone: () => void;
}) {
  const { palette, shadows } = useTheme();
  const cat = getCategoryMeta(event.category);
  const catAccent = cat.getAccent(palette);
  const done = event.status === 'done';

  const priorityBarColor =
    event.priority === 'critical'
      ? palette.emergency
      : event.priority === 'high'
        ? palette.warning
        : catAccent.color;

  const doneChecklist = event.checklist.filter((c) => c.done).length;
  const timeText = formatEventTimeRange(event, startAtUtc, endAtUtc);
  const datePrefix = showDate
    ? `${new Date(startAtUtc).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · `
    : '';

  return (
    <View
      style={[
        styles.row,
        shadows.card,
        {
          backgroundColor: palette.card,
          borderColor:
            event.priority === 'critical' && !done ? palette.emergency : palette.border,
          borderLeftColor: done ? palette.success : priorityBarColor,
        },
      ]}
    >
      <Pressable
        onPress={onToggleDone}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={done ? `Mark ${event.title} pending` : `Mark ${event.title} complete`}
        style={styles.checkHit}
      >
        <View
          style={[
            styles.checkCircle,
            {
              borderColor: done ? palette.success : priorityBarColor,
              backgroundColor: done ? palette.success : 'transparent',
            },
          ]}
        >
          {done && <AppIcon name="check" color="#FFFFFF" size={14} strokeWidth={3} />}
        </View>
      </Pressable>

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${event.title}, ${cat.label}, ${event.priority} priority`}
        style={({ pressed }) => [styles.main, pressed ? { opacity: OPACITY.pressed } : undefined]}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={2}
          style={[
            TYPOGRAPHY.bodyStrong,
            {
              color: done ? palette.textMuted : palette.textPrimary,
              textDecorationLine: done ? 'line-through' : 'none',
            },
          ]}
        >
          {event.title}
        </Text>

        <View style={styles.metaRow}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
          >
            {datePrefix}
            {timeText}
          </Text>

          {event.rrule && (
            <View style={styles.inlineMeta}>
              <AppIcon name="repeat" color={palette.textMuted} size={12} />
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Repeats</Text>
            </View>
          )}

          {event.reminderOffsetsMin.length > 0 && (
            <View style={styles.inlineMeta}>
              <AppIcon name="bell" color={palette.textMuted} size={12} />
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                {event.reminderOffsetsMin.length}
              </Text>
            </View>
          )}

          {event.checklist.length > 0 && (
            <View style={styles.inlineMeta}>
              <AppIcon name="listChecks" color={palette.textMuted} size={12} />
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                {doneChecklist}/{event.checklist.length}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.badgeRow}>
          <View style={[styles.catBadge, { backgroundColor: catAccent.bg }]}>
            <AppIcon name={cat.icon} color={catAccent.color} size={12} strokeWidth={2.2} />
            <Text style={[TYPOGRAPHY.badge, { color: catAccent.color }]}>{cat.shortLabel}</Text>
          </View>
          {event.priority !== 'normal' && <PriorityBadge priority={event.priority} />}
        </View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingRight: SPACE[3],
  },
  checkHit: {
    width: TOUCH_TARGET.min,
    height: TOUCH_TARGET.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: {
    flex: 1,
    paddingVertical: SPACE[3],
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  inlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
});
