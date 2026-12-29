import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { listSupportedRegions, type PreparednessGoal } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import {
  ActionListRow,
  Card,
  FilterChips,
  ScreenContainer,
  SectionHeader,
  SuccessMessage,
  ToggleRow,
  type ChipOption,
} from '@/components/ui';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { SPACE, TYPOGRAPHY } from '@/theme/tokens';

const LANGUAGES: readonly ChipOption<string>[] = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'ar', label: 'العربية' },
];

const GOALS: readonly ChipOption<PreparednessGoal>[] = [
  { id: 'essential', label: 'Essential' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'comprehensive', label: 'Comprehensive' },
];

export default function SettingsHubScreen() {
  const { palette, preference, incidentLightOverride } = useTheme();
  const {
    user,
    regionCode,
    preferredLanguage,
    preparednessGoal,
    setRegionCode,
    wakeLockEnabled,
    setWakeLockEnabled,
    scheduledAlarms,
    setThemePreference,
    setIncidentLightMode,
    updateUserProfile,
    schemaVersion,
  } = useSafecal();

  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const regions = listSupportedRegions().slice(0, 6);
  const appVersion = Constants.expoConfig?.version ?? '0.1.0';

  const handleLangChange = (lang: string) => {
    const res = updateUserProfile({ preferredLanguage: lang });
    if (res.ok) setSavedMsg('Preferred language saved locally (UI translation packs planned).');
  };

  const handleGoalChange = (goal: PreparednessGoal) => {
    const res = updateUserProfile({ preparednessGoal: goal });
    if (res.ok) setSavedMsg('Preparedness goal updated.');
  };

  return (
    <ScreenContainer>
      {savedMsg && <SuccessMessage message={savedMsg} />}

      <SectionHeader title="App Preferences" />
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
          Language & Preparedness Goal
        </Text>
        <FilterChips
          scrollable={false}
          value={preferredLanguage}
          onChange={handleLangChange}
          options={LANGUAGES}
        />
        <FilterChips
          scrollable={false}
          value={preparednessGoal}
          onChange={handleGoalChange}
          options={GOALS}
        />
        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
          Language preference is stored offline; UI strings remain English until translation packs are added.
        </Text>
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

      <SectionHeader title="Account, Privacy & Data" />
      <View style={{ gap: SPACE[2] }}>
        <ActionListRow
          title="Profile & Household Members"
          subtitle={`${user.displayName} · Local offline profile`}
          onPress={() => router.push('/profile')}
          showChevron
        />
        <ActionListRow
          title="Notifications & Alarm Slots"
          subtitle={`${scheduledAlarms.length} / 64 iOS slots · Categories & quiet hours`}
          onPress={() => router.push('/settings/notifications')}
          showChevron
        />
        <ActionListRow
          title="Privacy, Permissions & Security"
          subtitle="App permissions, vault lock & DB integrity"
          onPress={() => router.push('/settings/security')}
          showChevron
        />
        <ActionListRow
          title="Data Export, Backup & Deletion"
          subtitle=".ics, PDF binder, local JSON backup/restore & clear data"
          onPress={() => router.push('/settings/data')}
          showChevron
        />
        <ActionListRow
          title="About, Help & Support"
          subtitle={`Safecal v${appVersion} (schema v${schemaVersion}) · Offline guides`}
          onPress={() => router.push('/support')}
          showChevron
        />
      </View>
    </ScreenContainer>
  );
}
