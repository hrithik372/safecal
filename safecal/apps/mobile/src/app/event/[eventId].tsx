import React from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ErrorState,
  PhaseBadge,
  PriorityBadge,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TYPOGRAPHY } from '@/theme/tokens';

export default function EventDetailsScreen() {
  const { palette } = useTheme();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { events, toggleEventDone, deleteEvent } = useSafecal();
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

  return (
    <ScreenContainer>
      <PhaseBadge phase={event.phase} />
      <PriorityBadge priority={event.priority} />
      <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
        {event.title}
      </Text>

      <Card>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Scheduled</Text>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          {new Date(event.startAtUtc).toLocaleString()} ({event.timezoneIana})
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          {event.rrule ? `Recurrence: ${event.rrule}` : 'One-time event'}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          Reminders: {event.reminderOffsetsMin.map((m) => `${m}m before`).join(', ') || 'None'}
        </Text>
      </Card>

      {event.notes && (
        <Card>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Notes</Text>
          <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>{event.notes}</Text>
        </Card>
      )}

      <Button
        label={done ? 'Reopen Action' : 'Mark Complete'}
        variant={done ? 'secondary' : 'success'}
        leftIcon={done ? 'refresh' : 'check'}
        onPress={() => toggleEventDone(event.id)}
      />
      <Button
        label="Open Emergency Guidance"
        variant="outline"
        leftIcon="bookOpen"
        onPress={() => router.push('/(tabs)/guidance')}
      />
      <Button
        label="Delete Event"
        variant="ghost"
        leftIcon="trash"
        onPress={() => {
          deleteEvent(event.id);
          router.back();
        }}
      />
    </ScreenContainer>
  );
}
