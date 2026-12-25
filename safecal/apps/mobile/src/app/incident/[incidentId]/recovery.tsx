import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function IncidentRecoveryScreen() {
  const { palette } = useTheme();
  const { incidentId } = useLocalSearchParams<{ incidentId: string }>();
  const { incidents, incidentActions, addEvent } = useSafecal();

  const incident = incidents.find((i) => i.id === incidentId);
  const actions = incidentActions.filter((a) => a.incidentId === incidentId);
  const completed = actions.filter((a) => a.state === 'done').length;

  const scheduleRecoveryFollowUp = () => {
    addEvent({
      title: `Post-incident review: ${incident?.title ?? 'Safety Incident'}`,
      notes: 'Restock depleted supplies, check claim/photo documentation, and update Vault.',
      phase: 'recover',
      priority: 'high',
      startAtUtc: Date.now() + 86_400_000,
    });
    router.replace('/(tabs)/calendar');
  };

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card style={{ backgroundColor: palette.recoverySoft, borderColor: palette.recovery }}>
        <CheckCircle2 size={28} color={palette.recovery} />
        <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
          Incident Resolved
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
          {incident?.title ?? 'Emergency'} log saved offline ({completed}/{actions.length} steps
          completed).
        </Text>
      </Card>

      <PhaseBadge phase="recover" />
      <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
        Add a recovery follow-up reminder to your Emergency Calendar for kit restocking,
        safety checks, or insurance documentation.
      </Text>

      <Button label="Schedule Recovery Follow-Up" onPress={scheduleRecoveryFollowUp} />
      <Button
        label="Return to Home Dashboard"
        variant="secondary"
        onPress={() => router.replace('/(tabs)')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[5], gap: SPACE[4] },
});
