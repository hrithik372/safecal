import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { listSupportedRegions, type PreparednessGoal } from '@safecal/core';
import { useSafecal } from '@/store/SafecalStore';
import { useI18n } from '@/i18n/I18nProvider';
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
import { MAX_FONT_SCALE, SPACE, TYPOGRAPHY } from '@/theme/tokens';

const LANGUAGES: readonly ChipOption<string>[] = [
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ் (Tamil)' },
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
  const { t, locale, direction } = useI18n();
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
    if (res.ok) setSavedMsg(t('settings.languageSaved'));
  };

  const handleGoalChange = (goal: PreparednessGoal) => {
    const res = updateUserProfile({ preparednessGoal: goal });
    if (res.ok) setSavedMsg(t('settings.goalUpdated'));
  };

  return (
    <ScreenContainer>
      {savedMsg && <SuccessMessage message={savedMsg} />}

      <SectionHeader title={t('settings.appPreferences')} />
      <Card style={{ gap: SPACE[3] }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
        >
          {t('settings.appearance')}
        </Text>
        <FilterChips<ThemePreference>
          scrollable={false}
          value={preference}
          onChange={setThemePreference}
          options={[
            { id: 'system', label: t('settings.themeSystem') },
            { id: 'light', label: t('settings.themeLight') },
            { id: 'dark', label: t('settings.themeDark') },
          ]}
        />
        <ToggleRow
          label={t('settings.outdoorLightMode')}
          description={t('settings.outdoorLightDesc')}
          value={incidentLightOverride}
          onValueChange={setIncidentLightMode}
        />
      </Card>

      <Card style={{ gap: SPACE[3] }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
        >
          {t('settings.languageGoalTitle')}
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
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}
        >
          {t('settings.languageNote')} ({locale.toUpperCase()} · {direction.toUpperCase()})
        </Text>
        {locale === 'ta' && (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: palette.warning }]}
          >
            {t('safety.translationReviewNote')}
          </Text>
        )}
      </Card>

      <Card style={{ gap: SPACE[3] }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.bodyStrong, { color: palette.textPrimary }]}
        >
          {t('settings.safetyRegionTitle')}
        </Text>
        <FilterChips
          scrollable={false}
          value={regionCode}
          onChange={setRegionCode}
          options={regions.map((r) => ({ id: r.code, label: `${r.code} · ${r.emergencyNumber}` }))}
        />
        <ToggleRow
          label={t('settings.keepScreenAwake')}
          description={t('settings.keepScreenAwakeDesc')}
          value={wakeLockEnabled}
          onValueChange={setWakeLockEnabled}
        />
      </Card>

      <SectionHeader title={t('settings.accountPrivacyData')} />
      <View style={{ gap: SPACE[2] }}>
        <ActionListRow
          title={t('settings.profileHousehold')}
          subtitle={`${user.displayName} · Local offline profile`}
          onPress={() => router.push('/profile')}
          showChevron
        />
        <ActionListRow
          title={t('settings.notificationsSlots')}
          subtitle={`${scheduledAlarms.length} / 64 iOS slots`}
          onPress={() => router.push('/settings/notifications')}
          showChevron
        />
        <ActionListRow
          title={t('settings.privacyPermissions')}
          subtitle="App permissions, vault lock & DB integrity"
          onPress={() => router.push('/settings/security')}
          showChevron
        />
        <ActionListRow
          title={t('settings.dataBackupDelete')}
          subtitle=".ics, PDF binder, local JSON backup/restore & clear data"
          onPress={() => router.push('/settings/data')}
          showChevron
        />
        <ActionListRow
          title={t('settings.aboutHelpSupport')}
          subtitle={`Safecal v${appVersion} (schema v${schemaVersion})`}
          onPress={() => router.push('/support')}
          showChevron
        />
      </View>
    </ScreenContainer>
  );
}
