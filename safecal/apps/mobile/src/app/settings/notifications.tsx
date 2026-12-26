import React, { useState } from 'react';
import { Text } from 'react-native';
import { IOS_LOCAL_ALARM_CAP } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  InfoPanel,
  ProgressBar,
  ScreenContainer,
  SuccessMessage,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

export default function NotificationSettingsScreen() {
  const { palette } = useTheme();
  const { notificationsEnabled, setNotificationsEnabled, scheduledAlarms, reminderPlan } =
    useSafecal();
  const [testSent, setTestSent] = useState(false);

  return (
    <ScreenContainer>
      <Card>
        <ToggleRow
          icon="bellRing"
          label="Local Alarm Reminders"
          description="Scheduled on-device so alerts fire even when offline."
          value={notificationsEnabled}
          onValueChange={setNotificationsEnabled}
        />
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Priority Rolling Window
        </Text>
        <Text style={[TYPOGRAPHY.display, TABULAR_NUMS, { color: palette.primary }]}>
          {scheduledAlarms.length} / {IOS_LOCAL_ALARM_CAP}
        </Text>
        <ProgressBar
          value={scheduledAlarms.length}
          max={IOS_LOCAL_ALARM_CAP}
          accessibilityLabel="Used iOS local notification slots"
        />
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          iOS limits pending local notifications to 64. Safecal automatically reserves
          slots for active incidents and critical alarms first.
        </Text>
      </Card>

      <InfoPanel
        tone={reminderPlan.status === 'disabled_in_settings' ? 'warning' : 'info'}
        title="Scheduling Status"
        message={reminderPlan.explanation}
      />

      {testSent && (
        <SuccessMessage message="Test alert preview triggered (native OS sound requires dev build with expo-notifications)." />
      )}

      <Button
        label={testSent ? 'Send Another Test Alert' : 'Send Test Alert'}
        variant="secondary"
        leftIcon="bellRing"
        onPress={() => setTestSent(true)}
      />
    </ScreenContainer>
  );
}
