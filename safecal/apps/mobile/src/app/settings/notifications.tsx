import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { IOS_LOCAL_ALARM_CAP } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  FilterChips,
  InfoPanel,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  TextField,
  ToggleRow,
  type ChipOption,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

const REMINDER_OFFSET_OPTIONS: readonly ChipOption<string>[] = [
  { id: '0', label: 'At time' },
  { id: '15', label: '15m' },
  { id: '60', label: '1h' },
  { id: '1440', label: '1d' },
  { id: '10080', label: '1w' },
];

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export default function NotificationSettingsScreen() {
  const { palette } = useTheme();
  const {
    notificationsEnabled,
    notifCalendarEnabled,
    notifChecklistEnabled,
    notifPreparationEnabled,
    notifIncidentEnabled,
    notifSoundEnabled,
    notifVibrationEnabled,
    defaultReminderMin,
    quietHoursStart,
    quietHoursEnd,
    scheduledAlarms,
    reminderPlan,
    notificationPermission,
    notificationSyncError,
    setNotificationsEnabled,
    updateNotificationPreferences,
    requestNotificationPermissions,
    sendTestNotification,
    cancelAllScheduledNotifications,
  } = useSafecal();

  const [qhStart, setQhStart] = useState(quietHoursStart ?? '');
  const [qhEnd, setQhEnd] = useState(quietHoursEnd ?? '');
  const [qhError, setQhError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'warning';
    text: string;
  } | null>(null);

  const handleSaveQuietHours = () => {
    const startTrim = qhStart.trim();
    const endTrim = qhEnd.trim();
    if (!startTrim && !endTrim) {
      setQhError(null);
      updateNotificationPreferences({ quietHoursStart: null, quietHoursEnd: null });
      setStatusMessage({ tone: 'success', text: 'Quiet hours cleared.' });
      return;
    }
    if (!TIME_RE.test(startTrim) || !TIME_RE.test(endTrim)) {
      setQhError('Enter both start and end in 24-hour HH:MM format (e.g., 22:00 and 07:00).');
      return;
    }
    if (startTrim === endTrim) {
      setQhError('Start and end times must be different.');
      return;
    }
    setQhError(null);
    updateNotificationPreferences({
      quietHoursStart: startTrim,
      quietHoursEnd: endTrim,
    });
    setStatusMessage({
      tone: 'success',
      text: `Quiet hours saved (${startTrim} – ${endTrim}). Critical reminders still bypass quiet hours.`,
    });
  };

  const handleClearQuietHours = () => {
    setQhStart('');
    setQhEnd('');
    setQhError(null);
    updateNotificationPreferences({ quietHoursStart: null, quietHoursEnd: null });
    setStatusMessage({ tone: 'success', text: 'Quiet hours disabled.' });
  };

  const handleTestAlert = async () => {
    const res = await sendTestNotification();
    setStatusMessage({
      tone: res.ok ? 'success' : 'warning',
      text: res.message,
    });
  };

  const handleCancelAll = () => {
    Alert.alert(
      'Cancel Scheduled Notifications',
      'This cancels all currently queued OS local reminders. Turning reminders back on or editing an event will reschedule future reminders.',
      [
        { text: 'Keep Reminders', style: 'cancel' },
        {
          text: 'Cancel All',
          style: 'destructive',
          onPress: () => {
            void cancelAllScheduledNotifications().then(() => {
              setStatusMessage({
                tone: 'success',
                text: 'Scheduled local notifications cancelled.',
              });
            });
          },
        },
      ],
    );
  };

  const permissionLabel =
    notificationPermission === 'granted'
      ? 'Granted'
      : notificationPermission === 'denied'
        ? 'Denied'
        : notificationPermission === 'unavailable'
          ? 'Unavailable on this runtime'
          : 'Not requested yet';

  return (
    <ScreenContainer>
      {statusMessage?.tone === 'success' && (
        <SuccessMessage message={statusMessage.text} />
      )}
      {statusMessage?.tone === 'warning' && (
        <InfoPanel tone="warning" title="Notice" message={statusMessage.text} />
      )}
      {notificationSyncError && (
        <InfoPanel
          tone="warning"
          title="Scheduler Sync Warning"
          message={notificationSyncError}
        />
      )}

      {/* Master Toggle & Permission */}
      <Card>
        <ToggleRow
          icon="bellRing"
          label="Local Alarm Reminders"
          description="Scheduled on-device so reminders work without an internet connection."
          value={notificationsEnabled}
          onValueChange={setNotificationsEnabled}
        />
        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <View style={styles.permRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
            >
              Device Permission
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[
                TYPOGRAPHY.caption,
                {
                  color:
                    notificationPermission === 'granted'
                      ? palette.primary
                      : notificationPermission === 'denied'
                        ? palette.emergency
                        : palette.textMuted,
                },
              ]}
            >
              {permissionLabel}
            </Text>
          </View>
          {notificationPermission === 'undetermined' && (
            <Button
              label="Allow"
              size="sm"
              fullWidth={false}
              onPress={() => void requestNotificationPermissions()}
            />
          )}
          {notificationPermission === 'denied' && (
            <Button
              label="Open Settings"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={() => void Linking.openSettings()}
            />
          )}
        </View>
      </Card>

      {/* Notification Categories */}
      <SectionHeader
        title="Notification Categories"
        subtitle="Choose which local reminders Safecal schedules"
      />
      <Card>
        <ToggleRow
          icon="calendar"
          label="Calendar Event Reminders"
          description="Scheduled severe weather, fire, flood, power, and medical events."
          value={notifCalendarEnabled}
          onValueChange={(v) => updateNotificationPreferences({ notifCalendarEnabled: v })}
        />
        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <ToggleRow
          icon="listChecks"
          label="Checklist Deadlines"
          description="Incomplete action checklist items with a due date."
          value={notifChecklistEnabled}
          onValueChange={(v) => updateNotificationPreferences({ notifChecklistEnabled: v })}
        />
        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <ToggleRow
          icon="packageCheck"
          label="Safety Drills & Supply Checks"
          description="Preparation events, scheduled drills, and expiring emergency supplies."
          value={notifPreparationEnabled}
          onValueChange={(v) =>
            updateNotificationPreferences({ notifPreparationEnabled: v })
          }
        />
        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <ToggleRow
          icon="alertTriangle"
          label="Incident & Recovery Reminders"
          description="Timed response actions and post-incident recovery steps."
          value={notifIncidentEnabled}
          onValueChange={(v) => updateNotificationPreferences({ notifIncidentEnabled: v })}
        />
      </Card>

      {/* Sound, Vibration & Timing */}
      <SectionHeader
        title="Sound, Vibration & Timing"
        subtitle="Applies to routine local reminders"
      />
      <Card>
        <ToggleRow
          icon="bell"
          label="Notification Sound"
          description="Play default sound on local reminders."
          value={notifSoundEnabled}
          onValueChange={(v) => updateNotificationPreferences({ notifSoundEnabled: v })}
        />
        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <ToggleRow
          icon="activity"
          label="Vibration"
          description="Vibrate on supported Android notification channels."
          value={notifVibrationEnabled}
          onValueChange={(v) => updateNotificationPreferences({ notifVibrationEnabled: v })}
        />
        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
        >
          Default Reminder Lead Time
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
        >
          Used when an event or checklist deadline does not specify custom offsets.
        </Text>
        <FilterChips
          options={REMINDER_OFFSET_OPTIONS}
          value={String(defaultReminderMin)}
          onChange={(next) =>
            updateNotificationPreferences({ defaultReminderMin: Number(next) })
          }
          scrollable={false}
        />
      </Card>

      {/* Quiet Hours */}
      <SectionHeader
        title="Quiet Hours"
        subtitle="Routine reminders shift until quiet hours end"
      />
      <Card>
        <View style={styles.qhRow}>
          <TextField
            label="Start (HH:MM)"
            value={qhStart}
            onChangeText={setQhStart}
            placeholder="22:00"
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
            containerStyle={{ flex: 1 }}
          />
          <TextField
            label="End (HH:MM)"
            value={qhEnd}
            onChangeText={setQhEnd}
            placeholder="07:00"
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
            containerStyle={{ flex: 1 }}
          />
        </View>
        {qhError && (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.emergency }]}
          >
            {qhError}
          </Text>
        )}
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
        >
          Critical alerts and active incident response reminders always bypass quiet hours.
        </Text>
        <View style={styles.qhButtons}>
          <Button
            label="Save Quiet Hours"
            size="sm"
            onPress={handleSaveQuietHours}
            style={{ flex: 1 }}
          />
          {(quietHoursStart || quietHoursEnd || qhStart || qhEnd) && (
            <Button
              label="Clear"
              variant="outline"
              size="sm"
              fullWidth={false}
              onPress={handleClearQuietHours}
            />
          )}
        </View>
      </Card>

      {/* Rolling Window & Status */}
      <Card>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
        >
          Priority Rolling Window
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.display, TABULAR_NUMS, { color: palette.primary }]}
        >
          {scheduledAlarms.length} / {IOS_LOCAL_ALARM_CAP}
        </Text>
        <ProgressBar
          value={scheduledAlarms.length}
          max={IOS_LOCAL_ALARM_CAP}
          accessibilityLabel="Used iOS local notification slots"
        />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
        >
          iOS limits pending local notifications to 64. Safecal reserves slots for active
          incidents and critical reminders first.
          {reminderPlan.dedupedCount > 0
            ? ` (${reminderPlan.dedupedCount} duplicate reminder(s) prevented.)`
            : ''}
        </Text>
      </Card>

      <InfoPanel
        tone={
          reminderPlan.status === 'disabled_in_settings' ||
          reminderPlan.status === 'permission_denied'
            ? 'warning'
            : 'info'
        }
        title="Scheduling Status"
        message={reminderPlan.explanation}
      />

      <InfoPanel
        tone="info"
        title="Official Emergency Alerts"
        message="External government warning feeds (e.g., CAP v1.2 / WEA) are not connected in this version. Keep OS Emergency Alerts enabled in your phone Settings."
      />

      <Button
        label="Send Test Alert"
        variant="secondary"
        leftIcon="bellRing"
        onPress={() => void handleTestAlert()}
      />

      <Button
        label="Cancel All Scheduled Notifications"
        variant="outline"
        leftIcon="trash"
        onPress={handleCancelAll}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: SPACE[2],
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[3],
  },
  qhRow: {
    flexDirection: 'row',
    gap: SPACE[3],
  },
  qhButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    marginTop: SPACE[2],
  },
});
