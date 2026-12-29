import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { EventCategory, EventChecklistItem, Phase, Priority } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  AppIcon,
  Button,
  Card,
  FilterChips,
  IconButton,
  InfoPanel,
  ScreenContainer,
  TextField,
  ToggleRow,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import {
  RECURRENCE_PRESETS,
  REMINDER_OPTIONS,
  isValidDateInput,
  toDateKey,
  toTimeInput,
  validateEventSchedule,
} from '@/features/calendar/calendarUtils';
import { EVENT_CATEGORIES } from '@/features/calendar/categories';

export default function EventEditorModal() {
  const { palette } = useTheme();
  const params = useLocalSearchParams<{ eventId?: string; date?: string }>();
  const {
    events,
    notificationsEnabled,
    preferredCategories,
    defaultReminderMin,
    addEvent,
    updateEvent,
  } = useSafecal();

  const existing = useMemo(
    () =>
      params.eventId
        ? events.find((e) => e.id === params.eventId && e.deletedAtUtc === null) ?? null
        : null,
    [events, params.eventId],
  );

  const initialStart = useMemo(() => {
    if (existing) return new Date(existing.startAtUtc);
    if (params.date && isValidDateInput(params.date)) {
      const [y, m, d] = params.date.split('-').map(Number);
      return new Date(y!, m! - 1, d!, 9, 0, 0, 0);
    }
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d;
  }, [existing, params.date]);

  const initialEnd = useMemo(() => {
    if (existing?.endAtUtc) return new Date(existing.endAtUtc);
    return new Date(initialStart.getTime() + 30 * 60_000);
  }, [existing, initialStart]);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [category, setCategory] = useState<EventCategory>(
    existing?.category ?? preferredCategories[0] ?? 'general',
  );
  const [phase, setPhase] = useState<Phase>(existing?.phase ?? 'prepare');
  const [priority, setPriority] = useState<Priority>(existing?.priority ?? 'high');
  const [isAllDay, setIsAllDay] = useState(existing?.isAllDay ?? false);
  const [startDate, setStartDate] = useState(toDateKey(initialStart));
  const [startTime, setStartTime] = useState(toTimeInput(initialStart));
  const [endDate, setEndDate] = useState(toDateKey(initialEnd));
  const [endTime, setEndTime] = useState(toTimeInput(initialEnd));
  const [rrule, setRrule] = useState<string>(existing?.rrule ?? '');
  const [reminders, setReminders] = useState<number[]>(
    existing ? [...existing.reminderOffsetsMin] : [defaultReminderMin],
  );
  const [checklist, setChecklist] = useState<EventChecklistItem[]>(
    existing ? [...existing.checklist] : [],
  );
  const [newCheckItem, setNewCheckItem] = useState('');
  const [fieldError, setFieldError] = useState<{ field: 'title' | 'start' | 'end' | 'db'; message: string } | null>(null);

  const toggleReminder = (minutes: number) => {
    setReminders((prev) =>
      prev.includes(minutes)
        ? prev.filter((m) => m !== minutes)
        : [...prev, minutes].sort((a, b) => b - a),
    );
  };

  const addChecklistItem = () => {
    const text = newCheckItem.trim();
    if (!text) return;
    setChecklist((prev) => [
      ...prev,
      { id: `chk-${Date.now().toString(36)}-${prev.length}`, text, done: false },
    ]);
    setNewCheckItem('');
  };

  const save = () => {
    const validation = validateEventSchedule({
      title,
      startDate,
      startTime,
      endDate,
      endTime,
      isAllDay,
    });

    if (!validation.ok) {
      setFieldError({ field: validation.field, message: validation.message });
      return;
    }

    const normalizedRrule = rrule.trim() || null;

    if (existing) {
      const ok = updateEvent({
        ...existing,
        title: title.trim(),
        notes: notes.trim() || null,
        category,
        phase,
        priority,
        startAtUtc: validation.startAtUtc,
        endAtUtc: validation.endAtUtc,
        isAllDay,
        rrule: normalizedRrule,
        reminderOffsetsMin: [...new Set(reminders)].sort((a, b) => b - a),
        checklist,
      });
      if (!ok) {
        setFieldError({ field: 'db', message: 'Could not update event in local storage.' });
        return;
      }
    } else {
      const id = addEvent({
        title: title.trim(),
        notes: notes.trim() || undefined,
        category,
        phase,
        priority,
        startAtUtc: validation.startAtUtc,
        endAtUtc: validation.endAtUtc,
        isAllDay,
        rrule: normalizedRrule,
        reminderOffsetsMin: [...new Set(reminders)].sort((a, b) => b - a),
        checklist,
      });
      if (!id) {
        setFieldError({ field: 'db', message: 'Could not save event to local storage.' });
        return;
      }
    }

    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: existing ? 'Edit Emergency Event' : 'New Safety Event' }} />
      <ScreenContainer keyboardAware>
        {fieldError?.field === 'db' && (
          <InfoPanel tone="emergency" title="Save Failed" message={fieldError.message} />
        )}

        <Card style={{ gap: SPACE[4] }}>
          <TextField
            label="Event Title"
            required
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              if (fieldError?.field === 'title') setFieldError(null);
            }}
            placeholder="e.g., Test basement sump pump"
            errorText={fieldError?.field === 'title' ? fieldError.message : null}
          />

          <TextField
            label="Description & Preparation Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Steps, room locations, or supplies needed..."
            multiline
            helperText="Stored offline in your encrypted local database."
          />
        </Card>

        <Card style={{ gap: SPACE[3] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Category</Text>
          <View style={styles.categoryGrid}>
            {EVENT_CATEGORIES.map((cat) => {
              const selected = category === cat.id;
              const accent = cat.getAccent(palette);
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategory(cat.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: selected ? accent.bg : palette.elevated,
                      borderColor: selected ? accent.color : palette.border,
                      borderWidth: selected ? 1.5 : 1,
                    },
                  ]}
                >
                  <AppIcon name={cat.icon} color={selected ? accent.color : palette.textMuted} size={15} />
                  <Text
                    style={[
                      TYPOGRAPHY.badge,
                      { color: selected ? accent.color : palette.textSecondary },
                    ]}
                  >
                    {cat.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card style={{ gap: SPACE[3] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Phase & Priority</Text>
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
        </Card>

        <Card style={{ gap: SPACE[3] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Date & Time</Text>
          <ToggleRow
            label="All-day event"
            value={isAllDay}
            onValueChange={setIsAllDay}
          />
          <View style={styles.dateRow}>
            <TextField
              label="Start Date"
              value={startDate}
              onChangeText={(v) => {
                setStartDate(v);
                if (fieldError?.field === 'start') setFieldError(null);
              }}
              placeholder="YYYY-MM-DD"
              containerStyle={{ flex: 1 }}
            />
            {!isAllDay && (
              <TextField
                label="Start Time"
                value={startTime}
                onChangeText={(v) => {
                  setStartTime(v);
                  if (fieldError?.field === 'start') setFieldError(null);
                }}
                placeholder="09:00"
                containerStyle={{ width: 112 }}
              />
            )}
          </View>
          {fieldError?.field === 'start' && (
            <Text style={[TYPOGRAPHY.caption, { color: palette.emergency }]}>
              {fieldError.message}
            </Text>
          )}

          <View style={styles.dateRow}>
            <TextField
              label="End Date"
              value={endDate}
              onChangeText={(v) => {
                setEndDate(v);
                if (fieldError?.field === 'end') setFieldError(null);
              }}
              placeholder="YYYY-MM-DD"
              containerStyle={{ flex: 1 }}
            />
            {!isAllDay && (
              <TextField
                label="End Time"
                value={endTime}
                onChangeText={(v) => {
                  setEndTime(v);
                  if (fieldError?.field === 'end') setFieldError(null);
                }}
                placeholder="09:30"
                containerStyle={{ width: 112 }}
              />
            )}
          </View>
          {fieldError?.field === 'end' && (
            <Text style={[TYPOGRAPHY.caption, { color: palette.emergency }]}>
              {fieldError.message}
            </Text>
          )}
        </Card>

        <Card style={{ gap: SPACE[3] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Recurrence</Text>
          <FilterChips
            scrollable={false}
            value={rrule}
            onChange={setRrule}
            options={RECURRENCE_PRESETS.map((p) => ({
              id: p.rrule ?? '',
              label: p.label,
            }))}
          />
        </Card>

        <Card style={{ gap: SPACE[3] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
            Reminders ({reminders.length} selected)
          </Text>
          <View style={styles.wrapRow}>
            {REMINDER_OPTIONS.map((opt) => {
              const selected = reminders.includes(opt.minutes);
              return (
                <Pressable
                  key={opt.minutes}
                  onPress={() => toggleReminder(opt.minutes)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: selected ? palette.primarySoft : palette.elevated,
                      borderColor: selected ? palette.primary : palette.border,
                      borderWidth: selected ? 1.5 : 1,
                    },
                  ]}
                >
                  <AppIcon
                    name={selected ? 'bellRing' : 'bell'}
                    color={selected ? palette.primary : palette.textMuted}
                    size={14}
                  />
                  <Text
                    style={[
                      TYPOGRAPHY.badge,
                      { color: selected ? palette.primary : palette.textSecondary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <InfoPanel
            tone={notificationsEnabled ? 'info' : 'warning'}
            message={
              notificationsEnabled
                ? 'Reminders are deduplicated and stored locally in SQLite. Native OS push/alarm delivery requires linking expo-notifications in a dev build.'
                : 'Notifications are currently paused in Alert Settings. Reminders will be saved and prepared once re-enabled.'
            }
          />
        </Card>

        <Card style={{ gap: SPACE[3] }}>
          <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
            Preparation Checklist ({checklist.length})
          </Text>
          <View style={styles.addCheckRow}>
            <TextInput
              value={newCheckItem}
              onChangeText={setNewCheckItem}
              placeholder="Add preparation step..."
              placeholderTextColor={palette.textMuted}
              onSubmitEditing={addChecklistItem}
              style={[
                styles.checkInput,
                {
                  color: palette.textPrimary,
                  borderColor: palette.borderStrong,
                  backgroundColor: palette.input,
                },
              ]}
            />
            <Button
              label="Add"
              variant="secondary"
              size="md"
              fullWidth={false}
              onPress={addChecklistItem}
            />
          </View>
          {checklist.map((item) => (
            <View key={item.id} style={styles.checkItemRow}>
              <Text style={[TYPOGRAPHY.body, { color: palette.textPrimary, flex: 1 }]}>
                • {item.text}
              </Text>
              <IconButton
                icon="x"
                size={16}
                accessibilityLabel={`Remove ${item.text}`}
                onPress={() => setChecklist((prev) => prev.filter((c) => c.id !== item.id))}
              />
            </View>
          ))}
        </Card>

        <Button
          label={existing ? 'Save Changes' : 'Save to Emergency Calendar'}
          onPress={save}
        />
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACE[3],
    minHeight: 36,
    borderRadius: RADIUS.full,
  },
  dateRow: {
    flexDirection: 'row',
    gap: SPACE[2],
  },
  addCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  checkInput: {
    flex: 1,
    minHeight: TOUCH_TARGET.min,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE[3],
    fontSize: 15,
  },
  checkItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
});
