import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { AlertTriangle, Check, Phone, Shield, X } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Card, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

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
        {
          text: 'Keep Active & Minimize',
          onPress: () => router.replace('/(tabs)'),
        },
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
        <View style={styles.empty}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: incidentPalette.textPrimary }]}>
            Incident not found
          </Text>
          <Pressable
            onPress={() => router.replace('/(tabs)')}
            style={[styles.primaryBtn, { backgroundColor: incidentPalette.primary }]}
          >
            <Text style={[TYPOGRAPHY.button, { color: incidentPalette.onPrimary }]}>
              Return Home
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const currentStep = actions.find((a) => a.state !== 'done' && a.state !== 'skipped') ?? actions[actions.length - 1];
  const nextStep = currentStep
    ? actions.find((a) => a.sortOrder > currentStep.sortOrder && a.state !== 'done')
    : undefined;
  const elapsed = formatElapsed(nowMs - (incident.startedAtUtc ?? incident.anchorTimeUtc));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: incidentPalette.canvas }]}>
      <StatusBar style={incidentLightOverride ? 'dark' : 'light'} />

      {/* Top Crisis Status Bar */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text
            style={[
              TYPOGRAPHY.badge,
              { color: incidentPalette.emergency },
            ]}
          >
            {incident.title.toUpperCase()} · STEP {currentStep?.sortOrder ?? 1} OF {actions.length}
          </Text>
          <Text
            style={[
              TYPOGRAPHY.timer,
              { color: incidentPalette.textPrimary, fontVariant: ['tabular-nums'] },
            ]}
          >
            {elapsed}
          </Text>
        </View>
        <Pressable
          onPress={promptExit}
          accessibilityLabel="Exit Incident Mode"
          style={[styles.exitBtn, { backgroundColor: incidentPalette.elevated, borderColor: incidentPalette.border }]}
        >
          <X size={20} color={incidentPalette.textPrimary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {currentStep ? (
          <Card
            crisis
            style={{
              borderColor: incidentPalette.emergency,
              borderWidth: 2,
              gap: SPACE[4],
            }}
          >
            <PhaseBadge phase={currentStep.phase} crisis />
            <Text style={[TYPOGRAPHY.crisisTitle, { color: incidentPalette.textPrimary }]}>
              {currentStep.title}
            </Text>
            <View style={{ gap: SPACE[2] }}>
              {currentStep.bullets.map((bullet, idx) => (
                <Text
                  key={idx}
                  style={[TYPOGRAPHY.bodyCrisis, { color: incidentPalette.textSecondary }]}
                >
                  • {bullet}
                </Text>
              ))}
            </View>

            <Pressable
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
              style={[
                styles.primaryBtn,
                { backgroundColor: incidentPalette.success },
              ]}
            >
              <Check size={22} color="#0B0F14" strokeWidth={3} />
              <Text style={[TYPOGRAPHY.button, { color: '#0B0F14', fontSize: 17, fontWeight: '700' }]}>
                MARK STEP DONE
              </Text>
            </Pressable>

            <View style={styles.secondaryRow}>
              <Pressable
                onPress={() => updateActionState(currentStep.id, 'blocked')}
                style={[styles.secBtn, { borderColor: incidentPalette.emergency }]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.emergency }]}>
                  Need Help
                </Text>
              </Pressable>
              <Pressable
                onPress={() => updateActionState(currentStep.id, 'deferred')}
                style={[styles.secBtn, { borderColor: incidentPalette.borderStrong }]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.textPrimary }]}>
                  Defer 15m
                </Text>
              </Pressable>
              <Pressable
                onPress={() => updateActionState(currentStep.id, 'skipped')}
                style={[styles.secBtn, { borderColor: incidentPalette.border }]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.textSecondary }]}>
                  Skip
                </Text>
              </Pressable>
            </View>
          </Card>
        ) : null}

        {nextStep && (
          <Pressable onPress={() => router.push(`/checklist/${incident.id}`)}>
            <Card crisis>
              <View style={styles.nextRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.badge, { color: incidentPalette.textMuted }]}>
                    NEXT · STEP {nextStep.sortOrder}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyStrong, { color: incidentPalette.textPrimary }]}>
                    {nextStep.title}
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.primary }]}>
                  Full List →
                </Text>
              </View>
            </Card>
          </Pressable>
        )}

        <Pressable
          onPress={() => router.push(`/checklist/${incident.id}`)}
          style={styles.timelineLink}
        >
          <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.primary }]}>
            View Complete Action Checklist ({actions.length} steps)
          </Text>
        </Pressable>
      </ScrollView>

      {/* Pinned 3-action Crisis Bottom Bar */}
      <View
        style={[
          styles.crisisBar,
          { backgroundColor: incidentPalette.card, borderTopColor: incidentPalette.border },
        ]}
      >
        <Pressable
          onPress={() => Linking.openURL(`tel:${region.emergencyNumber}`)}
          style={[styles.callBtn, { backgroundColor: incidentPalette.emergencyCall }]}
        >
          <Phone size={18} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={[TYPOGRAPHY.button, { color: '#FFFFFF', fontWeight: '700' }]}>
            CALL {region.emergencyNumber}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/modals/quick-vault')}
          style={[
            styles.utilBtn,
            { backgroundColor: incidentPalette.elevated, borderColor: incidentPalette.border },
          ]}
        >
          <Shield size={16} color={incidentPalette.textPrimary} />
          <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.textPrimary }]}>
            Contacts
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/modals/quick-vault?kind=utility')}
          style={[
            styles.utilBtn,
            { backgroundColor: incidentPalette.elevated, borderColor: incidentPalette.border },
          ]}
        >
          <AlertTriangle size={16} color={incidentPalette.warning} />
          <Text style={[TYPOGRAPHY.caption, { color: incidentPalette.textPrimary }]}>
            Shut-offs
          </Text>
        </Pressable>
      </View>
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
  exitBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: SPACE[4], gap: SPACE[4] },
  primaryBtn: {
    minHeight: TOUCH_TARGET.crisisPrimary,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
  },
  secondaryRow: { flexDirection: 'row', gap: SPACE[2] },
  secBtn: {
    flex: 1,
    minHeight: TOUCH_TARGET.min,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
  timelineLink: { alignItems: 'center', paddingVertical: SPACE[2] },
  crisisBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    padding: SPACE[3],
    paddingBottom: SPACE[4],
    borderTopWidth: 1,
    minHeight: TOUCH_TARGET.crisisBar,
  },
  callBtn: {
    flex: 2,
    minHeight: 52,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  utilBtn: {
    flex: 1,
    minHeight: 52,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE[4], padding: SPACE[5] },
});
