import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function LegalSourcesScreen() {
  const { palette } = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Non-Replacement Safety Disclaimer
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
          Safecal is a personal preparedness calendar and checklist tool. It does not
          replace official emergency dispatch, medical advice, or government alert systems.
        </Text>
      </Card>
      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Starter Playbook Provenance
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
          Playbook outlines reflect general public household preparedness guidance (e.g.,
          Ready.gov, Red Cross, CDC consumer advisories). Review date: 2026-12-25.
        </Text>
      </Card>
      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Privacy Commitment
        </Text>
        <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
          No advertising SDKs or third-party trackers. All Vault records remain local in
          Guest Mode.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
});
