import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import {
  AppIcon,
  Button,
  Card,
  EmptyState,
  ScreenContainer,
  SegmentedControl,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

export default function VaultAndSuppliesScreen() {
  const { palette } = useTheme();
  const { vault, supplies, biometricVaultLock } = useSafecal();
  const [segment, setSegment] = useState<'vault' | 'supplies'>('vault');

  return (
    <>
      <Stack.Screen options={{ title: 'Vault & Supplies' }} />
      <ScreenContainer bottomPadding={156}>
        <SegmentedControl
          options={[
            { id: 'vault', label: 'Emergency Vault' },
            { id: 'supplies', label: 'Supplies & Expirations' },
          ]}
          value={segment}
          onChange={setSegment}
        />

        {segment === 'vault' ? (
          vault.length === 0 ? (
            <EmptyState
              icon="shield"
              title="Your Vault is empty"
              message="Add emergency contacts, rally points, and utility shut-off guides for instant offline access."
            />
          ) : (
            <View style={styles.list}>
              {vault.map((entry) => (
                <Card key={entry.id}>
                  <View style={styles.rowHeader}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                      >
                        {entry.title}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE}
                        style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
                      >
                        {entry.subtitle}
                      </Text>
                    </View>
                    {entry.isLocked && (
                      <AppIcon name="lock" color={palette.textMuted} size="sm" />
                    )}
                  </View>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}
                  >
                    {entry.isLocked && biometricVaultLock
                      ? 'Locked — authenticate in Security settings to view.'
                      : entry.detail}
                  </Text>
                  {entry.phone && (
                    <Button
                      label={`Call ${entry.phone}`}
                      variant="outline"
                      size="sm"
                      fullWidth={false}
                      leftIcon="phone"
                      onPress={() => Linking.openURL(`tel:${entry.phone}`)}
                    />
                  )}
                </Card>
              ))}
            </View>
          )
        ) : supplies.length === 0 ? (
          <EmptyState
            icon="clock"
            title="No supplies tracked yet"
            message="Track water, batteries, medications, and extinguishers so Safecal warns you before expiry."
          />
        ) : (
          <View style={styles.list}>
            {supplies.map((item) => (
              <Card key={item.id} accentColor={palette.warning}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
                >
                  {item.name}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.warning }]}
                >
                  Expires {item.expiresOn} · Reminder {item.leadTimeDays}d prior
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
                >
                  Qty {item.quantity} · {item.locationNote}
                </Text>
              </Card>
            ))}
          </View>
        )}
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE[3] },
  rowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE[2] },
});
