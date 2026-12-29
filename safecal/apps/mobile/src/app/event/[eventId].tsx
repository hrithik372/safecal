import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  getChecklistCategoryForEventCategory,
  getGuidanceSlugForEventCategory,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  AppIcon,
  Button,
  Card,
  ErrorState,
  IconButton,
  InfoPanel,
  PhaseBadge,
  PriorityBadge,
  ProgressBar,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';
import {
  formatEventTimeRange,
  formatRecurrenceLabel,
  formatReminderLabel,
} from '@/features/calendar/calendarUtils';
import { getCategoryMeta } from '@/features/calendar/categories';

export default function EventDetailsScreen() {
  const { palette } = useTheme();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const {
    events,
    checklists,
    incidents,
    notificationsEnabled,
    reminderPlan,
    toggleEventDone,
    toggleEventChecklistItem,
    deleteEvent,
  } = useSafecal();
  const event = events.find((e) => e.id === eventId && e.deletedAtUtc === null);

  if (!event) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Event not found"
          message="This event may have been removed or is unavailable."
          retryLabel="Back to Calendar"
          onRetry={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const done = event.status === 'done';
  const cat = getCategoryMeta(event.category);
  const catAccent = cat.getAccent(palette);
  const checklistDone = event.checklist.filter((c) => c.done).length;
  const linkedIncidents = incidents.filter(
    (inc) => inc.deletedAtUtc === null && inc.sourceCalendarEventId === event.id,
  );

  const confirmDelete = () => {
    Alert.alert(
      'Delete Emergency Event?',
      `Remove "${event.title}" from your calendar? Any associated reminders will be cleared from the local schedule.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Event',
          style: 'destructive',
          onPress: () => {
            deleteEvent(event.id);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Event Details',
          headerRight: () => (
            <IconButton
              icon="edit"
              accessibilityLabel="Edit event"
              color={palette.primary}
              onPress={() =>
                router.push({ pathname: '/modals/event-editor', params: { eventId: event.id } })
              }
            />
          ),
        }}
      />
      <ScreenContainer>
        <View style={styles.badgeRow}>
          <View style={[styles.catBadge, { backgroundColor: catAccent.bg }]}>
            <AppIcon name={cat.icon} color={catAccent.color} size={13} strokeWidth={2.2} />
            <Text style={[TYPOGRAPHY.badge, { color: catAccent.color }]}>{cat.label}</Text>
          </View>
          <PhaseBadge phase={event.phase} />
          <PriorityBadge priority={event.priority} />
        </View>

        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          {event.title}
        </Text>

        <Card>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Schedule</Text>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
            {new Date(event.startAtUtc).toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
            {formatEventTimeRange(event)} ({event.timezoneIana})
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            Recurrence: {formatRecurrenceLabel(event.rrule)}
          </Text>
        </Card>

        {event.notes && (
          <Card>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              Preparation Notes
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>{event.notes}</Text>
          </Card>
        )}

        <Card style={{ gap: SPACE[2] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
            Reminders ({event.reminderOffsetsMin.length})
          </Text>
          {event.reminderOffsetsMin.length === 0 ? (
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              No reminders configured for this event.
            </Text>
          ) : (
            <View style={{ gap: 4 }}>
              {event.reminderOffsetsMin.map((offset) => (
                <Text key={offset} style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                  • {formatReminderLabel(offset)}
                </Text>
              ))}
            </View>
          )}
          {event.reminderOffsetsMin.length > 0 && (
            <InfoPanel
              tone={notificationsEnabled ? 'info' : 'warning'}
              message={
                notificationsEnabled
                  ? reminderPlan.explanation
                  : 'Notifications are disabled in Alert Settings.'
              }
            />
          )}
        </Card>

        {event.checklist.length > 0 && (
          <Card style={{ gap: SPACE[3] }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              Preparation Checklist ({checklistDone}/{event.checklist.length})
            </Text>
            <ProgressBar
              value={checklistDone}
              max={event.checklist.length}
              accessibilityLabel="Event preparation checklist progress"
            />
            <View style={{ gap: SPACE[2] }}>
              {event.checklist.map((item) => (
                <ActionListRow
                  key={item.id}
                  title={item.text}
                  checked={item.done}
                  onToggleCheck={() => toggleEventChecklistItem(event.id, item.id)}
                />
              ))}
            </View>
          </Card>
        )}

        <Button
          label={done ? 'Reopen Action' : 'Mark Complete'}
          variant={done ? 'secondary' : 'success'}
          leftIcon={done ? 'refresh' : 'check'}
          onPress={() => toggleEventDone(event.id)}
        />
        <Button
          label="Edit Event"
          variant="outline"
          leftIcon="edit"
          onPress={() =>
            router.push({ pathname: '/modals/event-editor', params: { eventId: event.id } })
          }
        />
        <Button
          label="Open Matching Guidance"
          variant="secondary"
          leftIcon="bookOpen"
          onPress={() =>
            router.push(`/guidance/${getGuidanceSlugForEventCategory(event.category)}`)
          }
        />
        <Button
          label="Open Matching Action Checklist"
          variant="secondary"
          leftIcon="listChecks"
          onPress={() => {
            const cat = getChecklistCategoryForEventCategory(event.category);
            const match = checklists.find((c) => c.category === cat);
            router.push(match ? `/checklist/${match.id}` : '/checklists');
          }}
        />
        {linkedIncidents.length > 0 && (
          <Card style={{ gap: SPACE[2] }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              Linked Incidents ({linkedIncidents.length})
            </Text>
            {linkedIncidents.map((inc) => (
              <ActionListRow
                key={inc.id}
                title={inc.title}
                subtitle={`Status: ${inc.state.toUpperCase()}`}
                accentColor={inc.state === 'active' ? palette.emergency : palette.primary}
                onPress={() =>
                  router.push(
                    inc.state === 'resolved' || inc.state === 'archived'
                      ? `/incident/${inc.id}/recovery`
                      : `/incident/${inc.id}`,
                  )
                }
                showChevron
              />
            ))}
          </Card>
        )}

        <Button
          label="Start Incident for This Event"
          variant="outline"
          leftIcon="alertTriangle"
          onPress={() =>
            router.push({
              pathname: '/modals/quick-playbook-picker',
              params: {
                title: event.title,
                category: event.category,
                eventId: event.id,
              },
            })
          }
        />
        <Button
          label="Delete Event"
          variant="ghost"
          leftIcon="trash"
          onPress={confirmDelete}
        />
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[2],
  },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
});
