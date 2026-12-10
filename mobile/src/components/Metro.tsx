import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing, AccessibilityInfo } from 'react-native';
import { palette, spacing, font, fonts, lines, LineKey } from '@/theme';
import { Icon, IconName } from './Icon';

/** Insignia circular de cada lista, con su color e icono. */
export function LineBadge({ line, size = 36 }: { line: LineKey; size?: number }) {
  const l = lines[line];
  return (
    <View
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: l.color }]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Icon name={l.icon as IconName} size={Math.round(size * 0.5)} color="#1A0A12" />
    </View>
  );
}

interface LineRowProps {
  line: LineKey;
  count: number | string;
  delta?: 'up' | 'down';
  onPress?: () => void;
  last?: boolean;
}

/** Fila de línea: insignia, nombre, descripción y numeral grande. */
export function LineRow({ line, count, delta, onPress, last }: LineRowProps) {
  const l = lines[line];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${l.label}: ${count}. ${l.hint}`}
      android_ripple={{ color: 'rgba(251,241,245,0.08)' }}
      style={[styles.row, !last && styles.rowRule]}
    >
      <LineBadge line={line} />
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{l.label}</Text>
        <Text style={styles.rowHint} numberOfLines={1}>{l.hint}</Text>
      </View>
      <Text style={styles.rowNum}>{count}</Text>
      {delta && (
        <Icon
          name={delta === 'up' ? 'caret-up' : 'caret-down'}
          size={14}
          color={delta === 'up' ? palette.success : palette.danger}
        />
      )}
      {onPress && <Icon name="chevron-forward" size={18} color={palette.textFaint} />}
    </Pressable>
  );
}

export interface Stop {
  key: string;
  label: string;
  detail?: string;
}

interface RouteProps {
  stops: Stop[];
  /** Índice de la estación actual; -1 = sin empezar, stops.length = recorrido completo. */
  current: number;
  color?: string;
}

/**
 * Recorrido vertical de estaciones. El trazo se rellena hasta la estación
 * actual con un avance suave (o instantáneo si el sistema reduce animaciones).
 */
export function RouteTracker({ stops, current, color = palette.accent }: RouteProps) {
  const fill = useRef(new Animated.Value(0)).current;
  const target = stops.length <= 1 ? 0 : Math.max(0, Math.min(current, stops.length - 1)) / (stops.length - 1);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        fill.setValue(target);
        return;
      }
      Animated.timing(fill, {
        toValue: target,
        duration: 520,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }).start();
    });
    return () => { cancelled = true; };
  }, [fill, target]);

  const height = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.route}>
      <View style={styles.trackWrap} pointerEvents="none">
        <View style={styles.track} />
        <Animated.View style={[styles.trackFill, { height, backgroundColor: color }]} />
      </View>
      {stops.map((s, i) => {
        const done = i < current;
        const now = i === current;
        const state = done ? 'hecha' : now ? 'en curso' : 'pendiente';
        return (
          <View
            key={s.key}
            style={styles.stop}
            accessible
            accessibilityLabel={`${s.label}, ${state}${s.detail ? `, ${s.detail}` : ''}`}
          >
            <View
              style={[
                styles.dot,
                { borderColor: done || now ? color : palette.borderStrong },
                now && { backgroundColor: color },
              ]}
            />
            <Text style={[styles.stopLabel, !(done || now) && styles.stopTodo]}>{s.label}</Text>
            {!!s.detail && <Text style={styles.stopDetail}>{s.detail}</Text>}
          </View>
        );
      })}
    </View>
  );
}

/** Encabezado de sección: título a la izquierda, nota a la derecha. */
export function SectionHeader({ title, note }: { title: string; note?: string }) {
  return (
    <View style={styles.section} accessibilityRole="header">
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!note && <Text style={styles.sectionNote}>{note}</Text>}
    </View>
  );
}

const DOT = 22;
const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },

  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 68, paddingVertical: spacing.sm },
  rowRule: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: palette.border },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.title, includeFontPadding: false },
  rowHint: { color: palette.textDim, fontSize: font.small },
  rowNum: {
    color: palette.text,
    fontFamily: fonts.black,
    fontSize: 30,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },

  route: { position: 'relative', marginLeft: 2 },
  trackWrap: { position: 'absolute', left: DOT / 2 - 3, top: DOT / 2 + 6, bottom: DOT / 2 + 6, width: 6 },
  track: { ...StyleSheet.absoluteFillObject, borderRadius: 3, backgroundColor: palette.borderStrong },
  trackFill: { position: 'absolute', left: 0, right: 0, top: 0, borderRadius: 3 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, height: 34, marginVertical: 3 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 5, backgroundColor: palette.bgAlt },
  stopLabel: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.title, includeFontPadding: false },
  stopTodo: { color: palette.textFaint },
  stopDetail: {
    marginLeft: 'auto',
    color: palette.textDim,
    fontSize: font.small,
    fontVariant: ['tabular-nums'],
  },

  section: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.sm,
  },
  sectionTitle: { color: palette.text, fontFamily: fonts.extrabold, fontSize: font.h2, includeFontPadding: false },
  sectionNote: { color: palette.textDim, fontSize: font.small },
});
