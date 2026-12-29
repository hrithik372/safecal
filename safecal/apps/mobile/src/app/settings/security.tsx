import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { useSafecal } from '@/store/SafecalStore';
import type { DataConsistencyReport } from '@/db';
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
    syncStatus,
    runConsistencyAudit,
    repairConsistencyIssues,
    compactSyncOutbox,
    resetCorruptedDatabase,
  } = useSafecal();
  const [auditReport, setAuditReport] = useState<DataConsistencyReport | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const handleIntegrityCheck = () => {
    setActionNotice(null);
    const res = runConsistencyAudit();
    if (res) setAuditReport(res);
  };

  const confirmRepair = () => {
    Alert.alert(
      'Repair Safe Consistency Issues?',
      'This clears dangling event links and removes parentless orphan records. Valid user records are never deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Repair Now',
          onPress: () => {
            const res = repairConsistencyIssues();
            if (res) {
              setActionNotice(res.summary);
              const next = runConsistencyAudit();
              if (next) setAuditReport(next);
            }
          },
        },
      ],
    );
  };

  const handleCompactOutbox = () => {
    const res = compactSyncOutbox();
    if (res) {
      setActionNotice(
        `Outbox compacted: removed ${res.removedCount} superseded update(s), ${res.remainingCount} queued.`,
      );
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

      {actionNotice && <SuccessMessage message={actionNotice} />}

      {auditReport &&
        (auditReport.healthy ? (
          <SuccessMessage
            title="Storage Integrity & Consistency Verified"
            message={`quick_check: ${auditReport.quickCheckDetail} · Schema v${auditReport.schemaVersion} · 0 orphan records · 0 broken links · 0 duplicate phones · ${auditReport.pendingOutboxCount} queued offline ops.`}
          />
        ) : (
          <ErrorState
            title="Consistency Issues Detected"
            message={auditReport.issues.join(' ')}
            retryLabel="Repair Safe Issues"
            onRetry={confirmRepair}
          />
        ))}

      <Card style={{ gap: SPACE[2] }}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Offline Reliability & Sync Readiness
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Sync Mode: {syncStatus.toUpperCase()} — all data works offline locally with no backend connected.
        </Text>
        <Button
          label="Run Full Integrity & Consistency Audit"
          variant="secondary"
          leftIcon="shieldCheck"
          onPress={handleIntegrityCheck}
        />
        {pendingOutboxCount > 0 && (
          <Button
            label={`Compact Pending Queue (${pendingOutboxCount})`}
            variant="outline"
            leftIcon="refresh"
            onPress={handleCompactOutbox}
          />
        )}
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
