import React from 'react';
import {
  ActivityIndicator,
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

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'emergency'
  | 'success';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  leftIcon?: IconName;
  rightIcon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  crisis?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size,
  icon,
  leftIcon,
  rightIcon,
  disabled = false,
  loading = false,
  fullWidth = true,
  crisis = false,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { getPalette, reduceMotion } = useTheme();
  const p = getPalette(crisis);

  const resolvedSize: ButtonSize =
    size ?? (crisis || variant === 'emergency' || variant === 'success' ? 'lg' : 'md');

  const height =
    resolvedSize === 'lg'
      ? COMPONENT_TOKENS.button.heightLg
      : resolvedSize === 'sm'
        ? COMPONENT_TOKENS.button.heightSm
        : COMPONENT_TOKENS.button.heightMd;

  const paletteMap: Record<ButtonVariant, { bg: string; fg: string; border: string; bw: number }> = {
    primary: { bg: p.primary, fg: p.onPrimary, border: p.primary, bw: 0 },
    secondary: { bg: p.elevated, fg: p.textPrimary, border: p.border, bw: 1 },
    outline: { bg: 'transparent', fg: p.primary, border: p.primary, bw: 1.5 },
    ghost: { bg: 'transparent', fg: p.textSecondary, border: 'transparent', bw: 0 },
    emergency: { bg: p.emergencyCall, fg: '#FFFFFF', border: p.emergencyCall, bw: 0 },
    success: { bg: p.success, fg: p.onSuccess, border: p.success, bw: 0 },
  };

  const c = paletteMap[variant];
  const isBlocked = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isBlocked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isBlocked, busy: loading }}
      hitSlop={resolvedSize === 'sm' ? 4 : 0}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: height,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          backgroundColor: c.bg,
          borderColor: c.border,
          borderWidth: c.bw,
          opacity: disabled ? OPACITY.disabled : pressed ? OPACITY.pressed : 1,
          transform: !reduceMotion && pressed ? [{ scale: 0.985 }] : [],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={c.fg} />
      ) : (
        <>
          {icon}
          {!icon && leftIcon && (
            <AppIcon name={leftIcon} color={c.fg} size={resolvedSize === 'lg' ? 20 : 18} crisis={crisis} />
          )}
        </>
      )}
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        numberOfLines={2}
        style={[
          resolvedSize === 'lg' && crisis ? TYPOGRAPHY.buttonCrisis : TYPOGRAPHY.button,
          { color: c.fg, textAlign: 'center', flexShrink: 1 },
        ]}
      >
        {label}
      </Text>
      {!loading && rightIcon && (
        <AppIcon name={rightIcon} color={c.fg} size={resolvedSize === 'lg' ? 20 : 18} crisis={crisis} />
      )}
    </Pressable>
  );
}

export interface IconButtonProps {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  size?: number;
  disabled?: boolean;
  crisis?: boolean;
  badgeDot?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Accessible icon-only button guaranteeing a minimum 48x48dp touch area.
 */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  color,
  backgroundColor = 'transparent',
  borderColor,
  size = 22,
  disabled = false,
  crisis = false,
  badgeDot = false,
  accessibilityHint,
  style,
}: IconButtonProps) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor,
          borderColor: borderColor ?? 'transparent',
          borderWidth: borderColor ? 1 : 0,
          opacity: disabled ? OPACITY.disabled : pressed ? OPACITY.pressed : 1,
        },
        style,
      ]}
    >
      <AppIcon name={icon} color={color ?? p.textPrimary} size={size} crisis={crisis} />
      {badgeDot && (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.dot, { backgroundColor: p.emergency, borderColor: p.card }]}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
    paddingHorizontal: COMPONENT_TOKENS.button.paddingX,
    borderRadius: COMPONENT_TOKENS.button.radius,
  },
  iconButton: {
    width: TOUCH_TARGET.min,
    height: TOUCH_TARGET.min,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
