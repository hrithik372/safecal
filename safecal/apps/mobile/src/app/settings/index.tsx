import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { listSupportedRegions } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { Card } from '@/components/ui';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function SettingsHubScreen() {
  const {
    palette,
    preference,
    setPreference,
    incidentLightOverride,
    setIncidentLightOverride,
  } = useTheme();
  const { regionCode, setRegionCode, wakeLockEnabled, setWakeLockEnabled, scheduledAlarms } =
    useSafecal();

  const regions = listSupportedRegions().slice(0, 6);

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Appearance</Text>
        <View style={styles.chipRow}>
          {(['system', 'light', 'dark'] as ThemePreference[]).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setPreference(mode)}
              style={[
                styles.chip,
                { backgroundColor: preference === mode ? palette.primary : palette.elevated },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.badge,
                  { color: preference === mode ? palette.onPrimary : palette.textPrimary },
                ]}
              >
                {mode.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.toggleRow}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary, flex: 1 }]}>
            Incident Mode high-contrast light (bright sun)
          </Text>
          <Switch value={incidentLightOverride} onValueChange={setIncidentLightOverride} />
        </View>
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Safety & Region
        </Text>
        <View style={styles.chipRow}>
          {regions.map((r) => (
            <Pressable
              key={r.code}
              onPress={() => setRegionCode(r.code)}
              style={[
                styles.chip,
                { backgroundColor: regionCode === r.code ? palette.primary : palette.elevated },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.badge,
                  { color: regionCode === r.code ? palette.onPrimary : palette.textPrimary },
                ]}
              >
                {r.code} · {r.emergencyNumber}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.toggleRow}>
          <Text style={[TYPOGRAPHY.caption, { color: palette.textSecondary, flex: 1 }]}>
            Keep screen awake during active Incident Mode
          </Text>
          <Switch value={wakeLockEnabled} onValueChange={setWakeLockEnabled} />
        </View>
      </Card>

      {[
        {
          title: 'Notifications & Alarm Slots',
          sub: `${scheduledAlarms.length} / 64 iOS slots ranked`,
          route: '/settings/notifications' as const,
        },
        {
          title: 'Security & Vault Lock',
          sub: 'Biometric protection & privacy',
          route: '/settings/security' as const,
        },
        {
          title: 'Data & Exports (.ics)',
          sub: 'One-way calendar export & binder',
          route: '/settings/data' as const,
        },
        {
          title: 'Help, Sources & Legal',
          sub: 'Offline guides & safety disclaimer',
          route: '/support' as const,
        },
      ].map((item) => (
        <Pressable
          key={item.route}
          onPress={() => router.push(item.route)}
          style={[
            styles.navRow,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
              {item.title}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>{item.sub}</Text>
          </View>
          <ChevronRight size={20} color={palette.textMuted} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: SPACE[4], gap: SPACE[3], paddingBottom: SPACE[8] },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2] },
  chip: { paddingHorizontal: SPACE[3], paddingVertical: 8, borderRadius: RADIUS.full },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], marginTop: SPACE[2] },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACE[4],
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
});
