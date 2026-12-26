import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { listSupportedRegions } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  Card,
  FilterChips,
  ScreenContainer,
  ToggleRow,
} from '@/components/ui';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

export default function SettingsHubScreen() {
  const {
    palette,
    preference,
    incidentLightOverride,
  } = useTheme();
  const {
    regionCode,
    setRegionCode,
    wakeLockEnabled,
    setWakeLockEnabled,
    scheduledAlarms,
    setThemePreference,
    setIncidentLightMode,
  } = useSafecal();

  const regions = listSupportedRegions().slice(0, 6);

  return (
    <ScreenContainer>
      <Card style={{ gap: SPACE[3] }}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>Appearance</Text>
        <FilterChips<ThemePreference>
          scrollable={false}
          value={preference}
          onChange={setThemePreference}
          options={[
            { id: 'system', label: 'System' },
            { id: 'light', label: 'Light' },
            { id: 'dark', label: 'Dark' },
          ]}
        />
        <ToggleRow
          label="Outdoor Incident Light Mode"
          description="Switches active Incident Mode to high-contrast light for bright sunlight."
          value={incidentLightOverride}
          onValueChange={setIncidentLightMode}
        />
      </Card>

      <Card style={{ gap: SPACE[3] }}>
        <Text style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}>
          Safety & Region
        </Text>
        <FilterChips
          scrollable={false}
          value={regionCode}
          onChange={setRegionCode}
          options={regions.map((r) => ({ id: r.code, label: `${r.code} · ${r.emergencyNumber}` }))}
        />
        <ToggleRow
          label="Keep Screen Awake"
          description="Prevents auto-lock while Incident Mode is active."
          value={wakeLockEnabled}
          onValueChange={setWakeLockEnabled}
        />
      </Card>

      <View style={{ gap: SPACE[2] }}>
        <ActionListRow
          title="Notifications & Alarm Slots"
          subtitle={`${scheduledAlarms.length} / 64 iOS slots ranked`}
          onPress={() => router.push('/settings/notifications')}
          showChevron
        />
        <ActionListRow
          title="Security & Vault Lock"
          subtitle="Biometric protection & privacy"
          onPress={() => router.push('/settings/security')}
          showChevron
        />
        <ActionListRow
          title="Data & Exports (.ics)"
          subtitle="One-way calendar export & binder"
          onPress={() => router.push('/settings/data')}
          showChevron
        />
        <ActionListRow
          title="Help, Sources & Legal"
          subtitle="Offline guides & safety disclaimer"
          onPress={() => router.push('/support')}
          showChevron
        />
      </View>
    </ScreenContainer>
  );
}
