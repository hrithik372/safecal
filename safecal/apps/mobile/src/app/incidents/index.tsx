import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  AppIcon,
  Button,
  EmptyState,
  FilterChips,
  PriorityBadge,
  ScreenContainer,
  SectionHeader,
  type ChipOption,
} from '@/components/ui';
import { getCategoryMeta } from '@/features/calendar/categories';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, RADIUS, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

type HistoryFilter = 'all' | 'active' | 'resolved';

const FILTERS: readonly ChipOption<HistoryFilter>[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active / Paused' },
  { id: 'resolved', label: 'Resolved' },
];

function formatDuration(startMs: number | null, endMs: number | null): string {
  if (!startMs) return 'Not started';
  const diffSec = Math.max(0, Math.floor(((endMs ?? Date.now()) - startMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

function formatDateTime(ms: number | null): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

export default function IncidentHistoryScreen() {
  const { palette } = useTheme();
  const { incidents, incidentActions } = useSafecal();
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const sorted = useMemo(
    () =>
      [...incidents]
        .filter((inc) => inc.deletedAtUtc === null)
        .filter((inc) => {
          if (filter === 'active') {
            return inc.state === 'active' || inc.state === 'paused' || inc.state === 'recovering';
          }
          if (filter === 'resolved') {
            return inc.state === 'resolved' || inc.state === 'archived';
          }
          return true;
        })
        .sort((a, b) => {
          const aLive = a.state === 'active' || a.state === 'paused' ? 0 : 1;
          const bLive = b.state === 'active' || b.state === 'paused' ? 0 : 1;
          if (aLive !== bLive) return aLive - bLive;
          return (b.startedAtUtc ?? b.updatedAtUtc) - (a.startedAtUtc ?? a.updatedAtUtc);
        }),
    [incidents, filter],
  );

  const activeItems = sorted.filter(
    (i) => i.state === 'active' || i.state === 'paused' || i.state === 'recovering',
  );
  const pastItems = sorted.filter(
    (i) => i.state === 'resolved' || i.state === 'archived' || i.state === 'scheduled' || i.state === 'draft',
  );

  const renderRow = (inc: (typeof sorted)[number]) => {
    const cat = getCategoryMeta(inc.category ?? 'general');
    const actions = incidentActions.filter((a) => a.incidentId === inc.id);
    const done = actions.filter((a) => a.state === 'done').length;
    const isLive = inc.state === 'active' || inc.state === 'paused';
    const targetRoute =
      inc.state === 'resolved' || inc.state === 'archived'
        ? (`/incident/${inc.id}/recovery` as const)
        : (`/incident/${inc.id}` as const);

    return (
      <ActionListRow
        key={inc.id}
        title={inc.title}
        subtitle={`${cat.shortLabel} · ${inc.state.toUpperCase()} · Started ${formatDateTime(inc.startedAtUtc ?? inc.anchorTimeUtc)} · ${formatDuration(inc.startedAtUtc ?? inc.anchorTimeUtc, inc.resolvedAtUtc)} · ${done}/${actions.length} steps`}
        accentColor={
          inc.state === 'active'
            ? palette.emergency
            : inc.state === 'paused'
              ? palette.warning
              : inc.state === 'recovering'
                ? palette.recovery
                : palette.borderStrong
        }
        onPress={() => router.push(targetRoute)}
        trailing={
          <View style={styles.trailingCol}>
            <PriorityBadge priority={inc.severity ?? 'high'} />
            <View
              style={[
                styles.iconPill,
                { backgroundColor: isLive ? palette.emergencySoft : palette.elevated },
              ]}
            >
              <AppIcon
                name={cat.icon}
                color={isLive ? palette.emergency : palette.textSecondary}
                size={13}
              />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[
                  TYPOGRAPHY.caption,
                  TABULAR_NUMS,
                  { color: isLive ? palette.emergency : palette.textMuted },
                ]}
              >
                {done}/{actions.length}
              </Text>
            </View>
          </View>
        }
        showChevron
      />
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Incidents & History' }} />
      <ScreenContainer>
        <Button
          label="Start New Emergency Incident"
          variant="emergency"
          leftIcon="alertTriangle"
          onPress={() => router.push('/modals/quick-playbook-picker')}
        />

        <FilterChips options={FILTERS} value={filter} onChange={setFilter} scrollable={false} />

        {sorted.length === 0 ? (
          <EmptyState
            icon="shieldCheck"
            title={
              filter === 'active'
                ? 'No active incidents'
                : filter === 'resolved'
                  ? 'No resolved incidents yet'
                  : 'No incidents recorded'
            }
            message="Active and past emergency incidents are saved offline here with timestamps, notes, and recovery logs."
            actionLabel="Start an Incident"
            onAction={() => router.push('/modals/quick-playbook-picker')}
          />
        ) : (
          <View style={styles.list}>
            {activeItems.length > 0 && (
              <>
                <SectionHeader title={`Active & In Progress (${activeItems.length})`} />
                {activeItems.map(renderRow)}
              </>
            )}
            {pastItems.length > 0 && (
              <>
                <SectionHeader title={`Previous Incidents (${pastItems.length})`} />
                {pastItems.map(renderRow)}
              </>
            )}
          </View>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE[2] },
  trailingCol: { alignItems: 'flex-end', gap: 4 },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
});
