import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { type EventCategory, type Priority } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  Button,
  Card,
  ErrorState,
  FilterChips,
  InfoPanel,
  PhaseBadge,
  ScreenContainer,
  SegmentedControl,
  TextField,
  type ChipOption,
} from '@/components/ui';
import { EVENT_CATEGORIES } from '@/features/calendar/categories';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

type PickerMode = 'scenarios' | 'custom';

const SEVERITY_OPTIONS: readonly ChipOption<Priority>[] = [
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'normal', label: 'Normal' },
];

const START_OFFSET_OPTIONS: readonly ChipOption<string>[] = [
  { id: '0', label: 'Now' },
  { id: '15', label: '15m ago' },
  { id: '30', label: '30m ago' },
  { id: '60', label: '1h ago' },
  { id: 'custom', label: 'Exact time' },
];

function formatLocalDateTimeInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseLocalDateTimeInput(raw: string): number | null {
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const d = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day ||
    d.getHours() !== hour ||
    d.getMinutes() !== minute
  ) {
    return null;
  }
  return d.getTime();
}

export default function QuickPlaybookPickerModal() {
  const { palette } = useTheme();
  const params = useLocalSearchParams<{
    title?: string;
    category?: string;
    eventId?: string;
  }>();
  const { playbooks, startPlaybookIncident, startCustomIncident } = useSafecal();

  const initialCategory: EventCategory = EVENT_CATEGORIES.some(
    (c) => c.id === params.category,
  )
    ? (params.category as EventCategory)
    : 'general';

  const [mode, setMode] = useState<PickerMode>(params.title ? 'custom' : 'scenarios');
  const [title, setTitle] = useState(params.title ?? '');
  const [category, setCategory] = useState<EventCategory>(initialCategory);
  const [severity, setSeverity] = useState<Priority>('critical');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [startOffset, setStartOffset] = useState<string>('0');
  const [customStartInput, setCustomStartInput] = useState(
    formatLocalDateTimeInput(Date.now()),
  );
  const [error, setError] = useState<string | null>(null);

  const launchPlaybook = (slug: string) => {
    const incident = startPlaybookIncident(slug, 'immediate', undefined, {
      sourceCalendarEventId: params.eventId ?? null,
    });
    if (incident) {
      router.replace(`/incident/${incident.id}`);
    }
  };

  const launchCustom = () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Enter a short title describing the emergency.');
      return;
    }

    const now = Date.now();
    let startedAtUtc = now;
    if (startOffset === 'custom') {
      const parsed = parseLocalDateTimeInput(customStartInput);
      if (parsed === null) {
        setError('Enter start time as YYYY-MM-DD HH:MM (e.g., 2026-12-29 10:15).');
        return;
      }
      if (parsed > now + 60_000) {
        setError('Incident start time cannot be in the future.');
        return;
      }
      startedAtUtc = parsed;
    } else {
      const offsetMin = Number(startOffset);
      if (Number.isFinite(offsetMin) && offsetMin > 0) {
        startedAtUtc = now - offsetMin * 60_000;
      }
    }

    setError(null);
    const result = startCustomIncident({
      title: trimmedTitle,
      category,
      severity,
      description: description.trim() || null,
      notes: notes.trim() || null,
      startedAtUtc,
      sourceCalendarEventId: params.eventId ?? null,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.replace(`/incident/${result.incident.id}`);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Start Emergency Response' }} />
      <ScreenContainer keyboardAware>
        <SegmentedControl<PickerMode>
          value={mode}
          onChange={(next) => {
            setMode(next);
            setError(null);
          }}
          options={[
            { id: 'scenarios', label: 'Quick Scenarios' },
            { id: 'custom', label: 'Custom Incident' },
          ]}
        />

        {mode === 'scenarios' ? (
          <View style={styles.list}>
            <Text style={[TYPOGRAPHY.body, { color: palette.textSecondary }]}>
              Tap a verified playbook scenario to launch high-contrast Incident Mode
              immediately (works offline).
            </Text>
            {playbooks.map((pb) => (
              <ActionListRow
                key={pb.slug}
                title={pb.title}
                subtitle={`${pb.steps.length} timed steps · Offline`}
                accentColor={palette.emergency}
                onPress={() => launchPlaybook(pb.slug)}
                trailing={<PhaseBadge phase={pb.steps[0]?.phase ?? 'respond'} />}
                showChevron
              />
            ))}
          </View>
        ) : (
          <Card style={{ gap: SPACE[3] }}>
            <InfoPanel
              tone="info"
              message="Custom incidents record your own description and notes offline. Always follow local authority instructions during an active emergency."
            />

            {error && <ErrorState title="Cannot Start Incident" message={error} />}

            <TextField
              label="Incident Title"
              required
              value={title}
              onChangeText={(t) => {
                setTitle(t);
                setError(null);
              }}
              placeholder="e.g., Basement water leak, Medical fall"
            />

            <View style={{ gap: SPACE[2] }}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Category
              </Text>
              <FilterChips
                options={EVENT_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel }))}
                value={category}
                onChange={setCategory}
                scrollable={false}
              />
            </View>

            <View style={{ gap: SPACE[2] }}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Severity
              </Text>
              <FilterChips
                options={SEVERITY_OPTIONS}
                value={severity}
                onChange={setSeverity}
                scrollable={false}
              />
            </View>

            <View style={{ gap: SPACE[2] }}>
              <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                Incident Start Time
              </Text>
              <FilterChips
                options={START_OFFSET_OPTIONS}
                value={startOffset}
                onChange={(next) => {
                  setStartOffset(next);
                  if (next === 'custom') {
                    setCustomStartInput(formatLocalDateTimeInput(Date.now()));
                  }
                  setError(null);
                }}
                scrollable={false}
              />
              {startOffset === 'custom' && (
                <TextField
                  label="Start Date & Time (YYYY-MM-DD HH:MM)"
                  value={customStartInput}
                  onChangeText={(t) => {
                    setCustomStartInput(t);
                    setError(null);
                  }}
                  placeholder="2026-12-29 10:15"
                  keyboardType="numbers-and-punctuation"
                />
              )}
            </View>

            <TextField
              label="Situation Description (Optional)"
              value={description}
              onChangeText={setDescription}
              placeholder="What happened? Who is affected?"
              multiline
            />

            <TextField
              label="Safety Notes (Optional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="Location, hazards noticed, shut-off status..."
              multiline
            />

            <Button
              label="Start Active Incident Mode"
              variant="emergency"
              leftIcon="alertTriangle"
              onPress={launchCustom}
            />
          </Card>
        )}

        <Button
          label="View Incident History"
          variant="outline"
          leftIcon="clock"
          onPress={() => router.replace('/incidents')}
        />
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE[2] },
});
