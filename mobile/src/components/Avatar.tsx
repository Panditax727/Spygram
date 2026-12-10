import React, { useState } from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { palette, fonts } from '@/theme';

function hueFrom(seed: string): number {
  let hue = 0;
  for (const c of seed) hue = (hue * 31 + c.charCodeAt(0)) % 360;
  return hue;
}

interface Props {
  uri?: string;
  seed: string;
  size?: number;
}

export function Avatar({ uri, seed, size = 44 }: Props) {
  const [failed, setFailed] = useState(false);
  const dim = { width: size, height: size, borderRadius: size / 2 };

  if (!uri || failed) {
    const letter = (seed.replace(/[^a-z0-9]/gi, '').charAt(0) || '@').toUpperCase();
    return (
      <View style={[styles.fallback, dim, { backgroundColor: `hsl(${hueFrom(seed)} 55% 42%)` }]}>
        <Text style={[styles.letter, { fontSize: size * 0.42 }]}>{letter}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[styles.img, dim]}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  img: { backgroundColor: palette.surface },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: '#fff', fontFamily: fonts.extrabold },
});
