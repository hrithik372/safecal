import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import {
  COMPONENT_TOKENS,
  MAX_FONT_SCALE,
  RADIUS,
  SPACE,
  TOUCH_TARGET,
  TYPOGRAPHY,
} from '@/theme/tokens';
import { AppIcon, type IconName } from './AppIcon';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  helperText?: string;
  errorText?: string | null;
  leftIcon?: IconName;
  required?: boolean;
  crisis?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Accessible form field with label placed above the control (never floating placeholder).
 */
export function TextField({
  label,
  helperText,
  errorText,
  leftIcon,
  required = false,
  crisis = false,
  multiline = false,
  containerStyle,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);
  const [focused, setFocused] = useState(false);

  const borderColor = errorText
    ? p.emergency
    : focused
      ? p.focusRing
      : p.borderStrong;

  return (
    <View style={[styles.field, containerStyle]}>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[TYPOGRAPHY.bodyStrong, { color: p.textPrimary }]}
      >
        {label}
        {required ? <Text style={{ color: p.emergency }}> *</Text> : null}
      </Text>

      <View
        style={[
          styles.inputWrap,
          {
            minHeight: multiline
              ? COMPONENT_TOKENS.input.multilineMinHeight
              : COMPONENT_TOKENS.input.height,
            backgroundColor: p.input,
            borderColor,
            borderWidth: focused || Boolean(errorText) ? 2 : 1,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}
      >
        {leftIcon && (
          <View style={multiline ? { marginTop: 12 } : undefined}>
            <AppIcon
              name={leftIcon}
              color={errorText ? p.emergency : focused ? p.focusRing : p.textMuted}
              size="md"
              crisis={crisis}
            />
          </View>
        )}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={p.textMuted}
          multiline={multiline}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              color: p.textPrimary,
              textAlignVertical: multiline ? 'top' : 'center',
              paddingVertical: multiline ? SPACE[3] : SPACE[2],
            },
          ]}
          {...rest}
        />
      </View>

      {errorText ? (
        <View
          accessibilityLiveRegion="polite"
          style={styles.errorRow}
        >
          <AppIcon name="xCircle" color={p.emergency} size={14} crisis={crisis} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: p.emergency, flex: 1 }]}
          >
            {errorText}
          </Text>
        </View>
      ) : helperText ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.caption, { color: p.textMuted }]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

export interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  crisis?: boolean;
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = 'Search...',
  accessibilityLabel = 'Search',
  crisis = false,
}: SearchInputProps) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.inputWrap,
        {
          height: COMPONENT_TOKENS.input.height,
          backgroundColor: p.card,
          borderColor: focused ? p.focusRing : p.border,
          borderWidth: focused ? 2 : 1,
        },
      ]}
    >
      <AppIcon name="search" color={focused ? p.focusRing : p.textMuted} size="md" crisis={crisis} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={p.textMuted}
        accessibilityLabel={accessibilityLabel}
        returnKeyType="search"
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { color: p.textPrimary }]}
      />
      {value.length > 0 && (
        <Pressable
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={10}
          style={styles.clearBtn}
        >
          <AppIcon name="x" color={p.textMuted} size={18} />
        </Pressable>
      )}
    </View>
  );
}

export interface ChipOption<T extends string> {
  id: T;
  label: string;
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  scrollable = true,
  crisis = false,
}: {
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (next: T) => void;
  scrollable?: boolean;
  crisis?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  const items = options.map((opt) => {
    const selected = opt.id === value;
    return (
      <Pressable
        key={opt.id}
        onPress={() => onChange(opt.id)}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={opt.label}
        hitSlop={6}
        style={[
          styles.chip,
          {
            backgroundColor: selected ? p.primary : p.card,
            borderColor: selected ? p.primary : p.border,
          },
        ]}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[
            TYPOGRAPHY.badge,
            { color: selected ? p.onPrimary : p.textSecondary },
          ]}
        >
          {opt.label}
        </Text>
      </Pressable>
    );
  });

  if (!scrollable) {
    return <View style={styles.chipWrap}>{items}</View>;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
    >
      {items}
    </ScrollView>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  crisis = false,
}: {
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (next: T) => void;
  crisis?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.segmented, { backgroundColor: p.elevated }]}
    >
      {options.map((opt) => {
        const selected = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            onPress={() => onChange(opt.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[
              styles.segItem,
              { backgroundColor: selected ? p.card : 'transparent' },
            ]}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[
                TYPOGRAPHY.caption,
                {
                  color: selected ? p.textPrimary : p.textMuted,
                  fontWeight: selected ? '600' : '500',
                },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({
  label,
  description,
  value,
  onValueChange,
  icon,
  crisis = false,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  icon?: IconName;
  crisis?: boolean;
}) {
  const { getPalette } = useTheme();
  const p = getPalette(crisis);

  return (
    <View style={styles.toggleRow}>
      {icon && <AppIcon name={icon} color={p.primary} size="md" crisis={crisis} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[TYPOGRAPHY.bodyStrong, { color: p.textPrimary }]}
        >
          {label}
        </Text>
        {description && (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[TYPOGRAPHY.caption, { color: p.textSecondary }]}
          >
            {description}
          </Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        trackColor={{ false: p.borderStrong, true: p.primary }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: SPACE[2],
  },
  inputWrap: {
    flexDirection: 'row',
    borderRadius: COMPONENT_TOKENS.input.radius,
    paddingHorizontal: COMPONENT_TOKENS.input.paddingX,
    gap: SPACE[2],
  },
  input: {
    flex: 1,
    fontSize: 15,
    minHeight: TOUCH_TARGET.min - 4,
  },
  clearBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipRow: {
    gap: SPACE[2],
    paddingVertical: 2,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[2],
  },
  chip: {
    minHeight: COMPONENT_TOKENS.chip.minHeight,
    paddingHorizontal: COMPONENT_TOKENS.chip.paddingX,
    borderRadius: COMPONENT_TOKENS.chip.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADIUS.md,
  },
  segItem: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    minHeight: TOUCH_TARGET.min,
  },
});
