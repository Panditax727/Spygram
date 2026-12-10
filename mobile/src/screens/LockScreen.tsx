import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Image, AppState } from 'react-native';
import { authenticate } from '@/auth/appLock';
import { Button, Icon } from '@/components';
import { palette, spacing, font, fonts } from '@/theme';

const LOGO = require('../../assets/icon.png');

interface Props {
  onUnlock: () => void;
}

export function LockScreen({ onUnlock }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoTried = useRef(false);

  const attempt = useCallback(async () => {
    setBusy(true);
    setError(null);
    const res = await authenticate();
    setBusy(false);
    if (res.success) onUnlock();
    else setError(res.message);
  }, [onUnlock]);

  // El aviso de huella solo funciona con la app en primer plano: si se abre con
  // la pantalla bloqueada, Android lo descarta. Lo lanzamos al estar activa.
  useEffect(() => {
    const tryAuto = () => {
      if (autoTried.current || AppState.currentState !== 'active') return;
      autoTried.current = true;
      void attempt();
    };
    tryAuto();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') tryAuto(); });
    return () => sub.remove();
  }, [attempt]);

  return (
    <View style={styles.container}>
      <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
      <Text style={styles.brand} accessibilityRole="header">Spy<Text style={{ color: palette.accent }}>gram</Text></Text>
      <Text style={styles.msg}>Bloqueado. Usa tu huella o rostro para entrar.</Text>
      {!!error && (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Icon name="alert-circle" size={18} color={palette.warning} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      <Button label="Desbloquear" icon="finger-print" onPress={attempt} loading={busy} style={styles.btn} />
      <Text style={styles.hint}>Si la huella falla, el aviso permite usar el PIN o patrón del teléfono.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  logo: { width: 88, height: 88, borderRadius: 24 },
  brand: { marginTop: spacing.xl, fontSize: 36, fontFamily: fonts.black, color: palette.text, letterSpacing: -0.8, includeFontPadding: false },
  msg: { marginTop: spacing.sm, color: palette.textDim, fontSize: font.body, textAlign: 'center' },
  btn: { marginTop: spacing.xxl, minWidth: 220 },
  errorBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.xl,
    padding: spacing.md, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,181,71,0.45)',
    backgroundColor: 'rgba(255,181,71,0.06)', maxWidth: 340,
  },
  errorText: { flex: 1, color: palette.text, fontSize: font.small, lineHeight: 19 },
  hint: { marginTop: spacing.lg, color: palette.textFaint, fontSize: font.small, textAlign: 'center', maxWidth: 300, lineHeight: 18 },
});
