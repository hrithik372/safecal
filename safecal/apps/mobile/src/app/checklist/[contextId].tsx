import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function ActionChecklistScreen() {
  const { palette } = useTheme();
  const { contextId } = useLocalSearchParams<{ contextId: string }>();
  const { incidents, incidentActions, updateActionState } = useSafecal();
  const [filter, setFilter] = useState<'all' | 'remaining' | 'done'>('all');

  const incident = incidents.find((i) => i.id === contextId);
  const actions = useMemo(
    () =>
      incidentActions
        .filter((a) => a.incidentId === contextId)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .filter((a) =>
          filter === 'remaining' ? a.state !== 'done' : filter === 'done' ? a.state === 'done' : true,
        ),
    [incidentActions, contextId, filter],
  );

  const totalCount = incidentActions.filter((a) => a.incidentId === contextId).length;
  const doneCount = incidentActions.filter(
    (a) => a.incidentId === contextId && a.state === 'done',
  ).length;

  if (!incident) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.canvas }]}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Checklist not found
        </Text>
        <Button label="Go Back" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          {incident.title}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          {doneCount} of {totalCount} steps complete · State: {incident.state.toUpperCase()}
        </Text>
        <Button
          label="Open Focus Incident Mode"
          variant="emergency"
          onPress={() => router.push(`/incident/${incident.id}`)}
        />
      </Card>

      <View style={styles.filterRow}>
        {(['all', 'remaining', 'done'] as const).map((f) => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={[
              styles.chip,
              {
                backgroundColor: filter === f ? palette.primary : palette.card,
                borderColor: filter === f ? palette.primary : palette.border,
              },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.badge,
                { color: filter === f ? palette.onPrimary : palette.textSecondary },
              ]}
            >
              {f.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>

      {actions.map((action) => {
        const done = action.state === 'done';
        return (
          <Card key={action.id}>
            <View style={styles.row}>
              <Pressable
                onPress={() => updateActionState(action.id, done ? 'pending' : 'done')}
                hitSlop={8}
              >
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
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={[
                    TYPOGRAPHY.bodyStrong,
                    {
                      color: done ? palette.textMuted : palette.textPrimary,
                      textDecorationLine: done ? 'line-through' : 'none',
                    },
                  ]}
                >
                  {action.sortOrder}. {action.title}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <PhaseBadge phase={action.phase} />
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    {action.state.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3], paddingBottom: SPACE[8] },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE[4] },
  filterRow: { flexDirection: 'row', gap: SPACE[2] },
  chip: { paddingHorizontal: SPACE[3], paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1 },
  row: { flexDirection: 'row', gap: SPACE[3], alignItems: 'flex-start' },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
});
