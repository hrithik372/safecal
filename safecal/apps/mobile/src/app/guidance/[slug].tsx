import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, Phone } from 'lucide-react-native';
import { getStarterPlaybookBySlug } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function GuidanceDetailScreen() {
  const { palette } = useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { region, startPlaybookIncident } = useSafecal();
  const playbook = slug ? getStarterPlaybookBySlug(slug) : undefined;

  if (!playbook) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.canvas }]}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Guidance playbook not found
        </Text>
        <Button label="Back to Library" onPress={() => router.back()} />
      </View>
    );
  }

  const activate = (mode: 'immediate' | 'scheduled') => {
    const incident = startPlaybookIncident(playbook.slug, mode);
    if (incident) {
      router.push(
        mode === 'immediate' ? `/incident/${incident.id}` : `/checklist/${incident.id}`,
      );
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
        {playbook.title}
      </Text>
      <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
        Version {playbook.version} · Reviewed {playbook.reviewDate} · Available offline
      </Text>

      <Card style={{ backgroundColor: palette.emergencySoft, borderColor: palette.emergency }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={18} color={palette.emergency} />
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.emergency }]}>
            Safety Notice
          </Text>
        </View>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>
          In life-threatening emergencies, call local emergency services ({region.emergencyNumber}) immediately.
        </Text>
      </Card>

      <View style={{ gap: SPACE[2] }}>
        <Button
          label="Activate Incident Mode Now"
          variant="emergency"
          onPress={() => activate('immediate')}
        />
        <Button
          label="Schedule as Timed Checklist"
          variant="outline"
          onPress={() => activate('scheduled')}
        />
        <Button
          label={`Call ${region.emergencyNumber}`}
          variant="secondary"
          icon={<Phone size={16} color={palette.textPrimary} />}
          onPress={() => Linking.openURL(`tel:${region.emergencyNumber}`)}
        />
      </View>

      <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
        Timed Guidance Steps ({playbook.steps.length})
      </Text>

      {playbook.steps.map((step) => (
        <Card key={step.order}>
          <View style={styles.stepHeader}>
            <PhaseBadge phase={step.phase} />
            <Text style={[TYPOGRAPHY.badge, { color: palette.textMuted }]}>
              T{step.offsetMinutes >= 0 ? `+${step.offsetMinutes}` : step.offsetMinutes}m
            </Text>
          </View>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
            {step.order}. {step.title}
          </Text>
          {step.bullets.map((b, i) => (
            <Text key={i} style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
              • {b}
            </Text>
          ))}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3], paddingBottom: SPACE[8] },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE[4] },
  stepHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
