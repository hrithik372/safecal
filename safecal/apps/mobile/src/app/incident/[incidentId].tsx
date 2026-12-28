import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { getGuidanceByPlaybookSlug } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { confirmAndCall } from '@/features/contacts/callHelper';
import {
  ActionListRow,
  Button,
  Card,
  CrisisBar,
  ErrorState,
  IconButton,
  PhaseBadge,
  PriorityBadge,
  ScreenContainer,
} from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_FONT_SCALE, SPACE, TYPOGRAPHY } from '@/theme/tokens';

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `T+${h}:${m}:${s}`;
}

export default function IncidentModeScreen() {
  useKeepAwake();
  const { incidentId } = useLocalSearchParams<{ incidentId: string }>();
  const { incidentPalette, incidentLightOverride } = useTheme();
  const {
    incidents,
    incidentActions,
    region,
    updateActionState,
    pauseIncident,
    resolveIncident,
  } = useSafecal();

  const incident = incidents.find((i) => i.id === incidentId);
  const actions = useMemo(
    () =>
      incidentActions
        .filter((a) => a.incidentId === incidentId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [incidentActions, incidentId],
  );

  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const promptExit = () => {
    if (!incident) {
      router.replace('/(tabs)');
      return;
    }
    Alert.alert(
      'Leave Incident Mode?',
      'Choose whether to keep this emergency active in the background or resolve it.',
      [
        { text: 'Stay Here', style: 'cancel' },
        { text: 'Keep Active & Minimize', onPress: () => router.replace('/(tabs)') },
        {
          text: 'Pause',
          onPress: () => {
            pauseIncident(incident.id);
            router.replace('/(tabs)');
          },
        },
        {
          text: 'Resolve Incident',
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
  });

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

  const currentStep =
    actions.find((a) => a.state !== 'done' && a.state !== 'skipped') ??
    actions[actions.length - 1];
  const nextStep = currentStep
    ? actions.find((a) => a.sortOrder > currentStep.sortOrder && a.state !== 'done')
    : undefined;
  const elapsed = formatElapsed(nowMs - (incident.startedAtUtc ?? incident.anchorTimeUtc));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: incidentPalette.canvas }]}>
      <StatusBar style={incidentLightOverride ? 'dark' : 'light'} />

      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text
            maxFontSizeMultiplier={1.4}
            numberOfLines={1}
            style={[TYPOGRAPHY.badge, { color: incidentPalette.emergency }]}
          >
            {incident.title.toUpperCase()} · STEP {currentStep?.sortOrder ?? 1} OF {actions.length}
          </Text>
          <Text
            maxFontSizeMultiplier={1.4}
            style={[TYPOGRAPHY.timer, { color: incidentPalette.textPrimary }]}
          >
            {elapsed}
          </Text>
        </View>
        {incident.playbookSlug && getGuidanceByPlaybookSlug(incident.playbookSlug) && (
          <IconButton
            icon="bookOpen"
            crisis
            accessibilityLabel="Open reference guidance"
            backgroundColor={incidentPalette.elevated}
            borderColor={incidentPalette.border}
            onPress={() =>
              router.push(`/guidance/${getGuidanceByPlaybookSlug(incident.playbookSlug!)!.slug}`)
            }
          />
        )}
        <IconButton
          icon="x"
          crisis
          accessibilityLabel="Exit Incident Mode"
          backgroundColor={incidentPalette.elevated}
          borderColor={incidentPalette.border}
          onPress={promptExit}
        />
      </View>

      <ScreenContainer crisis bottomPadding={SPACE[6]}>
        {currentStep ? (
          <Card
            crisis
            style={{
              borderColor: incidentPalette.emergency,
              borderWidth: 2,
              gap: SPACE[4],
            }}
          >
            <View style={styles.badgeRow}>
              <PhaseBadge phase={currentStep.phase} crisis />
              <PriorityBadge priority={currentStep.priority} crisis />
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
              label="MARK STEP DONE"
              onPress={() => {
                updateActionState(currentStep.id, 'done');
                const allWillBeDone = actions.every(
                  (a) => a.id === currentStep.id || a.state === 'done' || a.state === 'skipped',
                );
                if (allWillBeDone) {
                  resolveIncident(incident.id);
                  router.replace(`/incident/${incident.id}/recovery`);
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
            subtitle={`Step ${nextStep.sortOrder} · Tap for full timeline`}
            onPress={() => router.push(`/checklist/${incident.id}`)}
            showChevron
          />
        )}

        <Button
          crisis
          variant="ghost"
          label={`View Complete Action Checklist (${actions.length} steps)`}
          onPress={() => router.push(`/checklist/${incident.id}`)}
        />
      </ScreenContainer>

      <CrisisBar
        emergencyNumber={region.emergencyNumber}
        onCallEmergency={() =>
          confirmAndCall(
            `${region.label} Emergency Services`,
            region.emergencyNumber,
            true,
          )
        }
        onOpenContacts={() => router.push('/modals/quick-vault')}
        onOpenShutoffs={() => router.push('/modals/quick-vault?kind=utility')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE[5],
    paddingTop: SPACE[3],
    paddingBottom: SPACE[2],
    gap: SPACE[3],
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], flexWrap: 'wrap' },
  secondaryRow: { flexDirection: 'row', gap: SPACE[2] },
  center: { justifyContent: 'center' },
});
