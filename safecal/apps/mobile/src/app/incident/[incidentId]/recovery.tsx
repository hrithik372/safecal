import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  getGuidanceByPlaybookSlug,
  getGuidanceBySlug,
  getGuidanceSlugForEventCategory,
} from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  Button,
  Card,
  ErrorState,
  InfoPanel,
  PhaseBadge,
  PriorityBadge,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  TextField,
} from '@/components/ui';
import { getCategoryMeta } from '@/features/calendar/categories';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACE, TABULAR_NUMS, TYPOGRAPHY } from '@/theme/tokens';

function formatTime(ms: number | null | undefined): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

function formatDuration(startMs: number | null, endMs: number | null): string {
  if (!startMs) return '—';
  const sec = Math.max(0, Math.floor(((endMs ?? Date.now()) - startMs) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function IncidentRecoveryScreen() {
  const { palette } = useTheme();
  const { incidentId } = useLocalSearchParams<{ incidentId: string }>();
  const {
    incidents,
    incidentActions,
    events,
    writeError,
    clearWriteError,
    addEvent,
    updateIncidentDetails,
    reopenIncident,
    getIncidentActionLogs,
  } = useSafecal();

  const incident = incidents.find((i) => i.id === incidentId);
  const actions = useMemo(
    () => incidentActions.filter((a) => a.incidentId === incidentId),
    [incidentActions, incidentId],
  );
  const logs = useMemo(
    () => (incidentId ? getIncidentActionLogs(incidentId) : []),
    [getIncidentActionLogs, incidentId, incidentActions],
  );

  const [recoveryNotes, setRecoveryNotes] = useState(incident?.notes ?? '');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!incident) {
    return (
      <ScreenContainer scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <ErrorState
          title="Incident not found"
          message="This incident record could not be loaded."
          retryLabel="View Incident History"
          onRetry={() => router.replace('/incidents')}
        />
      </ScreenContainer>
    );
  }

  const completed = actions.filter((a) => a.state === 'done').length;
  const skipped = actions.filter((a) => a.state === 'skipped').length;
  const blocked = actions.filter((a) => a.state === 'blocked').length;
  const cat = getCategoryMeta(incident.category ?? 'general');
  const guidance =
    (incident.playbookSlug ? getGuidanceByPlaybookSlug(incident.playbookSlug) : undefined) ??
    getGuidanceBySlug(getGuidanceSlugForEventCategory(incident.category ?? 'general'));
  const linkedEvent = incident.sourceCalendarEventId
    ? events.find((e) => e.id === incident.sourceCalendarEventId && e.deletedAtUtc === null)
    : undefined;

  const saveRecoveryNotes = () => {
    const res = updateIncidentDetails(incident.id, {
      notes: recoveryNotes.trim() || null,
    });
    if (res.ok) {
      setSavedNotice('Recovery notes saved offline.');
    }
  };

  const scheduleRecoveryFollowUp = () => {
    addEvent({
      title: `Post-incident review: ${incident.title}`,
      notes:
        recoveryNotes.trim() ||
        'Restock depleted supplies, check documentation, and update household readiness.',
      category: incident.category ?? 'general',
      phase: 'recover',
      priority: 'high',
      startAtUtc: Date.now() + 86_400_000,
    });
    router.replace('/(tabs)/calendar');
  };

  const confirmReopen = () => {
    Alert.alert(
      'Reopen Incident?',
      'This returns the incident to Active Incident Mode so you can continue checklist actions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reopen',
          onPress: () => {
            reopenIncident(incident.id);
            router.replace(`/incident/${incident.id}`);
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Recovery & Log' }} />
      <ScreenContainer>
        {writeError && (
          <ErrorState
            title="Local Save Warning"
            message={writeError}
            retryLabel="Dismiss"
            onRetry={clearWriteError}
          />
        )}
        {savedNotice && <SuccessMessage message={savedNotice} />}

        {incident.state === 'resolved' ? (
          <SuccessMessage
            title="Incident Resolved"
            message={`${incident.title} saved offline (${completed}/${actions.length} steps completed).`}
          />
        ) : (
          <InfoPanel
            tone="warning"
            title={`Status: ${incident.state.toUpperCase()}`}
            message="This incident has not been marked resolved yet. Review recovery steps below or return to Incident Mode."
          />
        )}

        <Card style={{ gap: SPACE[2] }}>
          <View style={styles.badgeRow}>
            <PhaseBadge phase="recover" />
            <PriorityBadge priority={incident.severity ?? 'high'} />
          </View>
          <Text style={[TYPOGRAPHY.screenTitle, { color: palette.textPrimary }]}>
            {incident.title}
          </Text>
          <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textSecondary }]}>
            Category: {cat.label} · Duration:{' '}
            {formatDuration(incident.startedAtUtc ?? incident.anchorTimeUtc, incident.resolvedAtUtc)}
          </Text>
          <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}>
            Started: {formatTime(incident.startedAtUtc ?? incident.anchorTimeUtc)}
            {incident.resolvedAtUtc ? ` · Resolved: ${formatTime(incident.resolvedAtUtc)}` : ''}
          </Text>
          <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textSecondary }]}>
            Completed: {completed} · Skipped: {skipped} · Flagged Help: {blocked}
          </Text>
          {incident.description ? (
            <Text style={[TYPOGRAPHY.body, { color: palette.textPrimary, marginTop: SPACE[1] }]}>
              {incident.description}
            </Text>
          ) : null}
          {linkedEvent ? (
            <Button
              label={`Linked Event: ${linkedEvent.title}`}
              variant="ghost"
              size="sm"
              leftIcon="calendar"
              onPress={() => router.push(`/event/${linkedEvent.id}`)}
            />
          ) : null}
        </Card>

        <Card style={{ gap: SPACE[2] }}>
          <TextField
            label="Post-Incident & Safety Notes (User-Entered)"
            value={recoveryNotes}
            onChangeText={(t) => {
              setRecoveryNotes(t);
              setSavedNotice(null);
            }}
            placeholder="Record damage, insurance reference, restock needs..."
            multiline
          />
          <Button
            label="Save Notes Offline"
            variant="secondary"
            size="sm"
            onPress={saveRecoveryNotes}
          />
        </Card>

        {guidance && guidance.recoverySteps.length > 0 && (
          <Card style={{ gap: SPACE[2] }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              Verified Recovery Guidance ({guidance.title})
            </Text>
            {guidance.recoverySteps.map((step, idx) => (
              <Text
                key={idx}
                style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}
              >
                • {step}
              </Text>
            ))}
            <Button
              label="Open Full Guidance"
              variant="ghost"
              size="sm"
              onPress={() => router.push(`/guidance/${guidance.slug}`)}
            />
          </Card>
        )}

        <SectionHeader title={`Action Log Timeline (${logs.length})`} />
        {logs.length === 0 ? (
          <InfoPanel tone="info" message="No action history events recorded yet." />
        ) : (
          <Card style={{ gap: SPACE[2] }}>
            {logs.slice(0, 12).map((entry) => (
              <View key={entry.id} style={styles.logRow}>
                <Text style={[TYPOGRAPHY.badge, { color: palette.primary }]}>
                  {entry.eventType.toUpperCase()}
                </Text>
                <Text
                  style={[TYPOGRAPHY.caption, { color: palette.textPrimary, flex: 1 }]}
                  numberOfLines={2}
                >
                  {entry.actionTitle}
                </Text>
                <Text style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: palette.textMuted }]}>
                  {formatTime(entry.occurredAtUtc)}
                </Text>
              </View>
            ))}
          </Card>
        )}

        <Button
          label="Schedule Recovery Follow-Up"
          leftIcon="calendar"
          onPress={scheduleRecoveryFollowUp}
        />
        <Button
          label="View All Incidents & History"
          variant="secondary"
          leftIcon="clock"
          onPress={() => router.push('/incidents')}
        />
        {incident.state === 'resolved' || incident.state === 'paused' ? (
          <Button
            label="Reopen Incident Mode"
            variant="outline"
            leftIcon="rotateCcw"
            onPress={confirmReopen}
          />
        ) : (
          <Button
            label="Return to Active Incident Mode"
            variant="emergency"
            onPress={() => router.replace(`/incident/${incident.id}`)}
          />
        )}
        <Button
          label="Return to Home Dashboard"
          variant="ghost"
          onPress={() => router.replace('/(tabs)')}
        />
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  badgeRow: { flexDirection: 'row', gap: SPACE[2], flexWrap: 'wrap' },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148,163,184,0.25)',
  },
});
