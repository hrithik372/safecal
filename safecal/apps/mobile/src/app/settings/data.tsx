import React, { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { validateSafecalBackup } from '@/db';
import {
  exportAndShareIcsFile,
  exportAndShareJsonFile,
} from '@/services/binderExport';
import {
  ActionListRow,
  Button,
  Card,
  ErrorState,
  InfoPanel,
  LoadingIndicator,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  TextField,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

type DeletableCategory =
  | 'events'
  | 'incidents'
  | 'supplies'
  | 'vault'
  | 'contacts'
  | 'notifications'
  | 'household_members'
  | 'checklists';

const DELETE_OPTIONS: ReadonlyArray<{
  id: DeletableCategory;
  label: string;
  desc: string;
}> = [
  { id: 'events', label: 'Calendar Events', desc: 'Clears all saved emergency events.' },
  { id: 'incidents', label: 'Incident History & Logs', desc: 'Clears active and resolved incidents.' },
  { id: 'checklists', label: 'Action Checklists', desc: 'Clears all checklists and tasks.' },
  { id: 'supplies', label: 'Supplies Inventory', desc: 'Clears all tracked emergency supplies.' },
  { id: 'contacts', label: 'Personal Contacts', desc: 'Clears saved personal emergency contacts.' },
  { id: 'vault', label: 'Vault Entries (Non-Contact)', desc: 'Clears rally points, shut-offs, medical & policy cards.' },
  { id: 'household_members', label: 'Household Members', desc: 'Clears household member profiles.' },
  { id: 'notifications', label: 'Notification History', desc: 'Clears local reminder inbox history.' },
];

export default function DataExportScreen() {
  const { palette } = useTheme();
  const {
    exportIcs,
    lastExportPreview,
    events,
    createLocalBackupJson,
    restoreLocalBackupJson,
    clearLocalDataCategory,
    resetCorruptedDatabase,
  } = useSafecal();

  const [redact, setRedact] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [backupPreview, setBackupPreview] = useState<string | null>(null);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const runShareIcs = async () => {
    setBusyLabel('Preparing .ics calendar file...');
    setFeedback(null);
    const payload = exportIcs(redact);
    const res = await exportAndShareIcsFile({
      icsContent: payload,
      fileName: `safecal-emergency-calendar-${new Date().toISOString().slice(0, 10)}.ics`,
      share: true,
    });
    setBusyLabel(null);
    setFeedback({ tone: res.ok ? 'success' : 'error', message: res.message });
  };

  const confirmShareIcs = () => {
    if (!redact && events.length > 0) {
      Alert.alert(
        'Privacy Notice',
        'Unmasked event titles and notes will be included inside the .ics file. Enable "Mask sensitive titles" if sharing broadly.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Export & Share .ics', onPress: () => void runShareIcs() },
        ],
      );
      return;
    }
    void runShareIcs();
  };

  const handleGenerateBackup = async (share: boolean) => {
    setBusyLabel('Creating local JSON backup...');
    setFeedback(null);
    const created = createLocalBackupJson();
    if (!created.ok) {
      setBusyLabel(null);
      setFeedback({ tone: 'error', message: created.error });
      return;
    }
    setBackupPreview(created.json);
    if (!share) {
      setBusyLabel(null);
      setFeedback({
        tone: 'success',
        message: `Backup ready (${created.counts.events} events, ${created.counts.incidents} incidents, ${created.counts.vaultEntries} vault entries, ${created.counts.checklists} checklists).`,
      });
      return;
    }
    const res = await exportAndShareJsonFile({
      jsonContent: created.json,
      fileName: `safecal-local-backup-${new Date().toISOString().slice(0, 10)}.json`,
      share: true,
    });
    setBusyLabel(null);
    setFeedback({ tone: res.ok ? 'success' : 'error', message: res.message });
  };

  const confirmShareBackup = () => {
    Alert.alert(
      'Privacy Warning: Full Local Backup',
      'The JSON backup contains ALL local Safecal records in readable plaintext (profile, contacts, medical notes, incidents, checklists, and events). Only store or share it securely.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Create & Share Backup', onPress: () => void handleGenerateBackup(true) },
      ],
    );
  };

  const handleValidateAndRestore = () => {
    const check = validateSafecalBackup(restoreText);
    if (!check.ok) {
      setRestoreError(check.error);
      return;
    }
    setRestoreError(null);
    Alert.alert(
      'Restore Validated Backup?',
      `This will replace current local data with:\n• ${check.counts.events} calendar events\n• ${check.counts.incidents} incidents\n• ${check.counts.vaultEntries} vault/contact entries\n• ${check.counts.checklists} checklists (${check.counts.checklistTasks} tasks)\n• ${check.counts.supplies} supplies\n• ${check.counts.householdMembers} household members\n\nIf an error occurs, your existing data stays intact.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore Now',
          style: 'destructive',
          onPress: () => {
            const res = restoreLocalBackupJson(restoreText);
            if (!res.ok) {
              setRestoreError(res.error);
              return;
            }
            setShowRestoreModal(false);
            setRestoreText('');
            setFeedback({
              tone: 'success',
              message: `Backup restored offline (${res.counts.events} events, ${res.counts.vaultEntries} vault entries, ${res.counts.incidents} incidents).`,
            });
          },
        },
      ],
    );
  };

  const confirmDeleteCategory = (cat: (typeof DELETE_OPTIONS)[number]) => {
    Alert.alert(
      `Clear ${cat.label}?`,
      `${cat.desc} This cannot be undone unless you have a local backup.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Data',
          style: 'destructive',
          onPress: () => {
            const res = clearLocalDataCategory(cat.id);
            setFeedback(
              res.ok
                ? { tone: 'success', message: `${cat.label} cleared locally.` }
                : { tone: 'error', message: res.error },
            );
          },
        },
      ],
    );
  };

  const confirmResetAll = () => {
    Alert.alert(
      'Erase All Local App Data?',
      'This permanently deletes all local events, contacts, household members, medical notes, incidents, checklists, supplies, and preferences on this device, then restores clean starter defaults.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Erase Everything',
          style: 'destructive',
          onPress: () => {
            void resetCorruptedDatabase().then(() => {
              setBackupPreview(null);
              setFeedback({
                tone: 'success',
                message: 'All local data erased and starter defaults restored.',
              });
            });
          },
        },
      ],
    );
  };

  return (
    <ScreenContainer>
      <ActionListRow
        title="Emergency Binder (PDF & Sharing)"
        subtitle="Contacts, household details, medical notes (opt-in), plans & documents"
        accentColor={palette.primary}
        onPress={() => router.push('/binder')}
        showChevron
      />

      <InfoPanel
        tone="info"
        message="All exports, backups, and restores run locally offline. No cloud backup or server sync is connected in this build."
      />

      {busyLabel && (
        <Card>
          <LoadingIndicator label={busyLabel} />
        </Card>
      )}
      {feedback?.tone === 'success' && <SuccessMessage message={feedback.message} />}
      {feedback?.tone === 'error' && (
        <ErrorState
          title="Operation Failed"
          message={feedback.message}
          retryLabel="Dismiss"
          onRetry={() => setFeedback(null)}
        />
      )}

      {/* Calendar Export (.ics) */}
      <SectionHeader title="Calendar Export (.ics)" />
      <Card style={{ gap: SPACE[3] }}>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Generates an RFC 5545 file compatible with Apple Calendar, Google Calendar, and Outlook.
        </Text>
        <ToggleRow
          label="Mask sensitive titles"
          description="Replaces specific event titles & notes on shared calendars."
          value={redact}
          onValueChange={setRedact}
        />
        <Button
          label="Generate .ics Preview"
          variant="outline"
          onPress={() => exportIcs(redact)}
        />
        <Button
          label="Export & Share .ics File"
          leftIcon="download"
          disabled={busyLabel !== null}
          onPress={confirmShareIcs}
        />
      </Card>

      {lastExportPreview && (
        <Card>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary, fontFamily: 'monospace' }]}>
            {lastExportPreview.slice(0, 500)}
            {lastExportPreview.length > 500 ? '\n…' : ''}
          </Text>
        </Card>
      )}

      {/* Local Backup & Restore */}
      <SectionHeader title="Local Backup & Restore (.json)" />
      <Card style={{ gap: SPACE[3] }}>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Exports a validated snapshot of your personal Safecal data in readable JSON. Restores are atomic — invalid backups are rejected without altering existing data.
        </Text>
        <Button
          label="Preview Local Backup JSON"
          variant="outline"
          disabled={busyLabel !== null}
          onPress={() => void handleGenerateBackup(false)}
        />
        <Button
          label="Export & Share Local Backup"
          variant="secondary"
          leftIcon="download"
          disabled={busyLabel !== null}
          onPress={confirmShareBackup}
        />
        <Button
          label="Restore from Backup JSON"
          variant="secondary"
          leftIcon="rotateCcw"
          disabled={busyLabel !== null}
          onPress={() => {
            setRestoreError(null);
            setShowRestoreModal(true);
          }}
        />
      </Card>

      {backupPreview && (
        <Card>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            Backup Preview ({backupPreview.length} bytes)
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary, fontFamily: 'monospace' }]}>
            {backupPreview.slice(0, 450)}
            {backupPreview.length > 450 ? '\n…' : ''}
          </Text>
        </Card>
      )}

      {/* Selective & Full Data Deletion */}
      <SectionHeader title="Data Deletion" />
      <InfoPanel
        tone="warning"
        message="Deleted data cannot be recovered without a local backup."
      />
      <View style={{ gap: SPACE[2] }}>
        {DELETE_OPTIONS.map((opt) => (
          <ActionListRow
            key={opt.id}
            title={`Clear ${opt.label}`}
            subtitle={opt.desc}
            accentColor={palette.warning}
            onPress={() => confirmDeleteCategory(opt)}
            showChevron
          />
        ))}
      </View>

      <Button
        label="Erase All Local App Data"
        variant="emergency"
        leftIcon="trash"
        onPress={confirmResetAll}
      />

      {/* Restore Backup Modal */}
      <Modal
        visible={showRestoreModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRestoreModal(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: 'rgba(0,0,0,0.6)' }]}>
          <View
            style={[
              styles.sheet,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <ScrollView contentContainerStyle={{ gap: SPACE[3] }} keyboardShouldPersistTaps="handled">
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                Restore Local Backup
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                Paste a Safecal JSON backup below. It will be validated strictly before replacing any local data.
              </Text>
              {restoreError && (
                <ErrorState title="Backup Rejected" message={restoreError} />
              )}
              <TextField
                label="Backup JSON"
                value={restoreText}
                onChangeText={(t) => {
                  setRestoreText(t);
                  setRestoreError(null);
                }}
                placeholder='{"format": "safecal-local-backup", ...}'
                multiline
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button label="Validate & Restore" onPress={handleValidateAndRestore} />
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setShowRestoreModal(false)}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACE[5],
    gap: SPACE[3],
    maxHeight: '88%',
  },
});
