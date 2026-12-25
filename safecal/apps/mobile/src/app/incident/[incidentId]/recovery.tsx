import React from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  PhaseBadge,
  ScreenContainer,
  SuccessMessage,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TYPOGRAPHY } from '@/theme/tokens';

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
    <ScreenContainer>
      <SuccessMessage
        title="Incident Resolved"
        message={`${incident?.title ?? 'Emergency'} log saved offline (${completed}/${actions.length} steps completed).`}
      />

      <PhaseBadge phase="recover" />
      <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
        Add a recovery follow-up reminder to your Emergency Calendar for kit restocking,
        safety checks, or insurance documentation.
      </Text>

      <Button
        label="Schedule Recovery Follow-Up"
        leftIcon="calendar"
        onPress={scheduleRecoveryFollowUp}
      />
      <Button
        label="Return to Home Dashboard"
        variant="secondary"
        onPress={() => router.replace('/(tabs)')}
      />
    </ScreenContainer>
  );
}
