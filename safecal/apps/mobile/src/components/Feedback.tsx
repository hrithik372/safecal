import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import {
  ANIMATION,
  COMPONENT_TOKENS,
  MAX_FONT_SCALE,
  RADIUS,
  SPACE,
  TYPOGRAPHY,
} from '@/theme/tokens';
import { AppIcon, type IconName } from './AppIcon';
import { Button } from './Buttons';
import { InfoPanel } from './Cards';

export function LoadingIndicator({
  label = 'Loading...',
  crisis = false,
  fullScreen = false,
}: {
  label?: string;
  crisis?: boolean;
  fullScreen?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[
        styles.loadingWrap,
        fullScreen ? { flex: 1, backgroundColor: p.canvas } : undefined,
      ]}
    >
      <ActivityIndicator size="large" color={p.primary} />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[TYPOGRAPHY.caption, { color: p.textSecondary }]}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * Accessible skeleton block that automatically disables pulse motion when
 * the user enables OS Reduce Motion.
 */
export function SkeletonBlock({
  width = '100%',
  height = 16,
  radius = RADIUS.sm,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette, reduceMotion } = useTheme();
  const opacity = useRef(new Animated.Value(reduceMotion ? 0.7 : 0.45)).current;

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.7);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: ANIMATION.skeletonPulse / 2,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: ANIMATION.skeletonPulse / 2,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: palette.elevated,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <View style={styles.skeletonList}>
      {Array.from({ length: rows }).map((_, idx) => (
        <SkeletonBlock key={idx} height={64} radius={RADIUS.md} />
      ))}
    </View>
  );
}

export function EmptyState({
  icon = 'shieldCheck',
  title,
  message,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  crisis = false,
}: {
  icon?: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  crisis?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <View
      style={[
        styles.emptyWrap,
        { backgroundColor: p.card, borderColor: p.border },
      ]}
    >
      <View style={[styles.emptyIconCircle, { backgroundColor: p.primarySoft }]}>
        <AppIcon name={icon} color={p.primary} size="xl" crisis={crisis} />
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[TYPOGRAPHY.sectionTitle, styles.centerText, { color: p.textPrimary }]}
      >
        {title}
      </Text>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[TYPOGRAPHY.body, styles.centerText, { color: p.textSecondary }]}
      >
        {message}
      </Text>
      {(actionLabel && onAction) || (secondaryLabel && onSecondaryAction) ? (
        <View style={styles.emptyActions}>
          {actionLabel && onAction && (
            <Button label={actionLabel} onPress={onAction} />
          )}
          {secondaryLabel && onSecondaryAction && (
            <Button label={secondaryLabel} variant="secondary" onPress={onSecondaryAction} />
          )}
        </View>
      ) : null}
    </View>
  );
}

export function SuccessMessage({
  title,
  message,
  action,
  crisis = false,
}: {
  title?: string;
  message: string;
  action?: React.ReactNode;
  crisis?: boolean;
}) {
  return (
    <InfoPanel
      tone="success"
      title={title}
      message={message}
      icon="checkCircle"
      action={action}
      crisis={crisis}
    />
  );
}

export function ErrorState({
  title = 'Something needs attention',
  message,
  retryLabel = 'Try Again',
  onRetry,
  secondaryLabel,
  onSecondaryAction,
  crisis = false,
}: {
  title?: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  crisis?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.emptyWrap,
        { backgroundColor: p.emergencySoft, borderColor: p.emergency },
      ]}
    >
      <View style={[styles.emptyIconCircle, { backgroundColor: p.card }]}>
        <AppIcon name="xCircle" color={p.emergency} size="xl" crisis={crisis} />
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[TYPOGRAPHY.sectionTitle, styles.centerText, { color: p.textPrimary }]}
      >
        {title}
      </Text>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[TYPOGRAPHY.body, styles.centerText, { color: p.textSecondary }]}
      >
        {message}
      </Text>
      {(onRetry || (secondaryLabel && onSecondaryAction)) && (
        <View style={styles.emptyActions}>
          {onRetry && <Button label={retryLabel} variant="secondary" onPress={onRetry} />}
          {secondaryLabel && onSecondaryAction && (
            <Button label={secondaryLabel} variant="outline" onPress={onSecondaryAction} />
          )}
        </View>
      )}
    </View>
  );
}

export function UndoSnackbar({
  message,
  actionLabel = 'UNDO',
  onAction,
  onDismiss,
  style,
}: {
  message: string;
  actionLabel?: string;
  onAction: () => void;
  onDismiss: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.snackbar, style]}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        numberOfLines={2}
        style={[TYPOGRAPHY.caption, { color: COMPONENT_TOKENS.snackbar.text, flex: 1 }]}
      >
        {message}
      </Text>
      <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.badge, { color: COMPONENT_TOKENS.snackbar.action }]}
        >
          {actionLabel}
        </Text>
      </Pressable>
      <Pressable
        onPress={onDismiss}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
      >
        <AppIcon name="x" color="#94A3B8" size={16} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[3],
    padding: SPACE[6],
  },
  skeletonList: {
    gap: SPACE[2],
  },
  emptyWrap: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACE[6],
    gap: SPACE[3],
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  emptyActions: {
    width: '100%',
    gap: SPACE[2],
    marginTop: SPACE[2],
  },
  snackbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
    borderRadius: COMPONENT_TOKENS.snackbar.radius,
    backgroundColor: COMPONENT_TOKENS.snackbar.background,
  },
});
