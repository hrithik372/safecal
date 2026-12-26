import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Phase, Priority } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  FilterChips,
  ScreenContainer,
  TextField,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function EventEditorModal() {
  const { palette } = useTheme();
  const { addEvent } = useSafecal();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [phase, setPhase] = useState<Phase>('prepare');
  const [priority, setPriority] = useState<Priority>('high');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!title.trim()) {
      setError('Enter a short title for this safety action.');
      return;
    }
    const id = addEvent({
      title,
      notes,
      phase,
      priority,
      startAtUtc: Date.now() + 86_400_000,
    });
    if (!id) {
      setError('Could not save event to local storage. Please try again.');
      return;
    }
    router.back();
  };

  return (
    <ScreenContainer keyboardAware>
      <Card style={{ gap: SPACE[4] }}>
        <TextField
          label="Title"
          required
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setError(null);
          }}
          placeholder="e.g., Check garage fire extinguisher"
          errorText={error}
        />

        <View style={{ gap: SPACE[2] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Phase</Text>
          <FilterChips
            scrollable={false}
            value={phase}
            onChange={setPhase}
            options={[
              { id: 'prepare', label: 'Prepare' },
              { id: 'respond', label: 'Respond' },
              { id: 'recover', label: 'Recover' },
              { id: 'expire', label: 'Expire' },
            ]}
          />
        </View>

        <View style={{ gap: SPACE[2] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Priority</Text>
          <FilterChips
            scrollable={false}
            value={priority}
            onChange={setPriority}
            options={[
              { id: 'critical', label: 'Critical' },
              { id: 'high', label: 'High' },
              { id: 'normal', label: 'Normal' },
            ]}
          />
        </View>

        <TextField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional location or instructions"
          multiline
          helperText="Saved offline on this device."
        />
      </Card>

      <Button label="Save to Calendar" onPress={save} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACE[2] },
});
