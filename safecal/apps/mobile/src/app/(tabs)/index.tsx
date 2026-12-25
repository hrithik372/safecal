import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  ActiveIncidentIndicator,
  Card,
  EmptyState,
  IconButton,
  MetricPill,
  OfflinePill,
  PhaseBadge,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

export default function HomeDashboardScreen() {
  const { palette } = useTheme();
  const {
    events,
    playbooks,
    readiness,
    notifications,
    toggleEventDone,
    activeIncident,
  } = useSafecal();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleEvents = events
    .filter((e) => e.deletedAtUtc === null)
    .sort((a, b) => a.startAtUtc - b.startAtUtc)
    .slice(0, 5);

  const accentForPhase = (phase: string) =>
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
          title: 'Today',
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="bell"
                accessibilityLabel={
                  unreadCount > 0
                    ? `Notifications, ${unreadCount} unread`
                    : 'Notifications'
                }
                badgeDot={unreadCount > 0}
                onPress={() => router.push('/notifications')}
              />
              <IconButton
                icon="user"
                accessibilityLabel="User profile"
                onPress={() => router.push('/profile')}
              />
            </View>
          ),
        }}
      />

      <ScreenContainer bottomPadding={156}>
        <View style={styles.topMeta}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
          >
            Household Safety Plan
          </Text>
          <OfflinePill />
        </View>

        {activeIncident && (
          <ActiveIncidentIndicator
            title={activeIncident.title}
            statusLabel={
              activeIncident.state === 'paused'
                ? 'Paused · Tap to Resume'
                : 'Active Incident · Tap to Resume'
            }
            onPress={() => router.push(`/incident/${activeIncident.id}`)}
          />
        )}

        <Card>
          <View style={styles.readinessHeader}>
            <View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
              >
                Household Readiness
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.display, TABULAR_NUMS, { color: palette.textPrimary }]}
              >
                {readiness.score}% Ready
              </Text>
            </View>
            <View
              accessibilityElementsHidden
              style={[styles.scoreRing, { borderColor: palette.primary }]}
            >
              <Text
                maxFontSizeMultiplier={1.4}
                style={[
                  TYPOGRAPHY.caption,
                  TABULAR_NUMS,
                  { color: palette.textPrimary, fontWeight: '700' },
                ]}
              >
                {readiness.score}
              </Text>
            </View>
          </View>
          <ProgressBar
            value={readiness.score}
            accessibilityLabel="Household readiness score"
          />
          <View style={styles.breakdownRow}>
            <MetricPill label="Checks" value={`${readiness.breakdown.checks}/40`} />
            <MetricPill label="Supplies" value={`${readiness.breakdown.supplies}/35`} />
            <MetricPill label="Vault" value={`${readiness.breakdown.vault}/25`} />
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.primary }]}
          >
            Next tip: {readiness.nextHighestImpactTip}
          </Text>
        </Card>

        <SectionHeader
          title="Upcoming Actions"
          actionLabel="See calendar"
          onAction={() => router.push('/(tabs)/calendar')}
        />

        {visibleEvents.length === 0 ? (
          <EmptyState
            title="All clear this week"
            message="Schedule your next safety check or explore starter playbooks."
            actionLabel="Add Safety Event"
            onAction={() => router.push('/modals/event-editor')}
          />
        ) : (
          <View style={styles.list}>
            {visibleEvents.map((evt) => (
              <ActionListRow
                key={evt.id}
                title={evt.title}
                subtitle={`${new Date(evt.startAtUtc).toLocaleDateString()} · ${evt.timezoneIana}`}
                accentColor={accentForPhase(evt.phase)}
                checked={evt.status === 'done'}
                onToggleCheck={() => toggleEventDone(evt.id)}
                onPress={() => router.push(`/event/${evt.id}`)}
                trailing={<PhaseBadge phase={evt.phase} />}
              />
            ))}
          </View>
        )}

        <SectionHeader
          title="Quick Guidance"
          actionLabel="All 8 guides"
          onAction={() => router.push('/(tabs)/guidance')}
        />

        <View style={styles.list}>
          {playbooks.slice(0, 3).map((pb) => (
            <ActionListRow
              key={pb.slug}
              title={pb.title}
              subtitle={`${pb.steps.length} timed steps · Available offline`}
              onPress={() => router.push(`/guidance/${pb.slug}`)}
              showChevron
            />
          ))}
        </View>
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  topMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  readinessHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scoreRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: SPACE[2] },
  list: { gap: SPACE[2] },
});
