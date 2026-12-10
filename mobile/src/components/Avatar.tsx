import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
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

/**
 * Foto de perfil con respaldo de inicial. Las direcciones de Instagram caducan a los pocos días,
 * así que la imagen se guarda en el disco: una vez vista (o precargada tras un escaneo) se sigue
 * mostrando aunque su enlace ya no funcione.
 */
export function Avatar({ uri, seed, size = 44 }: Props) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const dim = { width: size, height: size, borderRadius: size / 2 };
  const letter = (seed.replace(/[^a-z0-9]/gi, '').charAt(0) || '@').toUpperCase();

  const fallback = (
    <View style={[styles.fallback, dim, { backgroundColor: `hsl(${hueFrom(seed)} 55% 42%)` }]}>
      <Text style={[styles.letter, { fontSize: size * 0.42 }]}>{letter}</Text>
    </View>
  );

  if (!uri || failedUri === uri) return fallback;

  return (
    <View style={dim}>
      {fallback}
      <Image
        source={{ uri }}
        style={[StyleSheet.absoluteFill, dim]}
        cachePolicy="disk"
        recyclingKey={uri}
        transition={120}
        onError={() => setFailedUri(uri)}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: palette.surface },
  letter: { color: '#fff', fontFamily: fonts.extrabold },
});
