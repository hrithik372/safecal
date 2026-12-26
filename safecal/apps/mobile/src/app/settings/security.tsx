import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ErrorState,
  InfoPanel,
  ScreenContainer,
  SuccessMessage,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TYPOGRAPHY } from '@/theme/tokens';

export default function SecuritySettingsScreen() {
  const { palette } = useTheme();
  const {
    biometricVaultLock,
    setBiometricVaultLock,
    isDbEncrypted,
    schemaVersion,
    pendingOutboxCount,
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
      'Reset Local Database?',
      'This deletes all local events, Vault entries, supplies, and incident logs on this device and restores starter defaults.',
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

  return (
    <ScreenContainer>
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

      <Card>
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
          label="Reset Local Data"
          variant="ghost"
          leftIcon="trash"
          onPress={confirmReset}
        />
      </Card>
    </ScreenContainer>
  );
}
