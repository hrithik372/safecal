import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  getGuidanceByPlaybookSlug,
  getGuidanceBySlug,
  getGuidanceSlugForEventCategory,
  type EventCategory,
  type Priority,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { useI18n } from '@/i18n/I18nProvider';
import { confirmAndCall } from '@/features/contacts/callHelper';
import { EVENT_CATEGORIES, getCategoryMeta } from '@/features/calendar/categories';
import {
  ActionListRow,
  AppIcon,
  Button,
  Card,
  CrisisBar,
  ErrorState,
  FilterChips,
  IconButton,
  PhaseBadge,
  PriorityBadge,
  ScreenContainer,
  TextField,
  type ChipOption,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `T+${h}:${m}:${s}`;
}

/**
 * Isolated 1 Hz timer leaf so the surrounding Active Incident Mode tree never
 * re-renders every second (preserves battery and touch responsiveness).
 */
const ElapsedIncidentTimer = React.memo(function ElapsedIncidentTimer({
  startMs,
  resolvedAtUtc,
  color,
}: {
  startMs: number;
  resolvedAtUtc: number | null;
  color: string;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (resolvedAtUtc !== null) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resolvedAtUtc]);

  const elapsed = formatElapsed((resolvedAtUtc ?? nowMs) - startMs);
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      accessibilityLiveRegion="none"
      style={[TYPOGRAPHY.timer, TABULAR_NUMS, { color }]}
    >
      {elapsed}
    </Text>
  );
});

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

const KEEP_AWAKE_TAG = 'safecal-active-incident';

const SEVERITY_OPTIONS: readonly ChipOption<Priority>[] = [
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'normal', label: 'Normal' },
];

