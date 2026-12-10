import React from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { palette, spacing } from '@/theme';

interface Props {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

/** Fondo de andén plano. El header de la pestaña ya aplica el margen seguro superior. */
export function Screen({ children, scroll = false, padded = true, refreshing, onRefresh }: Props) {
  const inner = padded ? styles.padded : undefined;
  if (scroll) {
    return (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[inner, styles.scrollEnd]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={palette.text}
              colors={[palette.onAccent]}
              progressBackgroundColor={palette.accent}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.flex, inner]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.bg },
  padded: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  scrollEnd: { paddingBottom: spacing.xxl },
});
