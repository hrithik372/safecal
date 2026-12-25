import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Phase, Priority } from '@safecal/core';
import { useTheme } from '@/theme/ThemeProvider';
import {
  MAX_FONT_SCALE,
  OPACITY,
  RADIUS,
  SPACE,
  TABULAR_NUMS,
  TYPOGRAPHY,
} from '@/theme/tokens';
import { AppIcon, type IconName } from './AppIcon';

/**
 * Colorblind-safe phase triplet: color + distinct icon shape + 1-word label.
 */
export function PhaseBadge({ phase, crisis = false }: { phase: Phase; crisis?: boolean }) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  const meta: Record<Phase, { label: string; color: string; bg: string; icon: IconName }> = {
    prepare: { label: 'Prepare', color: p.primary, bg: p.primarySoft, icon: 'shieldCheck' },
    respond: { label: 'Respond', color: p.emergency, bg: p.emergencySoft, icon: 'alertTriangle' },
    recover: { label: 'Recover', color: p.recovery, bg: p.recoverySoft, icon: 'refresh' },
    expire: { label: 'Expire', color: p.warning, bg: p.warningSoft, icon: 'clock' },
  };

  const m = meta[phase];
  return (
    <View
      accessibilityLabel={`Phase: ${m.label}`}
      style={[styles.badge, { backgroundColor: m.bg }]}
    >
      <AppIcon name={m.icon} color={m.color} size={13} strokeWidth={2.2} crisis={crisis} />
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[TYPOGRAPHY.badge, { color: m.color }]}>
        {m.label}
      </Text>
    </View>
  );
}

export function PriorityBadge({ priority, crisis = false }: { priority: Priority; crisis?: boolean }) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  const meta: Record<Priority, { label: string; color: string; bg: string; border: string }> = {
    critical: { label: 'Critical', color: p.emergency, bg: p.emergencySoft, border: p.emergency },
    high: { label: 'High', color: p.warning, bg: p.warningSoft, border: p.warning },
    normal: { label: 'Normal', color: p.textSecondary, bg: p.elevated, border: p.border },
  };

  const m = meta[priority];
  return (
    <View
      accessibilityLabel={`Priority: ${m.label}`}
      style={[styles.priorityBadge, { backgroundColor: m.bg, borderColor: m.border }]}
    >
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[TYPOGRAPHY.badge, { color: m.color }]}>
        {m.label}
      </Text>
    </View>
  );
}

/**
 * Calm neutral offline pill — never styled red because offline operation is safe & expected.
 */
export function OfflinePill({ label = 'Offline · Ready' }: { label?: string }) {
  const { palette } = useTheme();
  return (
    <View
      accessibilityLabel={label}
      style={[styles.offlinePill, { backgroundColor: palette.offlineBg }]}
    >
      <View style={[styles.offlineDot, { backgroundColor: palette.primary }]} />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[TYPOGRAPHY.badge, { color: palette.offlineText }]}
      >
        {label}
      </Text>
    </View>
  );
}

export function ActiveIncidentIndicator({
  title,
  statusLabel = 'Active Incident',
  onPress,
  compact = false,
}: {
  title: string;
  statusLabel?: string;
  onPress: () => void;
  compact?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${statusLabel}: ${title}. Tap to resume Incident Mode.`}
      style={({ pressed }) => [
        styles.incidentBanner,
        compact ? styles.incidentCompact : styles.incidentFull,
        {
          backgroundColor: compact ? palette.emergencyCall : palette.emergencySoft,
          borderColor: palette.emergency,
          opacity: pressed ? OPACITY.pressed : 1,
        },
      ]}
    >
      <AppIcon
        name="alertTriangle"
        color={compact ? '#FFFFFF' : palette.emergency}
        size={compact ? 16 : 20}
        crisis
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={1}
          style={[
            TYPOGRAPHY.badge,
            { color: compact ? '#FFFFFF' : palette.emergency },
          ]}
        >
          {statusLabel.toUpperCase()}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={1}
          style={[
            compact ? TYPOGRAPHY.caption : TYPOGRAPHY.sectionTitle,
            { color: compact ? '#FFFFFF' : palette.textPrimary },
          ]}
        >
          {title}
        </Text>
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[
          TYPOGRAPHY.badge,
          { color: compact ? '#FFFFFF' : palette.emergency },
        ]}
      >
        RESUME →
      </Text>
    </Pressable>
  );
}

export function ProgressBar({
  value,
  max = 100,
  color,
  accessibilityLabel = 'Progress',
  height = 8,
}: {
  value: number;
  max?: number;
  color?: string;
  accessibilityLabel?: string;
  height?: number;
}) {
  const { palette } = useTheme();
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max, now: value }}
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: palette.elevated,
        },
      ]}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${pct}%`,
            borderRadius: height / 2,
            backgroundColor: color ?? palette.primary,
          },
        ]}
      />
    </View>
  );
}

export function MetricPill({ label, value, color }: { label: string; value: string; color?: string }) {
  const { palette } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[TYPOGRAPHY.caption, TABULAR_NUMS, { color: color ?? palette.textMuted }]}
    >
      {label} {value}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    alignSelf: 'flex-start',
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  offlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  incidentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    borderRadius: RADIUS.md,
  },
  incidentFull: {
    borderWidth: 1.5,
    padding: SPACE[4],
  },
  incidentCompact: {
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
  },
  track: {
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    height: '100%',
  },
});
