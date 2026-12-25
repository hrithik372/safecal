import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function SecuritySettingsScreen() {
  const { palette } = useTheme();
  const { biometricVaultLock, setBiometricVaultLock } = useSafecal();

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              Lock Medical & Policy Vault Cards
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
              Keeps emergency contacts & shut-offs accessible immediately in crises.
            </Text>
          </View>
          <Switch value={biometricVaultLock} onValueChange={setBiometricVaultLock} />
        </View>
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Encryption Model (MVP)
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Local database contract uses SQLCipher (AES-256) with keys stored in iOS
          Keychain / Android Keystore. Zero ad or tracking SDKs are bundled.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
});
