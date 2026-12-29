import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { router } from 'expo-router';
import { useSafecal } from '@/store/SafecalStore';
import { exportAndShareIcsFile } from '@/services/binderExport';
import {
  ActionListRow,
  Button,
  Card,
  ErrorState,
  InfoPanel,
  LoadingIndicator,
  ScreenContainer,
  SuccessMessage,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function DataExportScreen() {
  const { palette } = useTheme();
  const { exportIcs, lastExportPreview, events } = useSafecal();
  const [redact, setRedact] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const runShareIcs = async () => {
    setSharing(true);
    setShareFeedback(null);
    const payload = exportIcs(redact);
    const res = await exportAndShareIcsFile({
      icsContent: payload,
      fileName: `safecal-emergency-calendar-${new Date().toISOString().slice(0, 10)}.ics`,
      share: true,
    });
    setSharing(false);
    setShareFeedback({
      tone: res.ok ? 'success' : 'error',
      message: res.message,
    });
  };

  const confirmShareIcs = () => {
    if (!redact && events.length > 0) {
      Alert.alert(
        'Privacy Notice',
        'Unmasked event titles and notes will be included inside the .ics file. Enable "Mask sensitive titles" if sharing publicly.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Export & Share .ics', onPress: () => void runShareIcs() },
        ],
      );
      return;
    }
    void runShareIcs();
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
        message="All exports are generated locally offline. Safecal never uploads private records to any server."
      />

      {sharing && (
        <Card>
          <LoadingIndicator label="Preparing .ics file for share sheet..." />
        </Card>
      )}
      {shareFeedback?.tone === 'success' && <SuccessMessage message={shareFeedback.message} />}
      {shareFeedback?.tone === 'error' && (
        <ErrorState
          title="Export Error"
          message={shareFeedback.message}
          retryLabel="Dismiss"
          onRetry={() => setShareFeedback(null)}
        />
      )}

      <Card style={{ gap: SPACE[3] }}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          One-Way Calendar Export (.ics)
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Generates an RFC 5545 file compatible with Apple Calendar, Google Calendar, and
          Outlook.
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
          label={sharing ? 'Preparing...' : 'Export & Share .ics File'}
          leftIcon="download"
          disabled={sharing}
          onPress={confirmShareIcs}
        />
      </Card>

      {lastExportPreview && (
        <>
          <SuccessMessage
            title="RFC 5545 Payload Ready"
            message={`Generated ${lastExportPreview.length} bytes offline.`}
          />
          <Card>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary, fontFamily: 'monospace' }]}>
              {lastExportPreview.slice(0, 650)}
              {lastExportPreview.length > 650 ? '\n…' : ''}
            </Text>
          </Card>
        </>
      )}
    </ScreenContainer>
  );
}
