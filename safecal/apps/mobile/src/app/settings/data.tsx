import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function DataExportScreen() {
  const { palette } = useTheme();
  const { exportIcs, lastExportPreview } = useSafecal();
  const [redact, setRedact] = useState(false);

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          One-Way Calendar Export (.ics)
        </Text>
        <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
          Generates an RFC 5545 file compatible with Apple Calendar, Google Calendar, and
          Outlook.
        </Text>
        <View style={styles.row}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary, flex: 1 }]}>
            Mask sensitive event titles on shared calendars
          </Text>
          <Switch value={redact} onValueChange={setRedact} />
        </View>
        <Button label="Generate .ics Preview" onPress={() => exportIcs(redact)} />
      </Card>

      {lastExportPreview && (
        <Card>
          <Text style={[TYPOGRAPHY.badge, { color: palette.success }]}>
            GENERATED RFC 5545 PAYLOAD ({lastExportPreview.length} BYTES)
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary, fontFamily: 'monospace' }]}>
            {lastExportPreview.slice(0, 650)}
            {lastExportPreview.length > 650 ? '\n…' : ''}
          </Text>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
});
