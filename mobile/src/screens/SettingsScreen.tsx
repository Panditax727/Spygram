import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, Switch, Pressable, Linking, Image, ActivityIndicator } from 'react-native';
import { useAuthStore } from '@/state/authStore';
import { useScanStore } from '@/state/scanStore';
import { isBiometricAvailable, isLockEnabled, setLockEnabled, authenticate } from '@/auth/appLock';
import { Screen, Button, Avatar, Icon, IconName, SectionHeader } from '@/components';
import { palette, spacing, radius, font, fonts } from '@/theme';
import { useUpdateStore } from '@/state/updateStore';
import { currentVersion } from '@/services/updater';

const LOGO = require('../../assets/icon.png');

const AUTHOR = 'Panditax727';
const REPO_URL = 'https://github.com/Panditax727/Spygram';
const AUTHOR_URL = 'https://github.com/Panditax727';


function LinkRow({ icon, label, sub, url }: { icon: IconName; label: string; sub?: string; url: string }) {
  return (
    <Pressable
      style={styles.linkRow}
      android_ripple={{ color: 'rgba(251,241,245,0.08)' }}
      onPress={() => Linking.openURL(url)}
      accessibilityRole="link"
    >
      <Icon name={icon} size={22} color={palette.text} />
      <View style={{ flex: 1 }}>
        <Text style={styles.linkLabel}>{label}</Text>
        {!!sub && <Text style={styles.linkSub}>{sub}</Text>}
      </View>
      <Icon name="open-outline" size={18} color={palette.textDim} />
    </Pressable>
  );
}

