import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n/I18nProvider';
import {
  MAX_FONT_SCALE,
  OPACITY,
  RADIUS,
  SPACE,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import { AppIcon } from './AppIcon';

/**
 * Persistent 1-tap emergency entry point visible across all 4 calm tabs.
 * Opens Quick Playbook Picker (2 taps total to active Incident Mode).
 */
export function EmergencyFab() {
  const { palette, shadows, reduceMotion } = useTheme();
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push('/modals/quick-playbook-picker')}
      accessibilityRole="button"
      accessibilityLabel={t('a11y.startIncident')}
      accessibilityHint={t('a11y.startIncidentHint')}
      style={({ pressed }) => [
        styles.fab,
        shadows.fab,
        {
          backgroundColor: palette.emergencyCall,
          opacity: pressed ? OPACITY.pressed : 1,
          transform: !reduceMotion && pressed ? [{ scale: 0.96 }] : [],
        },
      ]}
    >
      <AppIcon name="alertTriangle" color="#FFFFFF" size={18} strokeWidth={2.4} crisis />
      <Text maxFontSizeMultiplier={1.4} style={[TYPOGRAPHY.button, { color: '#FFFFFF' }]}>
        {t('dashboard.quickIncident')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: SPACE[4],
    bottom: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACE[4],
    minHeight: TOUCH_TARGET.min,
    borderRadius: RADIUS.full,
  },
});
