import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { GUIDANCE_CATALOG } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { useI18n } from '@/i18n/I18nProvider';
import {
  ActionListRow,
  ActiveIncidentIndicator,
  AppIcon,
  Button,
  Card,
  EmptyState,
  IconButton,
  InfoPanel,
  MetricPill,
  OfflinePill,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { EmergencyEventRow } from '@/features/calendar/EventRow';
import { confirmAndCall } from '@/features/contacts/callHelper';
import {
  aggregateDashboardSummary,
  buildDashboardQuickActions,
} from '@/features/dashboard/dashboardData';
import { useTheme } from '@/theme/ThemeProvider';
import {
  MAX_FONT_SCALE,
  OPACITY,
  RADIUS,
  SPACE,
  TABULAR_NUMS,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';

function navigateRoute(route: string): void {
  if (route === '/(tabs)/vault?segment=supplies') {
    router.push({ pathname: '/(tabs)/vault', params: { segment: 'supplies' } });
    return;
  }
  router.push(route as Parameters<typeof router.push>[0]);
}

export default function HomeDashboardScreen() {
  const { palette, shadows } = useTheme();
  const { t } = useI18n();
  const {
    user,
    region,
    preparednessGoal,
    preferredCategories,
    incidents,
    events,
    supplies,
    playbooks,
    checklists,
    checklistTasks,
    scheduledAlarms,
    notifications,
    readiness,
    contacts,
    favoriteContacts,
    toggleEventDone,
    toggleChecklistTask,
  } = useSafecal();

  const quickActions = useMemo(() => buildDashboardQuickActions(), []);

  const summary = useMemo(() => {
    const checklistTitlesById = new Map(checklists.map((c) => [c.id, c.title]));
    return aggregateDashboardSummary({
      incidents,
      events,
      supplies,
      checklistTasks,
      checklistTitlesById,
      contactsCount: contacts.length,
      checklistsCount: checklists.length,
      scheduledAlarms,
      preferredCategories,
    });
  }, [
    incidents,
    events,
    supplies,
    checklistTasks,
    checklists,
    contacts.length,
    scheduledAlarms,
    preferredCategories,
  ]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeIncident = summary.activeIncidents[0];

  const featuredGuides = useMemo(() => {
    if (summary.personalizedGuidanceSlugs.length > 0) {
      const entries = summary.personalizedGuidanceSlugs
        .map((slug) => GUIDANCE_CATALOG.find((g) => g.slug === slug))
        .filter((g): g is NonNullable<typeof g> => Boolean(g));
      if (entries.length > 0) {
        return entries.slice(0, 3).map((g) => ({
          slug: g.slug,
          title: g.title,
          subtitle: `Matches your focus areas · Offline`,
        }));
      }
    }
    return playbooks.slice(0, 3).map((pb) => ({
      slug: pb.slug,
      title: pb.title,
      subtitle: `${pb.steps.length} timed steps · Offline`,
    }));
  }, [playbooks, summary.personalizedGuidanceSlugs]);

  const { inventory, checklists: clProgress } = summary.preparedness;

  return (
    <>
      <Stack.Screen
        options={{
          title: t('tabs.todayTitle'),
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="bell"
                accessibilityLabel={
                  unreadCount > 0
                    ? t('a11y.notificationsUnread', { count: unreadCount })
                    : t('a11y.notifications')
                }
                badgeDot={unreadCount > 0}
                onPress={() => router.push('/notifications')}
              />
              <IconButton
                icon="user"
                accessibilityLabel={t('a11y.userProfile')}
                onPress={() => router.push('/profile')}
              />
            </View>
          ),
        }}
      />

      <ScreenContainer bottomPadding={156}>
        {/* Header Metadata & Personalization */}
        <View style={styles.topMeta}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            numberOfLines={1}
            style={[TYPOGRAPHY.caption, { color: palette.textMuted, flex: 1 }]}
          >
            {user.displayName} · {preparednessGoal.toUpperCase()} · {region.code}
            {preferredCategories.length > 0
              ? ` · ${preferredCategories.length} focus`
              : ''}
          </Text>
          <OfflinePill label={t('common.offlineReady')} />
        </View>

        {/* Active Incident Banner */}
        {activeIncident && (
          <View style={styles.list}>
            <ActiveIncidentIndicator
              title={activeIncident.title}
              statusLabel={
                activeIncident.state === 'paused'
                  ? t('dashboard.pausedIncidentResume')
                  : t('dashboard.activeIncidentResume')
              }
              onPress={() => router.push(`/incident/${activeIncident.id}`)}
            />
            {summary.activeIncidents.length > 1 && (
              <ActionListRow
                title={t('dashboard.otherOpenIncidents', {
                  count: summary.activeIncidents.length - 1,
                })}
                subtitle={t('dashboard.tapToManageIncidents')}
                accentColor={palette.emergency}
                onPress={() => router.push('/incidents')}
                showChevron
              />
            )}
          </View>
        )}

        {/* Quick Actions Bar */}
        <View style={styles.quickGrid}>
          {quickActions.map((act) => {
            const isEmerg = act.tone === 'emergency';
            const fg = isEmerg ? '#FFFFFF' : palette.primary;
            const bg = isEmerg ? palette.emergencyCall : palette.card;
            const border = isEmerg ? palette.emergencyCall : palette.border;
            const translatedLabel =
              act.id === 'incident'
                ? t('dashboard.quickIncident')
                : act.id === 'contacts'
                  ? t('dashboard.quickContacts')
                  : act.id === 'guidance'
                    ? t('dashboard.quickGuidance')
                    : act.id === 'supplies'
                      ? t('dashboard.quickSupplies')
                      : t('dashboard.quickCalendar');
            const translatedA11y =
              act.id === 'incident'
                ? t('a11y.startIncident')
                : act.id === 'contacts'
                  ? t('a11y.openContacts')
                  : act.id === 'guidance'
                    ? t('a11y.openGuidance')
                    : act.id === 'supplies'
                      ? t('a11y.manageSupplies')
                      : t('a11y.openCalendar');
            return (
              <Pressable
                key={act.id}
                onPress={() => navigateRoute(act.route)}
                accessibilityRole="button"
                accessibilityLabel={translatedA11y}
                style={({ pressed }) => [
                  styles.quickTile,
                  !isEmerg && shadows.card,
                  {
                    backgroundColor: bg,
                    borderColor: border,
                    opacity: pressed ? OPACITY.pressed : 1,
                  },
                ]}
              >
                <AppIcon name={act.icon} color={fg} size={20} strokeWidth={2.2} crisis={isEmerg} />
                <Text
                  maxFontSizeMultiplier={1.4}
                  numberOfLines={2}
                  style={[TYPOGRAPHY.caption, { color: fg, fontWeight: '600', textAlign: 'center' }]}
                >
                  {translatedLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Real Alerts (expired supplies, low stock, overdue tasks, reminders) */}
        {summary.alerts.length > 0 && (
          <>
            <SectionHeader
              title={t('dashboard.alertsTitle', { count: summary.totalAlertsCount })}
              actionLabel={t('a11y.notifications')}
              onAction={() => router.push('/notifications')}
            />
            <View style={styles.list}>
              {summary.alerts.map((alert) => {
                const accent =
                  alert.severity === 'critical'
                    ? palette.emergency
                    : alert.severity === 'warning'
                      ? palette.warning
                      : palette.primary;
                return (
                  <ActionListRow
                    key={alert.id}
                    title={alert.title}
                    subtitle={alert.subtitle}
                    accentColor={accent}
                    onPress={() => navigateRoute(alert.route)}
                    showChevron
                  />
                );
              })}
            </View>
          </>
        )}

        {/* Preparedness Summary (actual stored counts — no fabricated scores) */}
        <SectionHeader
          title={t('dashboard.preparednessTitle')}
          actionLabel={t('dashboard.binderAction')}
          onAction={() => router.push('/binder')}
        />
        <Card style={{ gap: SPACE[3] }}>
          <View style={styles.readinessHeader}>
            <View style={{ flex: 1 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
              >
                {t('dashboard.householdReadiness')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[TYPOGRAPHY.display, TABULAR_NUMS, { color: palette.textPrimary }]}
              >
                {readiness.score}%
              </Text>
            </View>
            <View style={styles.statsCol}>
              <MetricPill
                label={t('dashboard.inspectionsLabel')}
                value={`${summary.preparedness.upcomingInspectionsCount}`}
                color={
                  summary.preparedness.upcomingInspectionsCount > 0
                    ? palette.warning
                    : palette.textMuted
                }
              />
              <MetricPill
                label={t('dashboard.openEventsLabel')}
                value={`${summary.preparedness.incompleteEventsCount}`}
              />
            </View>
          </View>

          <ProgressBar
            value={readiness.score}
            accessibilityLabel={t('a11y.readinessProgress')}
          />

          <View style={styles.summaryRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View emergency supplies inventory"
              onPress={() => navigateRoute('/(tabs)/vault?segment=supplies')}
              style={[styles.miniStat, { backgroundColor: palette.elevated }]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Inventory</Text>
              <Text style={[TYPOGRAPHY.bodyStrong, TABULAR_NUMS, { color: palette.textPrimary }]}>
                {inventory.healthyPercentage === null
                  ? '0 tracked'
                  : `${inventory.nonExpired}/${inventory.total} OK`}
              </Text>
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: inventory.expired > 0 ? palette.emergency : palette.textMuted },
                ]}
              >
                {inventory.expired > 0
                  ? `${inventory.expired} expired`
                  : inventory.lowStock > 0
                    ? `${inventory.lowStock} low stock`
                    : 'No expirations'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View emergency action checklists"
              onPress={() => router.push('/checklists')}
              style={[styles.miniStat, { backgroundColor: palette.elevated }]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Checklists</Text>
              <Text style={[TYPOGRAPHY.bodyStrong, TABULAR_NUMS, { color: palette.textPrimary }]}>
                {clProgress.total === 0
                  ? '0 tasks'
                  : `${clProgress.completed}/${clProgress.total} (${clProgress.percentage}%)`}
              </Text>
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: clProgress.overdueCount > 0 ? palette.emergency : palette.textMuted },
                ]}
              >
                {clProgress.overdueCount > 0
                  ? `${clProgress.overdueCount} overdue`
                  : `${clProgress.pending} pending`}
              </Text>
            </Pressable>
          </View>

          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.primary }]}
          >
            Next step: {readiness.nextHighestImpactTip}
          </Text>
        </Card>

        {/* Upcoming Emergency Calendar Events */}
        <SectionHeader
          title="Upcoming Events"
          actionLabel="Calendar"
          onAction={() => router.push('/(tabs)/calendar')}
        />
        {summary.upcomingEvents.length === 0 ? (
          <EmptyState
            icon="calendar"
            title={summary.emptyFlags.noEvents ? 'No safety events scheduled' : 'All scheduled events complete'}
            message="Schedule recurring smoke-alarm tests, supply checks, or seasonal drills."
            actionLabel="Add Safety Event"
            onAction={() => router.push('/modals/event-editor')}
          />
        ) : (
          <View style={styles.list}>
            {summary.upcomingEvents.map((evt) => (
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

        {/* Pending Checklist Tasks */}
        <SectionHeader
          title="Pending Checklist Tasks"
          actionLabel="All checklists"
          onAction={() => router.push('/checklists')}
        />
        {summary.pendingTasks.length === 0 ? (
          <EmptyState
            icon="checkCircle"
            title={summary.emptyFlags.noChecklists ? 'No checklists added yet' : 'No pending tasks'}
            message="Track preparation, response, and recovery checklists offline."
            actionLabel="Open Checklists"
            onAction={() => router.push('/checklists')}
          />
        ) : (
          <View style={styles.list}>
            {summary.pendingTasks.map((task) => (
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

        {/* Emergency Contacts */}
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
        ) : summary.emptyFlags.noContacts ? (
          <InfoPanel
            tone="info"
            title="No personal contacts saved"
            message="Add trusted family or medical contacts so they stay ready offline alongside verified regional emergency numbers."
            action={
              <Button
                label="Add Contact"
                size="sm"
                onPress={() => router.push('/modals/contact-editor')}
              />
            }
          />
        ) : (
          <ActionListRow
            title={`${contacts.length} emergency contact(s)`}
            subtitle="Tap to view contacts or mark favourites for quick calling."
            onPress={() => router.push('/contacts')}
            showChevron
          />
        )}

        {/* Personalized Guidance */}
        <SectionHeader
          title={
            summary.personalizedGuidanceSlugs.length > 0
              ? t('dashboard.guidanceFocusTitle')
              : t('dashboard.guidanceQuickTitle')
          }
          actionLabel={t('dashboard.allGuidesAction')}
          onAction={() => router.push('/(tabs)/guidance')}
        />
        <View style={styles.list}>
          {featuredGuides.map((guide) => (
            <ActionListRow
              key={guide.slug}
              title={guide.title}
              subtitle={guide.subtitle}
              onPress={() => router.push(`/guidance/${guide.slug}`)}
              showChevron
            />
          ))}
        </View>

        {/* Connected Modules */}
        <SectionHeader title={t('dashboard.toolsTitle')} />
        <View style={styles.list}>
          <ActionListRow
            title={t('dashboard.incidentsTitle')}
            subtitle={t('dashboard.incidentsSubtitle', { count: incidents.length })}
            accentColor={activeIncident ? palette.emergency : palette.primary}
            onPress={() => router.push('/incidents')}
            showChevron
          />
          <ActionListRow
            title={t('dashboard.regionalTitle', { code: region.code })}
            subtitle={
              region.verified
                ? t('dashboard.regionalVerifiedSub')
                : t('dashboard.regionalUnverifiedSub')
            }
            accentColor={region.verified ? palette.primary : palette.warning}
            onPress={() => router.push('/resources')}
            showChevron
          />
          <ActionListRow
            title={t('dashboard.binderTitle')}
            subtitle={t('dashboard.binderSubtitle')}
            onPress={() => router.push('/binder')}
            showChevron
          />
        </View>
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  topMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  quickTile: {
    flexGrow: 1,
    flexBasis: '18%',
    minWidth: 62,
    minHeight: TOUCH_TARGET.min + 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 4,
    paddingVertical: SPACE[2],
  },
  readinessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  statsCol: { alignItems: 'flex-end', gap: 4 },
  summaryRow: {
    flexDirection: 'row',
    gap: SPACE[2],
  },
  miniStat: {
    flex: 1,
    borderRadius: RADIUS.md,
    padding: SPACE[3],
    gap: 2,
  },
  list: { gap: SPACE[2] },
});
