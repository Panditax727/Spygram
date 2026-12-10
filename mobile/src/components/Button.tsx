import React from 'react';
import { Text, StyleSheet, Pressable, ActivityIndicator, ViewStyle, View } from 'react-native';
import { palette, radius, spacing, font, fonts } from '@/theme';
import { Icon, IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'danger' | 'tonal';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  style?: ViewStyle;
}

const BG: Record<Variant, string> = {
  primary: palette.accent,
  danger: palette.danger,
  tonal: palette.accentDim,
  secondary: 'transparent',
};
const FG: Record<Variant, string> = {
  primary: palette.onAccent,
  danger: '#FFFFFF',
  tonal: palette.text,
  secondary: palette.text,
};

/** Botón pastilla Material 3 (filled / tonal / outlined) en la paleta del andén. */
export function Button({ label, onPress, variant = 'primary', disabled, loading, icon, style }: Props) {
  const isDisabled = disabled || loading;
  const fg = FG[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      android_ripple={{ color: variant === 'primary' ? 'rgba(42,6,20,0.18)' : 'rgba(251,241,245,0.12)', borderless: false }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: BG[variant] },
        variant === 'secondary' && styles.outlined,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={18} color={fg} />}
          <Text style={[styles.label, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  outlined: { borderWidth: 1, borderColor: palette.borderStrong },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.4 },
  label: { fontFamily: fonts.extrabold, fontSize: font.title, letterSpacing: 0.1, includeFontPadding: false },
});
