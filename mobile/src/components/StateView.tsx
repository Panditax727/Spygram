import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Button } from './Button';
import { Icon, IconName } from './Icon';
import { palette, spacing, font, fonts } from '@/theme';

interface Props {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'neutral' | 'error';
}

/** Vista reutilizable para estados vacíos o de error. */
export function StateView({ icon = 'information-circle-outline', title, message, actionLabel, onAction, tone = 'neutral' }: Props) {
  return (
    <View style={styles.container}>
      <Icon name={icon} size={44} color={tone === 'error' ? palette.danger : palette.textFaint} />
      <Text style={styles.title}>{title}</Text>
      {!!message && <Text style={styles.message}>{message}</Text>}
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} variant="secondary" style={{ marginTop: spacing.lg }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.sm },
  title: { color: palette.text, fontFamily: fonts.bold, fontSize: font.title, textAlign: 'center' },
  message: { color: palette.textDim, fontSize: font.small, textAlign: 'center', lineHeight: 20 },
});
