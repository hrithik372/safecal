import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { confirmAndCall } from '@/features/contacts/callHelper';
import {
  ActionListRow,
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
  const params = useLocalSearchParams<{ segment?: string }>();
  const { vault, contacts, supplies, biometricVaultLock } = useSafecal();
  const [segment, setSegment] = useState<'vault' | 'supplies'>(
    params.segment === 'supplies' ? 'supplies' : 'vault',
  );

  useEffect(() => {
    if (params.segment === 'supplies' || params.segment === 'vault') {
      setSegment(params.segment);
    }
  }, [params.segment]);

  const nonContactVault = vault.filter((v) => v.kind !== 'contact');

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
          <View style={styles.list}>
            <ActionListRow
              title="Emergency Binder & Export (PDF / .ics)"
              subtitle="Review, select sections, and share your household packet offline"
              accentColor={palette.primary}
              onPress={() => router.push('/binder')}
              showChevron
            />
            <ActionListRow
              title={`Emergency Contacts (${contacts.length})`}
              subtitle="Personal contacts, favourites & official emergency services directory"
              accentColor={palette.primary}
              onPress={() => router.push('/contacts')}
              showChevron
            />
            {nonContactVault.length === 0 ? (
              <EmptyState
                icon="shield"
                title="No shut-offs or medical cards yet"
                message="Save rally points, utility shut-offs, and medical notes for offline access."
              />
            ) : (
              nonContactVault.map((entry) => (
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
                      onPress={() => confirmAndCall(entry.title, entry.phone!)}
                    />
                  )}
                </Card>
              ))
            )}
          </View>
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
