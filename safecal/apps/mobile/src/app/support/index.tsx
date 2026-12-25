import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, Phone } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function HelpSupportScreen() {
  const { palette } = useTheme();
  const { region } = useSafecal();

  const guides = [
    { topic: 'dnd', title: 'Bypassing Do Not Disturb (iOS & Android)' },
    { topic: 'offline', title: 'How Offline Alarms & the 64-Slot Cap Work' },
    { topic: 'binder', title: 'Exporting & Printing Your Emergency Binder' },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card style={{ backgroundColor: palette.emergencySoft, borderColor: palette.emergency }}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.emergency }]}>
          Safecal cannot dispatch emergency responders
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
          In life-threatening emergencies, call local emergency services immediately.
        </Text>
        <Button
          label={`Call ${region.emergencyNumber}`}
          variant="emergency"
          icon={<Phone size={18} color="#FFFFFF" />}
          onPress={() => Linking.openURL(`tel:${region.emergencyNumber}`)}
        />
      </Card>

      <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
        Offline Self-Help Guides
      </Text>
      {guides.map((g) => (
        <Pressable
          key={g.topic}
          onPress={() => router.push(`/support/guide/${g.topic}`)}
          style={[styles.row, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary, flex: 1 }]}>
            {g.title}
          </Text>
          <ChevronRight size={20} color={palette.textMuted} />
        </Pressable>
      ))}

      <Button
        label="Legal, Disclaimers & Playbook Sources"
        variant="secondary"
        onPress={() => router.push('/support/legal')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACE[4],
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
});
