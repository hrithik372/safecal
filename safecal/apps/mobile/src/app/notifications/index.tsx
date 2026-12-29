import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { evaluateOfficialAlertStatus } from '@safecal/core';
import { useSafecal, type NotificationItem } from '@/store/SafecalStore';
import {
  AppIcon,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterChips,
  IconButton,
  InfoPanel,
  LoadingIndicator,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  type ChipOption,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import {
  MAX_FONT_SCALE,
  RADIUS,
  SPACE,
  TABULAR_NUMS,
  TYPOGRAPHY,
} from '@/theme/tokens';

type CategoryFilter = 'all' | 'critical' | 'expiring' | 'digest';

const FILTER_OPTIONS: readonly ChipOption<CategoryFilter>[] = [
  { id: 'all', label: 'All' },
  { id: 'critical', label: 'Critical' },
  { id: 'expiring', label: 'Expiring' },
  { id: 'digest', label: 'Digest' },
];

function formatNotificationTime(utcMs: number): string {
  const diffMin = Math.floor((Date.now() - utcMs) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  try {
    return new Date(utcMs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(utcMs).toISOString().slice(0, 16).replace('T', ' ');
  }
}

function getCategoryMeta(category: NotificationItem['category']) {
  switch (category) {
    case 'critical':
      return { label: 'Critical', icon: 'alertTriangle' as const };
    case 'expiring':
      return { label: 'Supply / Due', icon: 'clock' as const };
    case 'digest':
    default:
      return { label: 'Reminder', icon: 'bell' as const };
  }
}

function getDestinationHint(uri: string): string | null {
  if (uri.startsWith('safecal://event/')) return 'Open event';
  if (uri.startsWith('safecal://checklist/')) return 'Open checklist';
  if (uri.startsWith('safecal://incident/')) return 'Open incident';
  if (uri.startsWith('safecal://guidance/')) return 'Open guidance';
  if (uri === 'safecal://vault') return 'Open vault';
  return null;
}

export default function NotificationsScreen() {
  const { palette } = useTheme();
  const {
    dbStatus,
    writeError,
    clearWriteError,
    notifications,
    notificationsEnabled,
    notificationPermission,
    notificationSyncError,
    officialAlertFeed,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
  } = useSafecal();

  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const openNotification = (item: NotificationItem) => {
    markNotificationRead(item.id);
    const uri = item.deepLinkUri;
    if (uri.startsWith('safecal://event/')) {
      router.push(`/event/${uri.replace('safecal://event/', '')}`);
    } else if (uri.startsWith('safecal://checklist/')) {
      router.push(`/checklist/${uri.replace('safecal://checklist/', '')}`);
    } else if (uri.startsWith('safecal://incident/')) {
      router.push(`/incident/${uri.replace('safecal://incident/', '')}`);
    } else if (uri.startsWith('safecal://guidance/')) {
      router.push(`/guidance/${uri.replace('safecal://guidance/', '')}`);
    } else if (uri === 'safecal://vault') {
      router.push('/(tabs)/vault');
    }
  };

  const confirmDeleteOne = (item: NotificationItem) => {
    Alert.alert(
      'Delete Notification',
      `Remove "${item.title}" from your history?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteNotification(item.id);
            setFeedbackMsg('Notification removed.');
          },
        },
      ],
    );
  };

  const confirmClearAll = () => {
    Alert.alert(
      'Clear All Notifications',
      'This deletes all local notification history entries. Your calendar events and checklists are not affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            clearAllNotifications();
            setFeedbackMsg('All notification history cleared.');
          },
        },
      ],
    );
  };

  const filtered = useMemo(
    () =>
      filter === 'all'
        ? notifications
        : notifications.filter((n) => n.category === filter),
    [filter, notifications],
  );

  const unread = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  if (dbStatus === 'initializing') {
    return (
      <ScreenContainer>
        <LoadingIndicator label="Loading notifications..." fullScreen />
      </ScreenContainer>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Notifications',
          headerRight: () => (
            <IconButton
              icon="settings"
              accessibilityLabel="Alert settings"
              size={20}
              onPress={() => router.push('/settings/notifications')}
            />
          ),
        }}
      />
      <ScreenContainer>
        {writeError && (
          <ErrorState
            title="Storage Error"
            message={writeError}
            retryLabel="Dismiss"
            onRetry={clearWriteError}
          />
        )}

        {feedbackMsg && <SuccessMessage message={feedbackMsg} />}

        {!notificationsEnabled && (
          <InfoPanel
            tone="warning"
            title="Local reminders are paused"
            message="Enable local reminders in Alert Settings to be notified of upcoming events, drills, and checklist deadlines."
            action={
              <Button
                label="Open Alert Settings"
                variant="secondary"
                size="sm"
                onPress={() => router.push('/settings/notifications')}
              />
            }
          />
        )}

        {notificationsEnabled && notificationPermission === 'denied' && (
          <InfoPanel
            tone="warning"
            title="Device notification permission denied"
            message="Reminders are saved inside Safecal, but OS banners and sounds are blocked until enabled in device Settings."
            action={
              <Button
                label="Open Device Settings"
                variant="secondary"
                size="sm"
                onPress={() => void Linking.openSettings()}
              />
            }
          />
        )}

        {notificationSyncError && (
          <InfoPanel
            tone="warning"
            title="Native scheduler notice"
            message={notificationSyncError}
          />
        )}

        {/* Section 1: Official External Emergency Alerts (Strictly Separated) */}
        <SectionHeader
          title="Official Emergency Alerts"
          subtitle="External agency broadcasts"
        />
        <Card>
          <View style={styles.officialHeader}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    officialAlertFeed.connectionState === 'fresh'
                      ? palette.primarySoft
                      : palette.elevated,
                  borderColor:
                    officialAlertFeed.connectionState === 'fresh'
                      ? palette.primary
                      : palette.borderStrong,
                },
              ]}
            >
              <AppIcon
                name={
                  officialAlertFeed.connectionState === 'fresh'
                    ? 'shieldCheck'
                    : 'wifiOff'
                }
                color={
                  officialAlertFeed.connectionState === 'fresh'
                    ? palette.primary
                    : palette.textSecondary
                }
                size={14}
              />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[
                  TYPOGRAPHY.badge,
                  {
                    color:
                      officialAlertFeed.connectionState === 'fresh'
                        ? palette.primary
                        : palette.textSecondary,
                  },
                ]}
              >
                {officialAlertFeed.connectionState === 'not_connected'
                  ? 'FEED NOT CONNECTED'
                  : officialAlertFeed.connectionState.toUpperCase()}
              </Text>
            </View>
          </View>

          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}
          >
            {officialAlertFeed.statusMessage}
          </Text>

          {officialAlertFeed.alerts.length > 0 && (
            <View style={{ gap: SPACE[2], marginTop: SPACE[2] }}>
              {officialAlertFeed.alerts.map((alert) => {
                const status = evaluateOfficialAlertStatus(alert);
                const statusColor =
                  status === 'verified'
                    ? palette.emergency
                    : status === 'stale'
                      ? palette.warning
                      : palette.textMuted;
                return (
                  <View
                    key={alert.id}
                    style={[
                      styles.officialAlertCard,
                      {
                        borderColor: statusColor,
                        backgroundColor: palette.card,
                      },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      style={[TYPOGRAPHY.badge, { color: statusColor }]}
                    >
                      {status.toUpperCase()} · {alert.sourceAgency}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                    >
                      {alert.headline}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
                    >
                      {alert.description}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        {/* Section 2: Local Reminders & App Updates */}
        <SectionHeader
          title="Local Reminders & Updates"
          subtitle="Scheduled on this device · Not official warnings"
        />

        <FilterChips
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
        />

        <View style={styles.rowBetween}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}
          >
            {unread} unread · {notifications.length} total
          </Text>
          <View style={styles.actionRow}>
            {unread > 0 && (
              <Button
                label="Mark all read"
                variant="ghost"
                size="sm"
                fullWidth={false}
                onPress={() => {
                  markAllNotificationsRead();
                  setFeedbackMsg('All notifications marked as read.');
                }}
              />
            )}
            {notifications.length > 0 && (
              <Button
                label="Clear all"
                variant="ghost"
                size="sm"
                fullWidth={false}
                onPress={confirmClearAll}
              />
            )}
          </View>
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon="bell"
            title={
              filter === 'all'
                ? 'No local notifications yet'
                : `No ${filter} notifications`
            }
            message={
              filter === 'all'
                ? 'Upcoming calendar reminders, checklist deadlines, supply checks, and incident updates will appear here.'
                : 'Try switching the filter back to All to inspect other reminder history.'
            }
            actionLabel={filter !== 'all' ? 'Show All' : undefined}
            onAction={filter !== 'all' ? () => setFilter('all') : undefined}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((n) => {
              const meta = getCategoryMeta(n.category);
              const accent =
                n.category === 'critical'
                  ? palette.emergency
                  : n.category === 'expiring'
                    ? palette.warning
                    : palette.primary;
              const destHint = getDestinationHint(n.deepLinkUri);

              return (
                <Pressable
                  key={n.id}
                  onPress={() => openNotification(n)}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.read ? '' : 'Unread '}${meta.label}: ${n.title}. ${n.body}`}
                  style={({ pressed }) => [
                    styles.notifCard,
                    {
                      backgroundColor: n.read ? palette.card : palette.elevated,
                      borderColor: n.read ? palette.border : accent,
                      borderLeftWidth: n.read ? 1 : 4,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <View style={styles.notifTopRow}>
                    <View style={styles.metaRow}>
                      <AppIcon name={meta.icon} color={accent} size={15} />
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.badge, { color: accent }]}
                      >
                        {meta.label.toUpperCase()}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
                      >
                        · {n.isOfficial ? n.sourceName ?? 'Official' : 'Local Reminder'}
                      </Text>
                      {!n.read && (
                        <View
                          style={[styles.unreadDot, { backgroundColor: accent }]}
                          accessibilityLabel="Unread"
                        />
                      )}
                    </View>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      style={[
                        TYPOGRAPHY.caption,
                        TABULAR_NUMS,
                        { color: palette.textMuted },
                      ]}
                    >
                      {formatNotificationTime(n.createdAtUtc)}
                    </Text>
                  </View>

                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[
                      n.read ? TYPOGRAPHY.body : TYPOGRAPHY.bodyStrong,
                      { color: palette.textPrimary },
                    ]}
                  >
                    {n.title}
                  </Text>

                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
                  >
                    {n.body}
                  </Text>

                  <View style={styles.notifFooter}>
                    {destHint ? (
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.caption, { color: palette.primary, fontWeight: '600' }]}
                      >
                        {destHint} →
                      </Text>
                    ) : (
                      <View />
                    )}
                    <View style={styles.actionRow}>
                      {!n.read && (
                        <Pressable
                          onPress={() => markNotificationRead(n.id)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={`Mark ${n.title} as read`}
                          style={styles.inlineBtn}
                        >
                          <AppIcon name="check" color={palette.primary} size={15} />
                          <Text
                            maxFontSizeMultiplier={MAX_FONT_SCALE}
                            style={[TYPOGRAPHY.caption, { color: palette.primary }]}
                          >
                            Read
                          </Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => confirmDeleteOne(n)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${n.title}`}
                        style={styles.inlineBtn}
                      >
                        <AppIcon name="trash" color={palette.textMuted} size={15} />
                      </Pressable>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  officialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACE[2],
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACE[2],
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  officialAlertCard: {
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    padding: SPACE[3],
    gap: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: SPACE[8],
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  list: {
    gap: SPACE[2],
  },
  notifCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACE[3],
    gap: SPACE[1],
  },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACE[2],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notifFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACE[1],
    minHeight: 28,
  },
  inlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
});
