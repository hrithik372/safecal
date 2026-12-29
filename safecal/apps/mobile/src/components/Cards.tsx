import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import {
  COMPONENT_TOKENS,
  MAX_FONT_SCALE,
  OPACITY,
  RADIUS,
  SPACE,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import { AppIcon, type IconName } from './AppIcon';

export type CardVariant = 'default' | 'elevated' | 'outlined' | 'tinted';

export interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  crisis?: boolean;
  accentColor?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Card({
  children,
  variant = 'default',
  crisis = false,
  accentColor,
  onPress,
  accessibilityLabel,
  style,
}: CardProps) {
  const { getPalette, getShadows } = useTheme();
  const p = getPalette(crisis);
  const s = getShadows(crisis);

  const bg =
    variant === 'elevated'
      ? p.elevated
      : variant === 'tinted'
        ? p.primarySoft
        : p.card;

  const containerStyle: StyleProp<ViewStyle> = [
    styles.card,
    {
      backgroundColor: bg,
      borderColor: variant === 'tinted' ? p.primary : p.border,
      borderRadius: crisis ? COMPONENT_TOKENS.card.crisisRadius : COMPONENT_TOKENS.card.radius,
      padding: crisis ? COMPONENT_TOKENS.card.crisisPadding : COMPONENT_TOKENS.card.padding,
      ...(variant === 'default' ? s.card : variant === 'elevated' ? s.elevated : {}),
    },
    accentColor ? { borderLeftWidth: 4, borderLeftColor: accentColor } : undefined,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          containerStyle,
          pressed ? { opacity: OPACITY.pressed } : undefined,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={containerStyle}>{children}</View>;
}

export type InfoTone = 'info' | 'safety' | 'warning' | 'emergency' | 'success' | 'offline';

export interface InfoPanelProps {
  tone?: InfoTone;
  title?: string;
  message: string;
  icon?: IconName;
  crisis?: boolean;
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function InfoPanel({
  tone = 'info',
  title,
  message,
  icon,
  crisis = false,
  action,
  style,
}: InfoPanelProps) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  const toneMap: Record<InfoTone, { bg: string; border: string; accent: string; defaultIcon: IconName }> = {
    info: { bg: p.recoverySoft, border: p.recovery, accent: p.recovery, defaultIcon: 'info' },
    safety: { bg: p.primarySoft, border: p.primary, accent: p.primary, defaultIcon: 'shieldCheck' },
    warning: { bg: p.warningSoft, border: p.warning, accent: p.warning, defaultIcon: 'clock' },
    emergency: { bg: p.emergencySoft, border: p.emergency, accent: p.emergency, defaultIcon: 'alertTriangle' },
    success: { bg: p.successSoft, border: p.success, accent: p.success, defaultIcon: 'checkCircle' },
    offline: { bg: p.offlineBg, border: p.borderStrong, accent: p.offlineText, defaultIcon: 'wifiOff' },
  };

  const t = toneMap[tone];

  return (
    <View
      accessibilityRole={tone === 'emergency' ? 'alert' : 'text'}
      accessibilityLiveRegion={tone === 'emergency' ? 'assertive' : 'polite'}
      style={[
        styles.panel,
        {
          backgroundColor: t.bg,
          borderColor: t.border,
          borderRadius: RADIUS.md,
        },
        style,
      ]}
    >
      <View style={styles.panelRow}>
        <View style={styles.panelIcon}>
          <AppIcon name={icon ?? t.defaultIcon} color={t.accent} size="md" crisis={crisis} />
        </View>
        <View style={styles.panelTextWrap}>
          {title && (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[TYPOGRAPHY.bodyStrong, { color: t.accent }]}
            >
              {title}
            </Text>
          )}
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: p.textPrimary }]}
          >
            {message}
          </Text>
        </View>
      </View>
      {action && <View style={styles.panelAction}>{action}</View>}
    </View>
  );
}

export interface ActionListRowProps {
  title: string;
  subtitle?: string;
  accentColor?: string;
  checked?: boolean;
  onToggleCheck?: () => void;
  onPress?: () => void;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  crisis?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Unified row pattern for calendar events, checklist items, guides, and settings links.
 */
export const ActionListRow = React.memo(function ActionListRow({
  title,
  subtitle,
  accentColor,
  checked,
  onToggleCheck,
  onPress,
  trailing,
  showChevron = false,
  crisis = false,
  style,
}: ActionListRowProps) {
  const { getPalette, getShadows } = useTheme();
  const p = getPalette(crisis);
  const s = getShadows(crisis);
  const barColor = accentColor ?? p.primary;

  return (
    <View
      style={[
        styles.rowContainer,
        s.card,
        {
          backgroundColor: p.card,
          borderColor: p.border,
          borderLeftColor: accentColor ? barColor : p.border,
          borderLeftWidth: accentColor ? 4 : 1,
        },
        style,
      ]}
    >
      {onToggleCheck && (
        <Pressable
          onPress={onToggleCheck}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: Boolean(checked) }}
          accessibilityLabel={checked ? `Mark ${title} incomplete` : `Mark ${title} complete`}
          style={styles.checkHit}
        >
          <View
            style={[
              styles.checkCircle,
              {
                borderColor: checked ? p.success : barColor,
                backgroundColor: checked ? p.success : 'transparent',
              },
            ]}
          >
            {checked && <AppIcon name="check" color={p.onSuccess} size={14} strokeWidth={3} />}
          </View>
        </Pressable>
      )}

      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : 'text'}
        accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
        style={({ pressed }) => [
          styles.rowMain,
          !onToggleCheck && { paddingLeft: SPACE[4] },
          pressed && onPress ? { opacity: OPACITY.pressed } : undefined,
        ]}
      >
        <View style={styles.rowText}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            numberOfLines={3}
            style={[
              TYPOGRAPHY.bodyStrong,
              {
                color: checked ? p.textMuted : p.textPrimary,
                textDecorationLine: checked ? 'line-through' : 'none',
              },
            ]}
          >
            {title}
          </Text>
          {subtitle && (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              numberOfLines={3}
              style={[TYPOGRAPHY.caption, { color: p.textMuted }]}
            >
              {subtitle}
            </Text>
          )}
        </View>
        {trailing}
        {showChevron && <AppIcon name="chevronRight" color={p.textMuted} size="md" />}
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    gap: SPACE[2],
  },
  panel: {
    borderWidth: 1,
    padding: SPACE[3],
    gap: SPACE[3],
  },
  panelRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE[3],
  },
  panelIcon: {
    marginTop: 1,
  },
  panelTextWrap: {
    flex: 1,
    gap: 2,
  },
  panelAction: {
    marginTop: SPACE[1],
  },
  buttonPaddingY: {
    paddingVertical: SPACE[2],
  },
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    minHeight: TOUCH_TARGET.min + 8,
  },
  checkHit: {
    width: TOUCH_TARGET.min,
    height: TOUCH_TARGET.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingVertical: SPACE[3],
    paddingRight: SPACE[3],
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
});
