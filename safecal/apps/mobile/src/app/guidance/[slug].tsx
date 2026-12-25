import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getStarterPlaybookBySlug } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ErrorState,
  InfoPanel,
  PhaseBadge,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function GuidanceDetailScreen() {
  const { palette } = useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { region, startPlaybookIncident } = useSafecal();
  const playbook = slug ? getStarterPlaybookBySlug(slug) : undefined;

  if (!playbook) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Guidance playbook not found"
          message="Return to the Guidance library to choose an offline playbook."
          retryLabel="Back to Library"
          onRetry={() => router.back()}
        />
      </ScreenContainer>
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
    <ScreenContainer>
      <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
        {playbook.title}
      </Text>
      <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
        Version {playbook.version} · Reviewed {playbook.reviewDate} · Available offline
      </Text>

      <InfoPanel
        tone="emergency"
        title="Safety Notice"
        message={`In life-threatening emergencies, call local emergency services (${region.emergencyNumber}) immediately.`}
      />

      <View style={{ gap: SPACE[2] }}>
        <Button
          label="Activate Incident Mode Now"
          variant="emergency"
          leftIcon="alertTriangle"
          onPress={() => activate('immediate')}
        />
        <Button
          label="Schedule as Timed Checklist"
          variant="outline"
          leftIcon="calendar"
          onPress={() => activate('scheduled')}
        />
        <Button
          label={`Call ${region.emergencyNumber}`}
          variant="secondary"
          leftIcon="phone"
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
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  stepHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
