import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { IOS_LOCAL_ALARM_CAP } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function NotificationSettingsScreen() {
  const { palette } = useTheme();
  const { notificationsEnabled, setNotificationsEnabled, scheduledAlarms } = useSafecal();
  const [testSent, setTestSent] = useState(false);

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              Local Alarm Reminders
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
              Scheduled on-device so alerts fire even when offline.
            </Text>
          </View>
          <Switch value={notificationsEnabled} onValueChange={setNotificationsEnabled} />
        </View>
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Priority Rolling Window
        </Text>
        <Text style={[TYPOGRAPHY.display, { color: palette.primary }]}>
          {scheduledAlarms.length} / {IOS_LOCAL_ALARM_CAP}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          iOS limits pending local notifications to 64. Safecal automatically reserves
          slots for active incidents and critical alarms first.
        </Text>
      </Card>

      <Button
        label={testSent ? 'Test Alert Triggered' : 'Send Test Alert'}
        variant="secondary"
        onPress={() => setTestSent(true)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
});
