import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function EventDetailsScreen() {
  const { palette } = useTheme();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { events, toggleEventDone, deleteEvent } = useSafecal();
  const event = events.find((e) => e.id === eventId && e.deletedAtUtc === null);

  if (!event) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.canvas }]}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Event not found
        </Text>
        <Button label="Back to Calendar" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const done = event.status === 'done';

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <PhaseBadge phase={event.phase} />
      <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
        {event.title}
      </Text>

      <Card>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Scheduled</Text>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          {new Date(event.startAtUtc).toLocaleString()} ({event.timezoneIana})
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          {event.rrule ? `Recurrence: ${event.rrule}` : 'One-time event'} · Priority:{' '}
          {event.priority.toUpperCase()}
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
        onPress={() => toggleEventDone(event.id)}
      />
      <Button
        label="Open Emergency Guidance"
        variant="outline"
        onPress={() => router.push('/(tabs)/guidance')}
      />
      <Button
        label="Delete Event"
        variant="secondary"
        onPress={() => {
          deleteEvent(event.id);
          router.back();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[5], gap: SPACE[4] },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE[4], padding: SPACE[5] },
});
