import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { Bell, Check, ChevronRight, User } from 'lucide-react-native';
import { useSafecal } from '@/store/SafecalStore';
import { Card, OfflinePill, PhaseBadge } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function HomeDashboardScreen() {
  const { palette } = useTheme();
  const {
    events,
    playbooks,
    readiness,
    notifications,
    toggleEventDone,
    activeIncident,
  } = useSafecal();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleEvents = events
    .filter((e) => e.deletedAtUtc === null)
    .sort((a, b) => a.startAtUtc - b.startAtUtc)
    .slice(0, 5);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Today',
          headerRight: () => (
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => router.push('/notifications')}
                accessibilityLabel="Notifications"
                style={styles.iconBtn}
              >
                <Bell size={22} color={palette.textPrimary} />
                {unreadCount > 0 && (
                  <View style={[styles.dot, { backgroundColor: palette.emergency }]} />
                )}
              </Pressable>
              <Pressable
                onPress={() => router.push('/profile')}
                accessibilityLabel="Profile"
                style={styles.iconBtn}
              >
                <User size={22} color={palette.textPrimary} />
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView
        style={{ backgroundColor: palette.canvas }}
        contentContainerStyle={styles.content}
      >
        <View style={styles.topMeta}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
            Household Safety Plan
          </Text>
          <OfflinePill />
        </View>

        {activeIncident && (
          <Pressable onPress={() => router.push(`/incident/${activeIncident.id}`)}>
            <Card style={{ borderColor: palette.emergency, borderWidth: 1.5, backgroundColor: palette.emergencySoft }}>
              <Text style={[TYPOGRAPHY.badge, { color: palette.emergency }]}>
                ACTIVE INCIDENT · TAP TO RESUME
              </Text>
              <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
                {activeIncident.title}
              </Text>
            </Card>
          </Pressable>
        )}

        <Card>
          <View style={styles.readinessHeader}>
            <View>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary }]}>
                Household Readiness
              </Text>
              <Text style={[TYPOGRAPHY.display, { color: palette.textPrimary }]}>
                {readiness.score}% Ready
              </Text>
            </View>
            <View style={[styles.scoreRing, { borderColor: palette.primary }]}>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary, fontWeight: '700' }]}>
                {readiness.score}
              </Text>
            </View>
          </View>
          <View style={[styles.track, { backgroundColor: palette.elevated }]}>
            <View
              style={[
                styles.fill,
                { width: `${readiness.score}%`, backgroundColor: palette.primary },
              ]}
            />
          </View>
          <View style={styles.breakdownRow}>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              Checks {readiness.breakdown.checks}/40
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              Supplies {readiness.breakdown.supplies}/35
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              Vault {readiness.breakdown.vault}/25
            </Text>
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>
            Next tip: {readiness.nextHighestImpactTip}
          </Text>
        </Card>

        <View style={styles.sectionHeader}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
            Upcoming Actions
          </Text>
          <Pressable onPress={() => router.push('/(tabs)/calendar')}>
            <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>See calendar</Text>
          </Pressable>
        </View>

        <View style={styles.list}>
          {visibleEvents.map((evt) => {
            const done = evt.status === 'done';
            const barColor =
              evt.phase === 'respond'
                ? palette.emergency
                : evt.phase === 'recover'
                  ? palette.recovery
                  : evt.phase === 'expire'
                    ? palette.warning
                    : palette.primary;

            return (
              <View
                key={evt.id}
                style={[
                  styles.eventRow,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                    borderLeftColor: barColor,
                  },
                ]}
              >
                <Pressable
                  onPress={() => toggleEventDone(evt.id)}
                  accessibilityLabel={done ? 'Mark incomplete' : 'Mark complete'}
                  style={styles.checkHit}
                >
                  <View
                    style={[
                      styles.checkCircle,
                      {
                        borderColor: done ? palette.success : barColor,
                        backgroundColor: done ? palette.success : 'transparent',
                      },
                    ]}
                  >
                    {done && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => router.push(`/event/${evt.id}`)}
                  style={styles.eventMain}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      TYPOGRAPHY.bodyStrong,
                      {
                        color: done ? palette.textMuted : palette.textPrimary,
                        textDecorationLine: done ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {evt.title}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                    {new Date(evt.startAtUtc).toLocaleDateString()} · {evt.timezoneIana}
                  </Text>
                </Pressable>

                <PhaseBadge phase={evt.phase} />
              </View>
            );
          })}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: palette.textPrimary }]}>
            Quick Guidance
          </Text>
          <Pressable onPress={() => router.push('/(tabs)/guidance')}>
            <Text style={[TYPOGRAPHY.caption, { color: palette.primary }]}>All 8 guides</Text>
          </Pressable>
        </View>

        <View style={styles.list}>
          {playbooks.slice(0, 3).map((pb) => (
            <Pressable
              key={pb.slug}
              onPress={() => router.push(`/guidance/${pb.slug}`)}
              style={[
                styles.guideRow,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
                  {pb.title}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  {pb.steps.length} timed steps · Offline
                </Text>
              </View>
              <ChevronRight size={20} color={palette.textMuted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[4], paddingBottom: 150 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4 },
  topMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  readinessHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scoreRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACE[1],
  },
  list: { gap: SPACE[2] },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingRight: SPACE[3],
    paddingVertical: SPACE[2],
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  checkHit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventMain: { flex: 1, gap: 2 },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACE[4],
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
});
