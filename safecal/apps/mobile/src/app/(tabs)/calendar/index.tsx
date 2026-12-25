import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
import type { Phase } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  EmptyState,
  FilterChips,
  IconButton,
  PhaseBadge,
  ScreenContainer,
  SegmentedControl,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE } from '@/theme/tokens';

const FILTERS: ReadonlyArray<{ id: 'all' | Phase; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'prepare', label: 'Prepare' },
  { id: 'respond', label: 'Respond' },
  { id: 'recover', label: 'Recover' },
  { id: 'expire', label: 'Expire' },
];

export default function EmergencyCalendarScreen() {
  const { palette } = useTheme();
  const { events, toggleEventDone } = useSafecal();
  const [phaseFilter, setPhaseFilter] = useState<'all' | Phase>('all');
  const [viewMode, setViewMode] = useState<'agenda' | 'timeline'>('agenda');

  const filtered = useMemo(
    () =>
      events
        .filter((e) => e.deletedAtUtc === null)
        .filter((e) => (phaseFilter === 'all' ? true : e.phase === phaseFilter))
        .sort((a, b) => a.startAtUtc - b.startAtUtc),
    [events, phaseFilter],
  );

  const accentForPhase = (phase: Phase) =>
    phase === 'respond'
      ? palette.emergency
      : phase === 'recover'
        ? palette.recovery
        : phase === 'expire'
          ? palette.warning
          : palette.primary;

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
                accessibilityLabel="Create safety event"
                color={palette.primary}
                onPress={() => router.push('/modals/event-editor')}
              />
            </View>
          ),
        }}
      />

      <ScreenContainer bottomPadding={156}>
        <SegmentedControl
          options={[
            { id: 'agenda', label: 'Agenda' },
            { id: 'timeline', label: 'Timeline' },
          ]}
          value={viewMode}
          onChange={setViewMode}
        />

        <FilterChips
          options={FILTERS}
          value={phaseFilter}
          onChange={setPhaseFilter}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="No events match this filter"
            message="Switch phase filters or add a new safety check or renewal reminder."
            actionLabel="New Safety Event"
            onAction={() => router.push('/modals/event-editor')}
            secondaryLabel={phaseFilter !== 'all' ? 'Show All Events' : undefined}
            onSecondaryAction={phaseFilter !== 'all' ? () => setPhaseFilter('all') : undefined}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((evt) => (
              <ActionListRow
                key={evt.id}
                title={evt.title}
                subtitle={`${
                  viewMode === 'timeline'
                    ? new Date(evt.startAtUtc).toISOString().slice(0, 10)
                    : new Date(evt.startAtUtc).toLocaleString()
                } · ${evt.rrule ? '↻ Recurring' : 'One-time'}`}
                accentColor={accentForPhase(evt.phase)}
                checked={evt.status === 'done'}
                onToggleCheck={() => toggleEventDone(evt.id)}
                onPress={() => router.push(`/event/${evt.id}`)}
                trailing={<PhaseBadge phase={evt.phase} />}
              />
            ))}
          </View>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE[2] },
});
