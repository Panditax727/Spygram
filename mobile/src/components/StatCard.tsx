import React, { useRef } from 'react';
import { Text, StyleSheet, Pressable, Animated, View, DimensionValue } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { palette, radius, spacing, font, gradients, glow, fonts } from '@/theme';

type Tone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

const toneColor: Record<Tone, string> = {
  default: palette.text,
  accent: palette.accent,
  success: palette.success,
  warning: palette.warning,
  danger: palette.danger,
};

interface Props {
  label: string;
  value: number | string;
  tone?: Tone;
  onPress?: () => void;
  width?: DimensionValue;
}

export function StatCard({ label, value, tone = 'default', onPress, width = '48%' }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 6 }).start();

  const accent = toneColor[tone];
  const emphasized = tone !== 'default';

  const inner = (
    <LinearGradient
      colors={emphasized ? (gradients.cardHi) : (gradients.card)}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.card}
    >
      <View style={[styles.bar, { backgroundColor: accent }]} />
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
      <Text style={[styles.value, { color: accent }]}>{value}</Text>
    </LinearGradient>
  );

  if (onPress) {
    return (
      <Animated.View style={[{ width, transform: [{ scale }] }, emphasized && glow.soft]}>
        <Pressable
          onPress={onPress}
          onPressIn={() => spring(0.97)}
          onPressOut={() => spring(1)}
        >
          {inner}
        </Pressable>
      </Animated.View>
    );
  }
  return <View style={[{ width }, emphasized && glow.soft]}>{inner}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
  },
  bar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: radius.md,
    borderBottomLeftRadius: radius.md,
  },
  label: { color: palette.textDim, fontSize: font.small, marginBottom: spacing.xs },
  value: { fontSize: 26, fontFamily: fonts.extrabold },
});
