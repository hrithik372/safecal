import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

const GUIDE_CONTENT: Record<string, { title: string; bullets: string[] }> = {
  dnd: {
    title: 'Bypassing Do Not Disturb',
    bullets: [
      'On iOS: Settings → Focus → allow Safecal under Allowed Apps / Time Sensitive.',
      'On Android: Settings → Apps → Safecal → Notifications → enable high-priority alarm channels.',
      'Run the Send Test Alert button in Alert Settings to verify sound and vibration.',
    ],
  },
  offline: {
    title: 'Offline Alarms & the 64-Slot Cap',
    bullets: [
      'Safecal schedules alarms locally on your phone so they fire without internet.',
      'iOS limits pending local notifications to 64 per app.',
      'Safecal ranks active incidents and critical checks first whenever reconciling alarms.',
    ],
  },
  binder: {
    title: 'Exporting & Printing Your Emergency Binder',
    bullets: [
      'Open Settings → Data & Exports to generate an RFC 5545 .ics calendar snapshot.',
      'Toggle title masking if importing onto a shared work or family calendar.',
      'Keep one printed contact & shut-off copy with your physical go-bag.',
    ],
  },
};

export default function OfflineGuideScreen() {
  const { palette } = useTheme();
  const { topic } = useLocalSearchParams<{ topic: string }>();
  const guide = (topic && GUIDE_CONTENT[topic]) || GUIDE_CONTENT['offline']!;

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
        {guide.title}
      </Text>
      <Card>
        {guide.bullets.map((b, i) => (
          <Text key={i} style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
            • {b}
          </Text>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
});
