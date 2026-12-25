import React from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  PhaseBadge,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TYPOGRAPHY } from '@/theme/tokens';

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
    <ScreenContainer>
      <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
        Tap a scenario to launch high-contrast Incident Mode immediately (works offline).
      </Text>
      {playbooks.map((pb) => (
        <ActionListRow
          key={pb.slug}
          title={pb.title}
          subtitle={`${pb.steps.length} timed steps · Offline`}
          accentColor={palette.emergency}
          onPress={() => launch(pb.slug)}
          trailing={<PhaseBadge phase={pb.steps[0]?.phase ?? 'respond'} />}
          showChevron
        />
      ))}
    </ScreenContainer>
  );
}
