import React from 'react';
import { Linking, Text } from 'react-native';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  Button,
  InfoPanel,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export default function HelpSupportScreen() {
  const { region } = useSafecal();
  const { palette } = useTheme();

  const guides = [
    { topic: 'dnd', title: 'Bypassing Do Not Disturb (iOS & Android)' },
    { topic: 'offline', title: 'How Offline Alarms & the 64-Slot Cap Work' },
    { topic: 'binder', title: 'Exporting & Printing Your Emergency Binder' },
  ];

  return (
    <ScreenContainer>
      <InfoPanel
        tone="emergency"
        title="Safecal cannot dispatch emergency responders"
        message="In life-threatening emergencies, call local emergency services immediately."
        action={
          <Button
            label={`Call ${region.emergencyNumber}`}
            variant="emergency"
            leftIcon="phone"
            onPress={() => Linking.openURL(`tel:${region.emergencyNumber}`)}
          />
        }
      />

      <SectionHeader title="Offline Self-Help Guides" />
      {guides.map((g) => (
        <ActionListRow
          key={g.topic}
          title={g.title}
          accentColor={palette.primary}
          onPress={() => router.push(`/support/guide/${g.topic}`)}
          showChevron
        />
      ))}

      <Button
        label="Legal, Disclaimers & Playbook Sources"
        variant="secondary"
        leftIcon="info"
        onPress={() => router.push('/support/legal')}
      />
    </ScreenContainer>
  );
}
