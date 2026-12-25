import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { Check, Download, Plus } from 'lucide-react-native';
import type { Phase } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { Card, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

const FILTERS: Array<{ id: 'all' | Phase; label: string }> = [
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

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Emergency Calendar',
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable
                onPress={() => router.push('/settings/data')}
                accessibilityLabel="Export calendar"
                style={styles.headerBtn}
              >
                <Download size={20} color={palette.textPrimary} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/modals/event-editor')}
                accessibilityLabel="New safety event"
                style={styles.headerBtn}
              >
                <Plus size={22} color={palette.primary} />
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView
        style={{ backgroundColor: palette.canvas }}
        contentContainerStyle={styles.content}
      >
        <View style={[styles.segmented, { backgroundColor: palette.elevated }]}>
          {(['agenda', 'timeline'] as const).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setViewMode(mode)}
              style={[
                styles.segItem,
                { backgroundColor: viewMode === mode ? palette.card : 'transparent' },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: viewMode === mode ? palette.textPrimary : palette.textMuted },
                ]}
              >
                {mode === 'agenda' ? 'Agenda' : 'Timeline'}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map((f) => {
            const active = phaseFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setPhaseFilter(f.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? palette.primary : palette.card,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.badge,
                    { color: active ? palette.onPrimary : palette.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filtered.length === 0 ? (
          <Card>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              No events match this filter
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
              Switch filters or tap + to schedule a safety check or renewal reminder.
            </Text>
          </Card>
        ) : (
          <View style={styles.list}>
            {filtered.map((evt) => {
              const done = evt.status === 'done';
              return (
                <Pressable
                  key={evt.id}
                  onPress={() => router.push(`/event/${evt.id}`)}
                  style={[
                    styles.row,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}
                >
                  <Pressable onPress={() => toggleEventDone(evt.id)} hitSlop={8}>
                    <View
                      style={[
                        styles.check,
                        {
                          borderColor: done ? palette.success : palette.primary,
                          backgroundColor: done ? palette.success : 'transparent',
                        },
                      ]}
                    >
                      {done && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                    </View>
                  </Pressable>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[
                        TYPOGRAPHY.bodyStrong,
                        {
                          color: done ? palette.textMuted : palette.textPrimary,
                          textDecorationLine: done ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {evt.title}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {viewMode === 'timeline'
                        ? `${new Date(evt.startAtUtc).toISOString().slice(0, 10)} · `
                        : `${new Date(evt.startAtUtc).toLocaleString()} · `}
                      {evt.rrule ? '↻ Recurring' : 'One-time'}
                    </Text>
                  </View>
                  <PhaseBadge phase={evt.phase} />
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3], paddingBottom: 150 },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: RADIUS.md },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: RADIUS.sm },
  chips: { gap: SPACE[2], paddingVertical: 2 },
  chip: {
    paddingHorizontal: SPACE[3],
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  list: { gap: SPACE[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    padding: SPACE[3],
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
