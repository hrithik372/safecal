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
  ProgressBar,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { EmergencyEventRow } from '@/features/calendar/EventRow';
import { confirmAndCall } from '@/features/contacts/callHelper';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

export default function HomeDashboardScreen() {
  const { palette } = useTheme();
  const {
    user,
    preparednessGoal,
    preferredCategories,
    incidents,
    events,
    playbooks,
    readiness,
    notifications,
    toggleEventDone,
    activeIncident,
    checklistDashboard,
    toggleChecklistTask,
    contacts,
    favoriteContacts,
  } = useSafecal();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleEvents = events
    .filter((e) => e.deletedAtUtc === null)
    .sort((a, b) => a.startAtUtc - b.startAtUtc)
    .slice(0, 5);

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
            {user.displayName} · {preparednessGoal.toUpperCase()} PLAN
            {preferredCategories.length > 0 ? ` · ${preferredCategories.length} focus areas` : ''}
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
              <EmergencyEventRow
                key={evt.id}
                event={evt}
                showDate
                onToggleDone={() => toggleEventDone(evt.id)}
                onPress={() => router.push(`/event/${evt.id}`)}
              />
            ))}
          </View>
        )}

        <SectionHeader
          title="Emergency Checklists"
          actionLabel="View all"
          onAction={() => router.push('/checklists')}
        />

        <Card style={{ gap: SPACE[2] }}>
          <View style={styles.readinessHeader}>
            <View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
              >
                Action Checklists Progress
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.sectionTitle, TABULAR_NUMS, { color: palette.textPrimary }]}
              >
                {checklistDashboard.overallProgress.percentage}% ({checklistDashboard.overallProgress.completed}/{checklistDashboard.overallProgress.total} tasks)
              </Text>
            </View>
            <MetricPill
              label="Urgent"
              value={`${checklistDashboard.overallProgress.highPriorityPending}`}
              color={
                checklistDashboard.overallProgress.highPriorityPending > 0
                  ? palette.warning
                  : palette.success
              }
            />
          </View>
          <ProgressBar
            value={checklistDashboard.overallProgress.percentage}
            accessibilityLabel="Overall emergency checklist progress"
          />
        </Card>

        {checklistDashboard.highPriorityPending.length > 0 && (
          <View style={styles.list}>
            {checklistDashboard.highPriorityPending.slice(0, 3).map((task) => (
              <ActionListRow
                key={task.id}
                title={task.title}
                subtitle={`${task.checklistTitle}${task.dueOn ? ` · Due ${task.dueOn}` : ''}`}
                accentColor={task.priority === 'critical' ? palette.emergency : palette.warning}
                checked={task.isCompleted}
                onToggleCheck={() => toggleChecklistTask(task.id)}
                onPress={() => router.push(`/checklist/${task.checklistId}`)}
              />
            ))}
          </View>
        )}

        {checklistDashboard.recentlyUpdated.length > 0 && (
          <View style={styles.list}>
            {checklistDashboard.recentlyUpdated.slice(0, 2).map(({ checklist, progress }) => (
              <ActionListRow
                key={`recent-cl-${checklist.id}`}
                title={checklist.title}
                subtitle={`Updated recently · ${progress.completed}/${progress.total} done (${progress.percentage}%)`}
                onPress={() => router.push(`/checklist/${checklist.id}`)}
                showChevron
              />
            ))}
          </View>
        )}

        <SectionHeader
          title="Emergency Contacts"
          actionLabel="Manage"
          onAction={() => router.push('/contacts')}
        />

        {favoriteContacts.length > 0 ? (
          <View style={styles.list}>
            {favoriteContacts.slice(0, 2).map((c) => (
              <ActionListRow
                key={`dash-fav-${c.id}`}
                title={c.fullName}
                subtitle={`${c.relationship} · ${c.phone}`}
                accentColor={palette.warning}
                onPress={() => router.push(`/contacts/${c.id}`)}
                trailing={
                  <IconButton
                    icon="phone"
                    color={palette.primary}
                    accessibilityLabel={`Call ${c.fullName}`}
                    onPress={() => confirmAndCall(c.fullName, c.phone)}
                  />
                }
              />
            ))}
          </View>
        ) : (
          <ActionListRow
            title={contacts.length > 0 ? `${contacts.length} emergency contact(s)` : 'Add emergency contacts'}
            subtitle="Access personal contacts & verified regional emergency directory offline."
            onPress={() => router.push('/contacts')}
            showChevron
          />
        )}

        <SectionHeader
          title="Quick Guidance"
          actionLabel="All 10 guides"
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

        <SectionHeader
          title="Incidents & History"
          actionLabel="View all"
          onAction={() => router.push('/incidents')}
        />
        <ActionListRow
          title={activeIncident ? `Active: ${activeIncident.title}` : `${incidents.length} recorded incident(s)`}
          subtitle="Start a scenario, record safety notes, or review past recovery logs."
          accentColor={activeIncident ? palette.emergency : palette.primary}
          onPress={() => router.push('/incidents')}
          showChevron
        />
        <ActionListRow
          title="Regional Emergency Resources"
          subtitle="Verified agencies, police, fire, EMS, weather & disaster links cached offline."
          accentColor={palette.primary}
          onPress={() => router.push('/resources')}
          showChevron
        />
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
