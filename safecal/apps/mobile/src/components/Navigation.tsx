import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useResponsiveLayout, useTheme } from '@/theme/ThemeProvider';
import {
  MAX_FONT_SCALE,
  OPACITY,
  RADIUS,
  SPACE,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import { AppIcon } from './AppIcon';
import { IconButton } from './Buttons';

/**
 * Responsive screen wrapper with safe tablet max-width centering and optional
 * ScrollView + KeyboardAvoidingView behavior.
 */
export function ScreenContainer({
  children,
  scroll = true,
  crisis = false,
  keyboardAware = false,
  bottomPadding = SPACE[8],
  contentStyle,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  crisis?: boolean;
  keyboardAware?: boolean;
  bottomPadding?: number;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { getPalette } = useTheme();
  const { horizontalPadding, contentMaxWidth, isTablet } = useResponsiveLayout();
  const p = getPalette(crisis);

  const innerStyle: StyleProp<ViewStyle> = [
    styles.containerInner,
    {
      paddingHorizontal: horizontalPadding,
      paddingTop: SPACE[4],
      paddingBottom: bottomPadding,
      maxWidth: isTablet ? contentMaxWidth : undefined,
      alignSelf: isTablet ? 'center' : 'stretch',
      width: '100%',
    },
    contentStyle,
  ];

  const body = scroll ? (
    <ScrollView
      style={{ flex: 1, backgroundColor: p.canvas }}
      contentContainerStyle={innerStyle}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, backgroundColor: p.canvas }, innerStyle]}>
      {children}
    </View>
  );

  if (!keyboardAware) return body;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: p.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {body}
    </KeyboardAvoidingView>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  rightSlot,
  crisis = false,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  crisis?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <View
      style={[
        styles.header,
        { backgroundColor: p.card, borderBottomColor: p.border },
      ]}
    >
      {onBack && (
        <IconButton
          icon="chevronLeft"
          accessibilityLabel="Go back"
          onPress={onBack}
          crisis={crisis}
        />
      )}
      <View style={styles.headerText}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={1}
          style={[TYPOGRAPHY.screenTitle, { color: p.textPrimary }]}
        >
          {title}
        </Text>
        {subtitle && (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            numberOfLines={1}
            style={[TYPOGRAPHY.caption, { color: p.textMuted }]}
          >
            {subtitle}
          </Text>
        )}
      </View>
      {rightSlot}
    </View>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  crisis = false,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  crisis?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <View style={styles.sectionHeader}>
      <View style={styles.headerText}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          accessibilityRole="header"
          style={[TYPOGRAPHY.sectionTitle, { color: p.textPrimary }]}
        >
          {title}
        </Text>
        {subtitle && (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: p.textMuted }]}
          >
            {subtitle}
          </Text>
        )}
      </View>
      {actionLabel && onAction && (
        <Pressable
          onPress={onAction}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: p.primary, fontWeight: '600' }]}
          >
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/**
 * Pinned 3-action bottom navigation bar strictly for active Incident Mode.
 */
export function CrisisBar({
  emergencyNumber,
  onCallEmergency,
  onOpenContacts,
  onOpenShutoffs,
}: {
  emergencyNumber: string;
  onCallEmergency: () => void;
  onOpenContacts: () => void;
  onOpenShutoffs: () => void;
}) {
  const { incidentPalette } = useTheme();

  return (
    <View
      style={[
        styles.crisisBar,
        {
          backgroundColor: incidentPalette.card,
          borderTopColor: incidentPalette.border,
        },
      ]}
    >
      <Pressable
        onPress={onCallEmergency}
        accessibilityRole="button"
        accessibilityLabel={`Call emergency services ${emergencyNumber}`}
        style={({ pressed }) => [
          styles.callBtn,
          {
            backgroundColor: incidentPalette.emergencyCall,
            opacity: pressed ? OPACITY.pressed : 1,
          },
        ]}
      >
        <AppIcon name="phone" color="#FFFFFF" size={18} strokeWidth={2.5} crisis />
        <Text
          maxFontSizeMultiplier={1.4}
          style={[TYPOGRAPHY.buttonCrisis, { color: '#FFFFFF' }]}
        >
          CALL {emergencyNumber}
        </Text>
      </Pressable>

      <Pressable
        onPress={onOpenContacts}
        accessibilityRole="button"
        accessibilityLabel="Open emergency contacts"
        style={({ pressed }) => [
          styles.utilBtn,
          {
            backgroundColor: incidentPalette.elevated,
            borderColor: incidentPalette.border,
            opacity: pressed ? OPACITY.pressed : 1,
          },
        ]}
      >
        <AppIcon name="shield" color={incidentPalette.textPrimary} size={16} crisis />
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={[TYPOGRAPHY.badge, { color: incidentPalette.textPrimary }]}
        >
          Contacts
        </Text>
      </Pressable>

      <Pressable
        onPress={onOpenShutoffs}
        accessibilityRole="button"
        accessibilityLabel="Open utility shut-off guides"
        style={({ pressed }) => [
          styles.utilBtn,
          {
            backgroundColor: incidentPalette.elevated,
            borderColor: incidentPalette.border,
            opacity: pressed ? OPACITY.pressed : 1,
          },
        ]}
      >
        <AppIcon name="alertTriangle" color={incidentPalette.warning} size={16} crisis />
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={[TYPOGRAPHY.badge, { color: incidentPalette.textPrimary }]}
        >
          Shut-offs
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  containerInner: {
    gap: SPACE[3],
    flexGrow: 1,
  },
  header: {
    minHeight: TOUCH_TARGET.header,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[3],
    paddingVertical: SPACE[2],
    borderBottomWidth: 1,
  },
  headerText: {
    flex: 1,
    gap: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACE[1],
  },
  crisisBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    padding: SPACE[3],
    paddingBottom: SPACE[4],
    borderTopWidth: 1,
    minHeight: TOUCH_TARGET.crisisBar,
  },
  callBtn: {
    flex: 2,
    minHeight: 52,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
  },
  utilBtn: {
    flex: 1,
    minHeight: 52,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
});
