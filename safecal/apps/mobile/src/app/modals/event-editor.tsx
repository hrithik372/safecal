import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import type { Phase, Priority } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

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
    addEvent({
      title,
      notes,
      phase,
      priority,
      startAtUtc: Date.now() + 86_400_000,
    });
    router.back();
  };

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Title</Text>
        <TextInput
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setError(null);
          }}
          placeholder="e.g., Check garage fire extinguisher"
          placeholderTextColor={palette.textMuted}
          style={[
            styles.input,
            {
              color: palette.textPrimary,
              borderColor: error ? palette.emergency : palette.borderStrong,
              backgroundColor: palette.input,
            },
          ]}
        />
        {error && (
          <Text style={[TYPOGRAPHY.caption, { color: palette.emergency }]}>{error}</Text>
        )}

        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Phase</Text>
        <View style={styles.row}>
          {(['prepare', 'respond', 'recover', 'expire'] as const).map((p) => (
            <Pressable
              key={p}
              onPress={() => setPhase(p)}
              style={[
                styles.chip,
                {
                  backgroundColor: phase === p ? palette.primary : palette.elevated,
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.badge,
                  { color: phase === p ? palette.onPrimary : palette.textPrimary },
                ]}
              >
                {p}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Priority</Text>
        <View style={styles.row}>
          {(['critical', 'high', 'normal'] as const).map((p) => (
            <Pressable
              key={p}
              onPress={() => setPriority(p)}
              style={[
                styles.chip,
                {
                  backgroundColor: priority === p ? palette.primary : palette.elevated,
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.badge,
                  { color: priority === p ? palette.onPrimary : palette.textPrimary },
                ]}
              >
                {p}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Notes</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional location or instructions"
          placeholderTextColor={palette.textMuted}
          multiline
          style={[
            styles.input,
            {
              height: 88,
              paddingTop: SPACE[3],
              textAlignVertical: 'top',
              color: palette.textPrimary,
              borderColor: palette.borderStrong,
              backgroundColor: palette.input,
            },
          ]}
        />
      </Card>

      <Button label="Save to Calendar" onPress={save} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[4] },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE[3],
    fontSize: 15,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2] },
  chip: { paddingHorizontal: SPACE[3], paddingVertical: 8, borderRadius: RADIUS.full },
});
