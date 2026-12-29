import React from 'react';
import { Text } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { confirmAndCall } from '@/features/contacts/callHelper';
import {
  ActionListRow,
  Button,
  Card,
  InfoPanel,
  OfflinePill,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function HelpSupportScreen() {
  const { region, schemaVersion, isDbEncrypted } = useSafecal();
  const { palette } = useTheme();
  const appVersion = Constants.expoConfig?.version ?? '0.1.0';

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
            label={region.verified ? `Call ${region.emergencyNumber}` : 'Open Emergency Directory'}
            variant="emergency"
            leftIcon="phone"
            onPress={() => {
              if (region.verified) {
                confirmAndCall(`${region.label} Emergency Services`, region.emergencyNumber, true);
              } else {
                router.push('/contacts');
              }
            }}
          />
        }
      />

      <SectionHeader title="About Safecal" />
      <Card style={{ gap: SPACE[2] }}>
        <OfflinePill label="Offline-First Local App" />
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Safecal v{appVersion}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Database Schema v{schemaVersion} · Encryption:{' '}
          {isDbEncrypted ? 'SQLCipher active' : 'Pending Expo Dev Build'}
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          Organize emergency calendar guidance, action checklists, contacts, incidents, and printable binders completely offline on your device. No cloud backend or automatic location tracking is active.
        </Text>
      </Card>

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
