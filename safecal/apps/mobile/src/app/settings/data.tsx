import React, { useState } from 'react';
import { Text } from 'react-native';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ScreenContainer,
  SuccessMessage,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function DataExportScreen() {
  const { palette } = useTheme();
  const { exportIcs, lastExportPreview } = useSafecal();
  const [redact, setRedact] = useState(false);

  return (
    <ScreenContainer>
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
          description="Replaces specific event titles on shared calendars."
          value={redact}
          onValueChange={setRedact}
        />
        <Button
          label="Generate .ics Preview"
          leftIcon="download"
          onPress={() => exportIcs(redact)}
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