export default function IncidentModeScreen() {
  const { incidentId } = useLocalSearchParams<{ incidentId: string }>();
  const { incidentPalette, incidentLightOverride } = useTheme();
  const { t } = useI18n();
  const {
    incidents,
    incidentActions,
    region,
    contacts,
    favoriteContacts,
    wakeLockEnabled,
    writeError,
    clearWriteError,
    updateActionState,
    updateIncidentDetails,
    addIncidentAction,
    pauseIncident,
    resumeIncident,
    resolveIncident,
  } = useSafecal();

  useEffect(() => {
    if (!wakeLockEnabled) return;
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [wakeLockEnabled]);

  const incident = incidents.find((i) => i.id === incidentId);
  const actions = useMemo(
    () =>
      incidentActions
        .filter((a) => a.incidentId === incidentId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [incidentActions, incidentId],
  );

  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddStepModal, setShowAddStepModal] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<EventCategory>('general');
  const [editSeverity, setEditSeverity] = useState<Priority>('high');
  const [editStartInput, setEditStartInput] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [stepTitle, setStepTitle] = useState('');
  const [stepNote, setStepNote] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);

  const promptExit = useCallback(() => {
    if (!incident) {
      router.replace('/(tabs)');
      return;
    }
    Alert.alert(
      'Leave Incident Mode?',
      'Choose whether to keep this emergency active in the background, pause it, or resolve it.',
      [
        { text: 'Stay Here', style: 'cancel' },
        { text: 'Keep Active & Minimize', onPress: () => router.replace('/(tabs)') },
        ...(incident.state === 'active'
          ? [
              {
                text: 'Pause',
                onPress: () => {
                  pauseIncident(incident.id);
                  router.replace('/(tabs)');
                },
              },
            ]
          : []),
        {
          text: 'End & Resolve',
          style: 'destructive' as const,
          onPress: () => {
            resolveIncident(incident.id);
            router.replace(`/incident/${incident.id}/recovery`);
          },
        },
      ],
    );
  }, [incident, pauseIncident, resolveIncident]);

  const confirmEndIncident = () => {
    if (!incident) return;
    Alert.alert(
      'End Emergency Incident?',
      'This marks the incident as Resolved, stops the active timer, and opens Recovery & Log. All notes and steps stay saved offline.',
      [
        { text: 'Keep Active', style: 'cancel' },
        {
          text: 'End Incident',
          style: 'destructive',
          onPress: () => {
            resolveIncident(incident.id);
            router.replace(`/incident/${incident.id}/recovery`);
          },
        },
      ],
    );
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      promptExit();
      return true;
    });
    return () => sub.remove();
  }, [promptExit]);

  if (!incident) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: incidentPalette.canvas }]}>
        <StatusBar style={incidentLightOverride ? 'dark' : 'light'} />
        <ScreenContainer scroll={false} crisis contentStyle={styles.center}>
          <ErrorState
            crisis
            title="Incident not found"
            message="This incident record could not be loaded. Return home to start or view active plans."
            retryLabel="Return Home"
            onRetry={() => router.replace('/(tabs)')}
          />
        </ScreenContainer>
      </SafeAreaView>
    );
  }

  const catMeta = getCategoryMeta(incident.category ?? 'general');
  const guidanceEntry =
    (incident.playbookSlug ? getGuidanceByPlaybookSlug(incident.playbookSlug) : undefined) ??
    getGuidanceBySlug(getGuidanceSlugForEventCategory(incident.category ?? 'general'));
  const fallbackGuidanceSlug =
    guidanceEntry?.slug ?? getGuidanceSlugForEventCategory(incident.category ?? 'general');

  const currentStep =
    actions.find((a) => a.state !== 'done' && a.state !== 'skipped') ??
    actions[actions.length - 1];
  const nextStep = currentStep
    ? actions.find((a) => a.sortOrder > currentStep.sortOrder && a.state !== 'done')
    : undefined;
  const doneCount = actions.filter((a) => a.state === 'done').length;

  const anchorStart = incident.startedAtUtc ?? incident.anchorTimeUtc;
  const quickContacts = favoriteContacts.length > 0 ? favoriteContacts.slice(0, 3) : contacts.slice(0, 3);

  const openEdit = () => {
    setEditTitle(incident.title);
    setEditCategory(incident.category ?? 'general');
    setEditSeverity(incident.severity ?? 'high');
    setEditStartInput(formatLocalDateTimeInput(incident.startedAtUtc ?? incident.anchorTimeUtc));
    setEditDesc(incident.description ?? '');
    setEditNotes(incident.notes ?? '');
    setEditError(null);
    setShowEditModal(true);
  };

  const saveEdit = () => {
    if (!editTitle.trim()) {
      setEditError('Incident title cannot be empty.');
      return;
    }
    const parsedStart = parseLocalDateTimeInput(editStartInput);
    if (parsedStart === null) {
      setEditError('Enter start time as YYYY-MM-DD HH:MM (e.g., 2026-12-29 10:15).');
      return;
    }
    if (parsedStart > Date.now() + 60_000) {
      setEditError('Incident start time cannot be in the future.');
      return;
    }
    const res = updateIncidentDetails(incident.id, {
      title: editTitle.trim(),
      category: editCategory,
      severity: editSeverity,
      startedAtUtc: parsedStart,
      description: editDesc.trim() || null,
      notes: editNotes.trim() || null,
    });
    if (!res.ok) {
      setEditError(res.error);
      return;
    }
    setShowEditModal(false);
  };

  const saveCustomStep = () => {
    if (!stepTitle.trim()) {
      setStepError('Enter an action step title.');
      return;
    }
    const res = addIncidentAction(incident.id, {
      title: stepTitle.trim(),
      bullets: stepNote.trim() ? [stepNote.trim()] : ['User-added action item.'],
      phase: 'respond',
      priority: incident.severity ?? 'high',
    });
    if (!res.ok) {
      setStepError(res.error);
      return;
    }
    setStepTitle('');
    setStepNote('');
    setStepError(null);
    setShowAddStepModal(false);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: incidentPalette.canvas }]}>
      <StatusBar style={incidentLightOverride ? 'dark' : 'light'} />

      <View style={styles.topBar}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            maxFontSizeMultiplier={1.4}
            numberOfLines={1}
            style={[TYPOGRAPHY.badge, { color: incidentPalette.emergency }]}
          >
            {incident.state.toUpperCase()} · {catMeta.shortLabel.toUpperCase()} ·{' '}
            {doneCount}/{actions.length} DONE
          </Text>
          <Text
            maxFontSizeMultiplier={1.4}
            numberOfLines={1}
            style={[TYPOGRAPHY.sectionTitle, { color: incidentPalette.textPrimary }]}
          >
            {incident.title}
          </Text>
          <ElapsedIncidentTimer
            startMs={anchorStart}
            resolvedAtUtc={incident.resolvedAtUtc}
            color={incidentPalette.textPrimary}
          />
        </View>
        <IconButton
          icon="edit"
          crisis
          accessibilityLabel={t('a11y.editIncidentDetails')}
          backgroundColor={incidentPalette.elevated}
          borderColor={incidentPalette.border}
          onPress={openEdit}
        />
        <IconButton
          icon="bookOpen"
          crisis
          accessibilityLabel={t('a11y.openGuidance')}
          backgroundColor={incidentPalette.elevated}
          borderColor={incidentPalette.border}
          onPress={() => router.push(`/guidance/${fallbackGuidanceSlug}`)}
        />
        <IconButton
          icon="x"
          crisis
          accessibilityLabel={t('a11y.exitIncidentMode')}
          backgroundColor={incidentPalette.elevated}
          borderColor={incidentPalette.border}
          onPress={promptExit}
        />
      </View>

      <ScreenContainer crisis bottomPadding={SPACE[6]}>
        {writeError && (
          <ErrorState
            crisis
            title="Local Save Warning"
            message={writeError}
            retryLabel="Dismiss"
            onRetry={clearWriteError}
          />
        )}

        {incident.state === 'paused' && (
          <Card crisis style={{ borderColor: incidentPalette.warning, borderWidth: 1.5 }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: incidentPalette.warning }]}>
              Incident Paused
            </Text>
            <Button
              crisis
              variant="primary"
              size="sm"
              label="Resume Active Response"
              onPress={() => resumeIncident(incident.id)}
            />
          </Card>
        )}

        {/* Current Action Card */}
        {currentStep ? (
          <Card
            crisis
            style={{
              borderColor: incidentPalette.emergency,
              borderWidth: 2,
              gap: SPACE[3],
            }}
          >
            <View style={styles.badgeRow}>
              <PhaseBadge phase={currentStep.phase} crisis />
              <PriorityBadge priority={currentStep.priority} crisis />
              <View
                style={[
                  styles.originTag,
                  {
                    backgroundColor: incident.playbookSlug
                      ? incidentPalette.primarySoft
                      : incidentPalette.elevated,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.badge,
                    {
                      color: incident.playbookSlug
                        ? incidentPalette.primary
                        : incidentPalette.textSecondary,
                    },
                  ]}
                >
                  {incident.playbookSlug ? 'PLAYBOOK STEP' : 'USER ACTION'}
                </Text>
              </View>
            </View>
            <Text
              maxFontSizeMultiplier={1.5}
              style={[TYPOGRAPHY.crisisTitle, { color: incidentPalette.textPrimary }]}
            >
              {currentStep.title}
            </Text>
            <View style={{ gap: SPACE[2] }}>
              {currentStep.bullets.map((bullet, idx) => (
                <Text
                  key={idx}
                  maxFontSizeMultiplier={1.6}
                  style={[TYPOGRAPHY.bodyCrisis, { color: incidentPalette.textSecondary }]}
                >
                  • {bullet}
                </Text>
              ))}
            </View>

            <Button
              crisis
              variant="success"
              size="lg"
              leftIcon="check"
              label={t('incident.markStepDone')}
              onPress={() => {
                updateActionState(currentStep.id, 'done');
                const allWillBeDone = actions.every(
                  (a) => a.id === currentStep.id || a.state === 'done' || a.state === 'skipped',
                );
                if (allWillBeDone) {
                  confirmEndIncident();
                }
              }}
            />

            <View style={styles.secondaryRow}>
              <Button
                crisis
                size="md"
                variant="outline"
                label="Need Help"
                fullWidth={false}
                style={{ flex: 1, borderColor: incidentPalette.emergency }}
                onPress={() => updateActionState(currentStep.id, 'blocked')}
              />
              <Button
                crisis
                size="md"
                variant="secondary"
                label="Defer 15m"
                fullWidth={false}
                style={{ flex: 1 }}
                onPress={() => updateActionState(currentStep.id, 'deferred')}
              />
              <Button
                crisis
                size="md"
                variant="ghost"
                label="Skip"
                fullWidth={false}
                style={{ flex: 0.8 }}
                onPress={() => updateActionState(currentStep.id, 'skipped')}
              />
            </View>
          </Card>
        ) : null}

        {nextStep && (
          <ActionListRow
            crisis
            title={`Next: ${nextStep.title}`}
            subtitle={`Step ${nextStep.sortOrder} · Tap for full checklist`}
            onPress={() => router.push(`/checklist/${incident.id}`)}
            showChevron
          />
        )}

        {/* Inline Verified Guidance Summary (strictly separated from user notes) */}
        {guidanceEntry && (
          <Card crisis style={{ gap: SPACE[2], borderColor: incidentPalette.primary, borderWidth: 1 }}>
            <View style={styles.betweenRow}>
              <View style={styles.badgeRow}>
                <AppIcon name="shieldCheck" color={incidentPalette.primary} size={15} crisis />
                <Text style={[TYPOGRAPHY.badge, { color: incidentPalette.primary }]}>
                  VERIFIED GUIDANCE · {guidanceEntry.title.toUpperCase()}
                </Text>
              </View>
              <Button
                crisis
                size="sm"
                variant="ghost"
                fullWidth={false}
                label="Full Guide"
                onPress={() => router.push(`/guidance/${guidanceEntry.slug}`)}
              />
            </View>
            {guidanceEntry.immediateActions.slice(0, 2).map((act, idx) => (
              <Text
                key={`imm-${idx}`}
                style={[TYPOGRAPHY.caption, { color: incidentPalette.textPrimary }]}
              >
                • {act}
              </Text>
            ))}
            {guidanceEntry.avoid.length > 0 && (
              <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.warning }]}>
                Avoid: {guidanceEntry.avoid[0]}
              </Text>
            )}
            {guidanceEntry.sources[0] && (
              <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.textMuted }]}>
                Source: {guidanceEntry.sources[0].organization} (offline summary)
              </Text>
            )}
          </Card>
        )}

        {/* User-entered Incident Details & Safety Notes */}
        <Card crisis style={{ gap: SPACE[2] }}>
          <View style={styles.betweenRow}>
            <View style={styles.badgeRow}>
              <AppIcon name="info" color={incidentPalette.textSecondary} size={15} crisis />
              <Text style={[TYPOGRAPHY.badge, { color: incidentPalette.textSecondary }]}>
                USER-ENTERED DETAILS
              </Text>
            </View>
            <Button
              crisis
              size="sm"
              variant="ghost"
              fullWidth={false}
              label="Edit"
              onPress={openEdit}
            />
          </View>
          {incident.description ? (
            <Text style={[TYPOGRAPHY.body, { color: incidentPalette.textPrimary }]}>
              {incident.description}
            </Text>
          ) : (
            <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.textMuted }]}>
              No situation description recorded yet.
            </Text>
          )}
          {incident.notes ? (
            <View
              style={[
                styles.noteBox,
                {
                  backgroundColor: incidentPalette.elevated,
                  borderColor: incidentPalette.border,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.badge, { color: incidentPalette.warning }]}>
                SAFETY NOTES
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: incidentPalette.textPrimary }]}>
                {incident.notes}
              </Text>
            </View>
          ) : null}
        </Card>

        {/* Quick Emergency Contacts (explicit user-initiated call only) */}
        <Card crisis style={{ gap: SPACE[2] }}>
          <View style={styles.betweenRow}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: incidentPalette.textPrimary }]}>
              Quick Emergency Contacts
            </Text>
            <Button
              crisis
              size="sm"
              variant="ghost"
              fullWidth={false}
              label="All Contacts"
              onPress={() => router.push('/contacts')}
            />
          </View>
          {quickContacts.length === 0 ? (
            <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.textMuted }]}>
              No personal contacts saved yet. Add contacts anytime for quick offline calling.
            </Text>
          ) : (
            quickContacts.map((c) => (
              <ActionListRow
                key={c.id}
                crisis
                title={c.fullName}
                subtitle={`${c.relationship} · ${c.phone}`}
                onPress={() => confirmAndCall(c.fullName, c.phone, true)}
                trailing={
                  <IconButton
                    icon="phone"
                    crisis
                    color={incidentPalette.primary}
                    accessibilityLabel={`Call ${c.fullName}`}
                    onPress={() => confirmAndCall(c.fullName, c.phone, true)}
                  />
                }
              />
            ))
          )}
        </Card>

        <View style={styles.secondaryRow}>
          <Button
            crisis
            variant="secondary"
            size="sm"
            leftIcon="plus"
            label="Add Step"
            fullWidth={false}
            style={{ flex: 1 }}
            onPress={() => {
              setStepTitle('');
              setStepNote('');
              setStepError(null);
              setShowAddStepModal(true);
            }}
          />
          <Button
            crisis
            variant="secondary"
            size="sm"
            leftIcon="listChecks"
            label={`Checklist (${actions.length})`}
            fullWidth={false}
            style={{ flex: 1 }}
            onPress={() => router.push(`/checklist/${incident.id}`)}
          />
        </View>

        <Button
          crisis
          variant="outline"
          leftIcon="globe"
          label={`Regional Resources (${region.code})`}
          onPress={() => router.push('/resources')}
        />

        <Button
          crisis
          variant="outline"
          leftIcon="refresh"
          label="Open Recovery & Incident Log"
          onPress={() => router.push(`/incident/${incident.id}/recovery`)}
        />

        <Button
          crisis
          variant="emergency"
          leftIcon="checkCircle"
          label={t('incident.endResolve')}
          onPress={confirmEndIncident}
        />
      </ScreenContainer>

      <CrisisBar
        emergencyNumber={region.verified ? region.emergencyNumber : 'Directory'}
        onCallEmergency={() => {
          if (region.verified) {
            confirmAndCall(
              `${region.label} Emergency Services`,
              region.emergencyNumber,
              true,
            );
          } else {
            router.push('/contacts');
          }
        }}
        onOpenContacts={() => router.push('/modals/quick-vault')}
        onOpenShutoffs={() => router.push('/modals/quick-vault?kind=utility')}
      />

      {/* Edit Details & Notes Modal */}
      <Modal
        visible={showEditModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: 'rgba(0,0,0,0.72)' }]}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: incidentPalette.card,
                borderColor: incidentPalette.border,
              },
            ]}
          >
            <ScrollView contentContainerStyle={{ gap: SPACE[3] }} keyboardShouldPersistTaps="handled">
              <Text style={[TYPOGRAPHY.sectionTitle, { color: incidentPalette.textPrimary }]}>
                Edit Incident Details
              </Text>
              {editError && <ErrorState crisis title="Check Input" message={editError} />}
              <TextField
                crisis
                label="Title"
                required
                value={editTitle}
                onChangeText={setEditTitle}
              />
              <FilterChips
                crisis
                options={EVENT_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel }))}
                value={editCategory}
                onChange={setEditCategory}
                scrollable={false}
              />
              <FilterChips
                crisis
                options={SEVERITY_OPTIONS}
                value={editSeverity}
                onChange={setEditSeverity}
                scrollable={false}
              />
              <TextField
                crisis
                label="Start Time (YYYY-MM-DD HH:MM)"
                value={editStartInput}
                onChangeText={setEditStartInput}
                placeholder="2026-12-29 10:15"
                keyboardType="numbers-and-punctuation"
              />
              <TextField
                crisis
                label="Situation Description"
                value={editDesc}
                onChangeText={setEditDesc}
                multiline
              />
              <TextField
                crisis
                label="Safety Notes"
                value={editNotes}
                onChangeText={setEditNotes}
                multiline
              />
              <Button crisis label="Save Changes" onPress={saveEdit} />
              <Button
                crisis
                variant="ghost"
                label="Cancel"
                onPress={() => setShowEditModal(false)}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Custom Action Step Modal */}
      <Modal
        visible={showAddStepModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddStepModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: 'rgba(0,0,0,0.72)' }]}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: incidentPalette.card,
                borderColor: incidentPalette.border,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.sectionTitle, { color: incidentPalette.textPrimary }]}>
              Add Action Step
            </Text>
            {stepError && <ErrorState crisis title="Missing Info" message={stepError} />}
            <TextField
              crisis
              label="Step Title"
              required
              value={stepTitle}
              onChangeText={setStepTitle}
              placeholder="e.g., Shut off basement breaker"
            />
            <TextField
              crisis
              label="Note / Detail (Optional)"
              value={stepNote}
              onChangeText={setStepNote}
              multiline
            />
            <Button crisis label="Add Step" onPress={saveCustomStep} />
            <Button
              crisis
              variant="ghost"
              label="Cancel"
              onPress={() => setShowAddStepModal(false)}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE[4],
    paddingTop: SPACE[3],
    paddingBottom: SPACE[2],
    gap: SPACE[2],
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], flexWrap: 'wrap' },
  betweenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  secondaryRow: { flexDirection: 'row', gap: SPACE[2] },
  center: { justifyContent: 'center' },
  originTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  noteBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACE[3],
    gap: 4,
  },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACE[5],
    gap: SPACE[3],
    maxHeight: '88%',
  },
});
