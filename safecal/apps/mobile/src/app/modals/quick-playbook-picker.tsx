import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle, ChevronRight } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function QuickPlaybookPickerModal() {
  const { palette } = useTheme();
  const { playbooks, startPlaybookIncident } = useSafecal();

  const launch = (slug: string) => {
    const incident = startPlaybookIncident(slug, 'immediate');
    if (incident) {
      router.replace(`/incident/${incident.id}`);
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
        Tap a scenario to launch high-contrast Incident Mode immediately (works offline).
      </Text>
      <View style={styles.list}>
        {playbooks.map((pb) => (
          <Pressable
            key={pb.slug}
            onPress={() => launch(pb.slug)}
            style={[
              styles.row,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <AlertTriangle size={20} color={palette.emergency} />
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                {pb.title}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                {pb.steps.length} timed steps
              </Text>
            </View>
            <ChevronRight size={20} color={palette.textMuted} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
  list: { gap: SPACE[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    padding: SPACE[4],
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    minHeight: 60,
  },
});
