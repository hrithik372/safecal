import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { Lock, Phone } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function VaultAndSuppliesScreen() {
  const { palette } = useTheme();
  const { vault, supplies, biometricVaultLock } = useSafecal();
  const [segment, setSegment] = useState<'vault' | 'supplies'>('vault');

  return (
    <>
      <Stack.Screen options={{ title: 'Vault & Supplies' }} />
      <ScrollView
        style={{ backgroundColor: palette.canvas }}
        contentContainerStyle={styles.content}
      >
        <View style={[styles.segmented, { backgroundColor: palette.elevated }]}>
          <Pressable
            onPress={() => setSegment('vault')}
            style={[
              styles.segItem,
              { backgroundColor: segment === 'vault' ? palette.card : 'transparent' },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.caption,
                { color: segment === 'vault' ? palette.textPrimary : palette.textMuted },
              ]}
            >
              Emergency Vault
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSegment('supplies')}
            style={[
              styles.segItem,
              { backgroundColor: segment === 'supplies' ? palette.card : 'transparent' },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.caption,
                { color: segment === 'supplies' ? palette.textPrimary : palette.textMuted },
              ]}
            >
              Supplies & Expirations
            </Text>
          </Pressable>
        </View>

        {segment === 'vault' ? (
          <View style={styles.list}>
            {vault.map((entry) => (
              <Card key={entry.id}>
                <View style={styles.rowHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                      {entry.title}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {entry.subtitle}
                    </Text>
                  </View>
                  {entry.isLocked && <Lock size={16} color={palette.textMuted} />}
                </View>
                <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
                  {entry.isLocked && biometricVaultLock
                    ? 'Locked — authenticate in Security settings to view.'
                    : entry.detail}
                </Text>
                {entry.phone && (
                  <Pressable
                    onPress={() => Linking.openURL(`tel:${entry.phone}`)}
                    style={[styles.callChip, { backgroundColor: palette.primarySoft }]}
                  >
                    <Phone size={14} color={palette.primary} />
                    <Text style={[TYPOGRAPHY.badge, { color: palette.primary }]}>
                      Call {entry.phone}
                    </Text>
                  </Pressable>
                )}
              </Card>
            ))}
          </View>
        ) : (
          <View style={styles.list}>
            {supplies.map((item) => (
              <Card key={item.id}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {item.name}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.warning }]}>
                  Expires {item.expiresOn} · Reminder {item.leadTimeDays}d prior
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  Qty {item.quantity} · {item.locationNote}
                </Text>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3], paddingBottom: 150 },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: RADIUS.md },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: RADIUS.sm },
  list: { gap: SPACE[3] },
  rowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
});
