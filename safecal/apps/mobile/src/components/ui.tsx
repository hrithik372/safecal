import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  AlertTriangle,
  Clock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react-native';
import type { Phase } from '@safecal/core';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export function PhaseBadge({ phase, crisis = false }: { phase: Phase; crisis?: boolean }) {
  const { palette, incidentPalette } = useTheme();
  const p = crisis ? incidentPalette : palette;

  const meta = {
    prepare: { label: 'Prepare', color: p.primary, bg: p.primarySoft, Icon: ShieldCheck },
    respond: { label: 'Respond', color: p.emergency, bg: p.emergencySoft, Icon: AlertTriangle },
    recover: { label: 'Recover', color: p.recovery, bg: p.recoverySoft, Icon: RefreshCw },
    expire: { label: 'Expire', color: p.warning, bg: p.warningSoft, Icon: Clock },
  }[phase];

  const Icon = meta.Icon;
  return (
    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
      <Icon size={13} color={meta.color} strokeWidth={2.2} />
      <Text style={[TYPOGRAPHY.badge, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
}

export function OfflinePill() {
  const { palette } = useTheme();
  return (
    <View style={[styles.offlinePill, { backgroundColor: palette.offlineBg }]}>
      <View style={[styles.offlineDot, { backgroundColor: palette.primary }]} />
      <Text style={[TYPOGRAPHY.badge, { color: palette.offlineText }]}>Offline · Ready</Text>
    </View>
  );
}

export function Card({
  children,
  style,
  crisis = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  crisis?: boolean;
}) {
  const { palette, incidentPalette } = useTheme();
  const p = crisis ? incidentPalette : palette;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: p.card,
          borderColor: p.border,
          borderRadius: crisis ? RADIUS.xl : RADIUS.lg,
          padding: crisis ? SPACE[5] : SPACE[4],
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'emergency' | 'success';
  icon?: React.ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  const isCrisisHeight = variant === 'emergency' || variant === 'success';

  const colorMap = {
    primary: { bg: palette.primary, fg: palette.onPrimary, border: palette.primary },
    secondary: { bg: palette.elevated, fg: palette.textPrimary, border: palette.border },
    outline: { bg: 'transparent', fg: palette.primary, border: palette.primary },
    emergency: { bg: palette.emergencyCall, fg: '#FFFFFF', border: palette.emergencyCall },
    success: { bg: palette.success, fg: '#FFFFFF', border: palette.success },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: isCrisisHeight ? TOUCH_TARGET.crisisPrimary : TOUCH_TARGET.min,
          backgroundColor: colorMap.bg,
          borderColor: colorMap.border,
          borderWidth: variant === 'outline' || variant === 'secondary' ? 1 : 0,
          opacity: disabled ? 0.4 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {icon}
      <Text style={[TYPOGRAPHY.button, { color: colorMap.fg }]}>{label}</Text>
    </Pressable>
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
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  offlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  card: {
    borderWidth: 1,
    gap: SPACE[2],
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[4],
    borderRadius: RADIUS.md,
  },
});