export function SettingsScreen() {
  const { session, profile, logout } = useAuthStore();
  const clearLogs = useScanStore((s) => s.clearLogs);

  const [bioAvailable, setBioAvailable] = useState(false);
  const [lockOn, setLockOn] = useState(false);

  useEffect(() => {
    (async () => {
      setBioAvailable(await isBiometricAvailable());
      setLockOn(await isLockEnabled());
    })();
  }, []);

  const toggleLock = async (next: boolean) => {
    if (next) {
      const res = await authenticate();
      if (!res.success) {
        if (res.message) Alert.alert('No se activó el bloqueo', res.message);
        return;
      }
    }
    await setLockEnabled(next);
    setLockOn(next);
  };

  const tips = [
    'Menos de 100–150 unfollows al día.',
    'Tandas de 30–40, separadas por horas.',
    'Modo «Muy seguro» en cuentas nuevas.',
    'Si Instagram te avisa, espera 24–48 h.',
  ];

  return (
    <Screen scroll>
      {profile && (
        <View style={styles.account}>
          <Avatar uri={profile.pic} seed={profile.username} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={styles.accountName} numberOfLines={1}>@{profile.username}</Text>
            {!!profile.fullName && <Text style={styles.accountSub} numberOfLines={1}>{profile.fullName}</Text>}
          </View>
        </View>
      )}

      <SectionHeader title="Cuenta" />
      <View style={styles.group}>
        <View style={styles.item}>
          <Text style={styles.itemLabel}>ID de usuario</Text>
          <Text style={styles.itemValue} selectable>{session?.ds_user_id || '—'}</Text>
        </View>
        <View style={[styles.item, styles.itemLast]}>
          <Text style={styles.itemLabel}>Sesión guardada</Text>
          <Text style={styles.itemValue}>
            {session ? new Date(session.savedAt).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
          </Text>
        </View>
      </View>
      <View style={styles.btnRow}>
        <Button label="Vaciar registro" variant="secondary" icon="trash-outline" onPress={clearLogs} />
        <Button
          label="Cerrar sesión"
          variant="tonal"
          icon="log-out-outline"
          onPress={() =>
            Alert.alert('¿Cerrar sesión?', 'Se borrarán las cookies cifradas de este teléfono. Tus escaneos guardados se conservan.', [
              { text: 'Cancelar' },
              { text: 'Cerrar sesión', style: 'destructive', onPress: () => logout() },
            ])
          }
        />
      </View>

      <SectionHeader title="Seguridad" />
      <Pressable
        style={[styles.group, styles.switchRow]}
        onPress={() => bioAvailable && toggleLock(!lockOn)}
        disabled={!bioAvailable}
        accessibilityRole="switch"
        accessibilityState={{ checked: lockOn, disabled: !bioAvailable }}
      >
        <Icon name="finger-print" size={24} color={bioAvailable ? palette.text : palette.textFaint} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>Bloqueo con huella o rostro</Text>
          <Text style={styles.rowSub}>
            {bioAvailable ? 'Pide autenticación al abrir Spygram.' : 'No disponible: configura huella o rostro en tu teléfono.'}
          </Text>
        </View>
        <Switch
          value={lockOn}
          onValueChange={toggleLock}
          disabled={!bioAvailable}
          trackColor={{ false: palette.borderStrong, true: palette.accent }}
          thumbColor={lockOn ? palette.text : palette.textDim}
        />
      </Pressable>

      <View style={styles.tips}>
        <View style={styles.tipsHead}>
          <Icon name="shield-checkmark" size={20} color={palette.warning} />
          <Text style={styles.tipsTitle}>Para no arriesgar tu cuenta</Text>
        </View>
        {tips.map((t) => (
          <View key={t} style={styles.tip}>
            <View style={styles.tipDot} />
            <Text style={styles.tipText}>{t}</Text>
          </View>
        ))}
      </View>

      <SectionHeader title="Acerca de" />
      <View style={styles.group}>
        <View style={styles.brandRow}>
          <Image source={LOGO} style={styles.logo} />
          <View style={{ flex: 1 }}>
            <Text style={styles.brand}>Spygram</Text>
            <Text style={styles.tagline}>Analizador de seguidores de Instagram</Text>
          </View>
          <Text style={styles.version}>v{currentVersion()}</Text>
        </View>
        <View style={styles.divider} />
        <UpdateRow />
        <View style={styles.divider} />
        <LinkRow icon="person-circle-outline" label={`Creado por ${AUTHOR}`} sub="Ver perfil en GitHub" url={AUTHOR_URL} />
        <LinkRow icon="logo-github" label="Código fuente" sub="github.com/Panditax727/Spygram" url={REPO_URL} />
      </View>

      <Text style={styles.legal}>
        © 2026 {AUTHOR}. Spygram no está afiliado, asociado ni respaldado por Instagram ni Meta Platforms, Inc.
        «Instagram» es una marca registrada de Meta Platforms, Inc. Úsalo bajo tu responsabilidad.
      </Text>
    </Screen>
  );
}

function UpdateRow() {
  const { status, info, error, lastChecked, check, openSheet } = useUpdateStore();
  const available = !!info && (status === 'available' || status === 'downloading' || status === 'installing' || (status === 'error' && !!info));
  let sub = 'Busca la última versión publicada en GitHub';
  if (status === 'checking') sub = 'Buscando…';
  else if (available && info) sub = `Versión ${info.version} lista para instalar`;
  else if (status === 'uptodate') sub = `Estás al día${lastChecked ? ` · revisado ${new Date(lastChecked).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''}`;
  else if (status === 'error' && error) sub = error;

  return (
    <Pressable
      style={styles.linkRow}
      android_ripple={{ color: 'rgba(251,241,245,0.08)' }}
      onPress={() => (available ? openSheet() : check(true))}
      disabled={status === 'checking'}
      accessibilityRole="button"
      accessibilityHint={available ? 'Abre la actualización' : 'Busca una versión nueva'}
    >
      <Icon name={available ? 'arrow-down-circle' : 'refresh'} size={22} color={available ? palette.accent : palette.text} />
      <View style={{ flex: 1 }}>
        <Text style={styles.linkLabel}>{available ? 'Actualización disponible' : 'Buscar actualizaciones'}</Text>
        <Text style={[styles.linkSub, status === 'error' && { color: palette.warning }]}>{sub}</Text>
      </View>
      {status === 'checking' ? (
        <ActivityIndicator color={palette.textDim} size="small" />
      ) : available ? (
        <View style={styles.newBadge}><Text style={styles.newBadgeText}>Nueva</Text></View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  newBadge: { backgroundColor: palette.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  newBadgeText: { color: palette.onAccent, fontFamily: fonts.extrabold, fontSize: font.tiny },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.sm },
  accountName: { color: palette.text, fontFamily: fonts.extrabold, fontSize: font.h2, includeFontPadding: false },
  accountSub: { color: palette.textDim, fontSize: font.body, marginTop: 2 },

  group: {
    backgroundColor: palette.bgAlt, borderRadius: radius.lg,
    paddingHorizontal: spacing.lg, borderWidth: 1, borderColor: palette.border,
  },
  item: { minHeight: 56, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: palette.border, paddingVertical: spacing.sm },
  itemLast: { borderBottomWidth: 0 },
  itemLabel: { color: palette.textDim, fontSize: font.small },
  itemValue: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.body, marginTop: 2, fontVariant: ['tabular-nums'] },
  btnRow: { gap: spacing.sm, marginTop: spacing.md },

  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowTitle: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.body },
  rowSub: { color: palette.textDim, fontSize: font.small, marginTop: 2, lineHeight: 18 },

  tips: {
    marginTop: spacing.md, padding: spacing.lg, borderRadius: radius.lg,
    borderWidth: 1, borderColor: 'rgba(255,181,71,0.45)', backgroundColor: 'rgba(255,181,71,0.06)', gap: spacing.sm,
  },
  tipsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 2 },
  tipsTitle: { color: palette.warning, fontFamily: fonts.extrabold, fontSize: font.body },
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.warning },
  tipText: { flex: 1, color: palette.text, fontSize: font.small, lineHeight: 18 },

  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  logo: { width: 44, height: 44, borderRadius: 12 },
  brand: { color: palette.text, fontFamily: fonts.black, fontSize: font.h2, includeFontPadding: false },
  tagline: { color: palette.textDim, fontSize: font.small, marginTop: 2 },
  version: { color: palette.textDim, fontSize: font.small, fontVariant: ['tabular-nums'] },
  divider: { height: 1, backgroundColor: palette.border },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  linkLabel: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.body },
  linkSub: { color: palette.textDim, fontSize: font.small, marginTop: 1 },
  legal: {
    marginTop: spacing.xl, color: palette.textFaint,
    fontSize: font.tiny, lineHeight: 17, textAlign: 'center',
  },
});
