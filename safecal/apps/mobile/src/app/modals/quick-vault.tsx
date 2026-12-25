import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function QuickVaultModal() {
  const { palette } = useTheme();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const { vault, region } = useSafecal();

  const entries = kind
    ? vault.filter((v) => v.kind === kind)
    : vault.filter((v) => v.kind === 'contact' || v.kind === 'rally_point' || v.kind === 'utility');

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Pressable
        onPress={() => Linking.openURL(`tel:${region.emergencyNumber}`)}
        style={[styles.emergencyRow, { backgroundColor: palette.emergencyCall }]}
      >
        <Phone size={18} color="#FFFFFF" />
        <Text style={[TYPOGRAPHY.button, { color: '#FFFFFF' }]}>
          Call Local Emergency ({region.emergencyNumber})
        </Text>
      </Pressable>

      {entries.map((entry) => (
        <Card key={entry.id}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
            {entry.title}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            {entry.subtitle}
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
            {entry.detail}
          </Text>
          {entry.phone && (
            <Pressable onPress={() => Linking.openURL(`tel:${entry.phone}`)}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.primary }]}>
                Tap to call {entry.phone}
              </Text>
            </Pressable>
          )}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
  emergencyRow: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
