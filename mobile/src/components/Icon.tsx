import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { palette } from '@/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

interface Props {
  name: IconName;
  size?: number;
  color?: string;
}

export function Icon({ name, size = 22, color = palette.text }: Props) {
  return <Ionicons name={name} size={size} color={color} />;
}
