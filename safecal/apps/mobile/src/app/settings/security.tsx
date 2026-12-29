import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ErrorState,
  InfoPanel,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function SecuritySettingsScreen() {
  const { palette } = useTheme();
  const {
    biometricVaultLock,
    setBiometricVaultLock,
    isDbEncrypted,
    schemaVersion,
    pendingOutboxCount,
    notificationPermission,
    requestNotificationPermissions,
    runDatabaseIntegrityCheck,
    resetCorruptedDatabase,
  } = useSafecal();
  const [checkResult, setCheckResult] = useState<{ ok: boolean; detail: string } | null>(
    null,
  );

  const handleIntegrityCheck = () => {
    const res = runDatabaseIntegrityCheck();
    if (res) {
      setCheckResult({ ok: res.ok, detail: `${res.detail} (schema v${res.schemaVersion})` });
    }
  };

  const confirmReset = () => {
    Alert.alert(
      'Reset All Local Data?',
      'This deletes all local events, Vault entries, supplies, contacts, household members, checklists, and incident logs on this device and restores starter defaults.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset & Reseed',
          style: 'destructive',
          onPress: () => void resetCorruptedDatabase(),
        },
      ],
    );
  };

  const permColor =
    notificationPermission === 'granted'
      ? palette.primary
      : notificationPermission === 'denied'
        ? palette.emergency
        : palette.textMuted;

  return (
    <ScreenContainer>
      <SectionHeader title="Privacy & App Permissions" />
      <Card style={{ gap: SPACE[2] }}>
        <View style={styles.permRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              Notifications
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: permColor }]}>
              Status: {notificationPermission.toUpperCase()} — requested only when scheduling local reminders.
            </Text>
          </View>
          {notificationPermission === 'undetermined' && (
            <Button
              label="Allow"
              size="sm"
              fullWidth={false}
              onPress={() => void requestNotificationPermissions()}
            />
          )}
          {notificationPermission === 'denied' && (
            <Button
              label="OS Settings"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={() => void Linking.openSettings()}
            />
          )}
        </View>

        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Location (GPS)
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Not requested. Safecal never collects precise location without explicit permission — emergency regions are manually selected.
        </Text>

        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Camera, Photos, Microphone & Device Contacts
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Not requested. Avatars use offline icon presets and contacts are entered manually.
        </Text>
      </Card>

      <SectionHeader title="Vault & Local Encryption" />
      <Card>
        <ToggleRow
          icon="lock"
          label="Lock Medical & Policy Vault Cards"
          description="Keeps emergency contacts & shut-offs accessible immediately in crises."
          value={biometricVaultLock}
          onValueChange={setBiometricVaultLock}
        />
      </Card>

      <InfoPanel
        tone={isDbEncrypted ? 'safety' : 'warning'}
        title={
          isDbEncrypted
            ? 'SQLCipher Encryption Active'
            : 'SQLCipher Native Binary Pending Dev Build'
        }
        message={
          isDbEncrypted
            ? `Database encrypted at rest via op-sqlite + SQLCipher (schema v${schemaVersion}, ${pendingOutboxCount} queued ops). Key stored in device Keychain/Keystore.`
            : `Schema v${schemaVersion} persisted locally (${pendingOutboxCount} queued ops). Build with Expo prebuild to activate native SQLCipher encryption.`
        }
      />

      {checkResult &&
        (checkResult.ok ? (
          <SuccessMessage
            title="Database Integrity Verified"
            message={`PRAGMA quick_check returned: ${checkResult.detail}`}
          />
        ) : (
          <ErrorState
            title="Integrity Check Failed"
            message={`Result: ${checkResult.detail}`}
            retryLabel="Reset Local Database"
            onRetry={confirmReset}
          />
        ))}

      <Card style={{ gap: SPACE[2] }}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Maintenance & Recovery
        </Text>
        <Button
          label="Run Database Integrity Check"
          variant="secondary"
          leftIcon="shieldCheck"
          onPress={handleIntegrityCheck}
        />
        <Button
          label="Reset All Local Data"
          variant="ghost"
          leftIcon="trash"
          onPress={confirmReset}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: SPACE[1],
  },
});
