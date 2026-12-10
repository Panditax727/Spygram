import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Switch, Alert, Pressable, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useAuthStore } from '@/state/authStore';
import { useScanStore } from '@/state/scanStore';
import { useConfigStore } from '@/state/configStore';
import { InstagramClient } from '@/api/client';
import { runScan } from '@/services/scanner';
import { fetchCurrentUser, FullProfile } from '@/api/instagram';
import { getWhitelist } from '@/db/repositories';
import { prefetchAvatars } from '@/services/avatars';
import { toFriendlyError } from '@/utils/errors';
import { confirmAlert } from '@/utils/confirm';
import {
  checkScanAllowed, recordScan, registerBlockSignal, getActiveCooldown, formatWhen, RATE_LIMIT_COOLDOWN,
} from '@/services/safety';
import { ensureNotificationSetup, showScanProgress, clearScanProgress } from '@/services/notifications';
import { Screen, Button, Icon, LineRow, RouteTracker, SectionHeader, Stop } from '@/components';
import { palette, spacing, radius, font, fonts } from '@/theme';

const LOGO = require('../../assets/icon.png');

const PHASE_LABEL: Record<string, string> = {
  following: 'Leyendo a quién sigues',
  followers: 'Leyendo quién te sigue',
  comparing: 'Comparando resultados',
};

export function HomeScreen() {
  const navigation = useNavigation<any>();
  const { session, profile, setProfile, logout } = useAuthStore();
  const {
    scanning, progress, logs, phase, liveFollowing, liveFollowers,
    setScanning, setResult, setPhase, setLive, addLog, clearLogs, setWhitelist, setTab, whitelist,
  } = useScanStore();
  const insets = useSafeAreaInsets();
  const config = useConfigStore();
  const [showOptions, setShowOptions] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [cooldown, setCooldown] = useState<{ until: number; reason: string } | null>(null);
  const abortRef = useRef({ aborted: false });

  useEffect(() => {
    if (session) getWhitelist(session.ds_user_id).then(setWhitelist);
  }, [session, setWhitelist]);

  const refreshSafety = useCallback(() => {
    if (session) getActiveCooldown(session.ds_user_id).then(setCooldown);
  }, [session]);

  useEffect(() => { refreshSafety(); }, [refreshSafety]);

  const stop = useCallback(() => {
    abortRef.current.aborted = true;
    addLog('Deteniendo escaneo…');
  }, [addLog]);

  const openList = useCallback((tab: 'nofollow' | 'fans' | 'lost' | 'new' | 'wl') => {
    setTab(tab);
    navigation.navigate('Listas');
  }, [setTab, navigation]);

  const scan = useCallback(async () => {
    if (!session || scanning) return;
    if (!config.scanFollowing && !config.scanFollowers) {
      Alert.alert('Nada que escanear', 'Activa al menos "seguidos" o "seguidores" en las opciones.');
      return;
    }
    // Freno de seguridad: evita escanear demasiado seguido o durante una pausa.
    const safety = await checkScanAllowed(session.ds_user_id);
    if (safety.status === 'blocked') {
      Alert.alert(safety.title, safety.message);
      refreshSafety();
      return;
    }
    if (safety.status === 'warn') {
      const ok = await confirmAlert(safety.title, safety.message, 'Escanear igual');
      if (!ok) return;
    }
    clearLogs();
    setScanning(true);
    setPhase('following');
    setLive('following', 0);
    setLive('followers', 0);
    abortRef.current = { aborted: false };
    if (config.keepAwakeWhileScanning) { try { await activateKeepAwakeAsync('scan'); } catch {} }
    const notify = await ensureNotificationSetup();
    if (notify) void showScanProgress('Spygram escaneando…', 'Leyendo tus seguidores');

    const client = new InstagramClient({ session, onLog: addLog, signal: abortRef.current });
    try {
      // El perfil propio es solo decorativo y su endpoint (/users/info/) lo limita
      // mucho Instagram. Va en un cliente "interactivo" (falla en segundos, no en
      // minutos) y con su propio try/catch para que NUNCA tumbe el escaneo real.
      let me: FullProfile | null = null;
      try {
        const profileClient = new InstagramClient({ session, interactive: true, signal: abortRef.current });
        me = await fetchCurrentUser(profileClient);
        if (me) {
          setProfile({
            pk: me.pk, username: me.username, fullName: me.fullName, pic: me.pic,
            followers: me.followers, following: me.following, posts: me.posts, verified: me.verified,
          });
        }
      } catch {
        addLog('No se pudo leer tu perfil ahora; sigo con el escaneo.');
      }
      const res = await runScan(
        client,
        {
          onLog: addLog,
          onPhase: (p) => { setPhase(p); if (notify) void showScanProgress('Spygram escaneando…', PHASE_LABEL[p] || 'Procesando'); },
          onCount: (kind, n) => {
            setLive(kind, n);
            if (notify && n % 100 === 0) void showScanProgress('Spygram escaneando…', `${kind === 'following' ? 'Seguidos' : 'Seguidores'}: ${n}`);
          },
        },
        { scanFollowing: config.scanFollowing, scanFollowers: config.scanFollowers }
      );
      setResult(res);
      // Guarda las fotos ahora, mientras sus enlaces de Instagram siguen vigentes.
      void prefetchAvatars([res.following, res.followers, res.lost, res.new]);
      // Conteos reales del escaneo (más fiables que los del endpoint de perfil).
      if (me) {
        setProfile({
          pk: me.pk, username: me.username, fullName: me.fullName, pic: me.pic,
          followers: res.followers.length, following: res.following.length, posts: me.posts, verified: me.verified,
        });
      }
      addLog(`Listo. Sigues ${res.following.length}, te siguen ${res.followers.length}.`);
      await recordScan(session.ds_user_id);
      refreshSafety();
      if (notify) void showScanProgress('Escaneo completado', `No te siguen: ${res.nofollow.length}`);
    } catch (e) {
      const msg = (e as Error).message;
      setPhase('idle');
      if (msg === 'cancelado') {
        addLog('Escaneo detenido por ti.');
      } else {
        const fe = toFriendlyError(e);
        addLog(fe.message);
        if (fe.kind === 'blocked') {
          // Instagram bloqueó: activa pausa de seguridad larga.
          const until = await registerBlockSignal(session.ds_user_id, 'Instagram limitó tu cuenta por actividad automática.');
          refreshSafety();
          Alert.alert('Pausa de seguridad activada', `Instagram dio señales de bloqueo. Para proteger tu cuenta, Spygram se pausará hasta ${formatWhen(until)}.`);
        } else if (fe.kind === 'rate_limit') {
          // 429 persistente: seguir intentando alarga el límite. Pausa corta.
          const until = await registerBlockSignal(
            session.ds_user_id,
            'Instagram está limitando las consultas de tu cuenta.',
            RATE_LIMIT_COOLDOWN
          );
          refreshSafety();
          Alert.alert('Instagram pide una pausa', `Instagram sigue respondiendo "ve más despacio". Para no empeorarlo, Spygram esperará hasta ${formatWhen(until)} antes del próximo escaneo.`);
        } else if (fe.requiresReauth) {
          Alert.alert('Sesión caducada', fe.message, [{ text: 'Reconectar', onPress: () => logout() }]);
        } else {
          Alert.alert('No se pudo escanear', fe.message);
        }
      }
    } finally {
      setScanning(false);
      try { deactivateKeepAwake('scan'); } catch {}
      setTimeout(() => { void clearScanProgress(); }, 4000);
    }
  }, [session, scanning, config, addLog, clearLogs, setResult, setScanning, setProfile, setPhase, setLive, logout, refreshSafety]);

  const fmtDate = (ts: number) =>
    new Date(ts).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  // Estaciones del recorrido. Mientras escanea, la actual sigue la fase;
  // en reposo, el último escaneo se muestra como recorrido completo.
  const PHASE_INDEX: Record<string, number> = { idle: 0, following: 1, followers: 2, comparing: 3 };
  // Igual que en Listas: solo cuentan las cuentas de la lista blanca que todavía sigues.
  const whitelistCount = progress
    ? progress.following.filter((u) => whitelist.has(u.username)).length
    : whitelist.size;
  const current = scanning ? (PHASE_INDEX[phase] ?? 0) : progress ? 4 : -1;
  const stops: Stop[] = [
    { key: 'perfil', label: 'Perfil', detail: scanning ? (current > 0 ? 'listo' : 'leyendo…') : profile ? `@${profile.username}` : undefined },
    {
      key: 'seguidos', label: 'Seguidos',
      detail: scanning ? (current >= 1 ? String(liveFollowing) : undefined) : progress ? String(progress.following.length) : undefined,
    },
    {
      key: 'seguidores', label: 'Seguidores',
      detail: scanning ? (current >= 2 ? String(liveFollowers) : undefined) : progress ? String(progress.followers.length) : undefined,
    },
    { key: 'comparar', label: 'Comparar', detail: scanning ? (current === 3 ? 'calculando…' : undefined) : progress ? 'listo' : undefined },
  ];
  const ratio = progress && progress.following.length > 0 ? progress.followers.length / progress.following.length : null;

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
        <Text style={styles.brand} accessibilityRole="header">Spy<Text style={{ color: palette.accent }}>gram</Text></Text>
        {profile && <Text style={styles.account} numberOfLines={1}>@{profile.username}</Text>}
      </View>

      <Screen scroll>
        {cooldown && (
          <View style={styles.safetyBanner} accessibilityRole="alert">
            <Icon name="shield-checkmark" size={22} color={palette.warning} />
            <View style={{ flex: 1 }}>
              <Text style={styles.safetyTitle}>Pausa de seguridad activa</Text>
              <Text style={styles.safetyMsg}>{cooldown.reason} Disponible de nuevo el {formatWhen(cooldown.until)}.</Text>
            </View>
          </View>
        )}

        {/* Recorrido del escaneo: la señal del mundo Red de Metro */}
        <View style={styles.routeCard}>
          <View style={styles.routeHead}>
            <Text style={styles.routeTitle}>
              {scanning ? 'Escaneo en curso' : progress?.scannedAt ? `Último escaneo · ${fmtDate(progress.scannedAt)}` : 'Aún no has escaneado'}
            </Text>
            {!scanning && (
              <Pressable
                onPress={() => setShowOptions((v) => !v)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityState={{ expanded: showOptions }}
                accessibilityLabel="Opciones de escaneo"
                style={styles.optionsToggle}
              >
                <Icon name="options-outline" size={18} color={palette.textDim} />
                <Text style={styles.optionsToggleText}>Opciones</Text>
              </Pressable>
            )}
          </View>

          {showOptions && !scanning && (
            <View style={styles.options}>
              <OptionRow label="Escanear a quién sigues" value={config.scanFollowing} onChange={(v) => config.update({ scanFollowing: v })} />
              <OptionRow label="Escanear quién te sigue" value={config.scanFollowers} onChange={(v) => config.update({ scanFollowers: v })} />
              <OptionRow label="Mantener pantalla encendida" value={config.keepAwakeWhileScanning} onChange={(v) => config.update({ keepAwakeWhileScanning: v })} />
            </View>
          )}

          <RouteTracker stops={stops} current={current} />

          {scanning ? (
            <Button key="stop" label="Detener escaneo" variant="secondary" icon="stop" onPress={stop} style={styles.routeBtn} />
          ) : (
            <Button
              key="scan"
              label={progress ? 'Escanear de nuevo' : 'Escanear ahora'}
              icon="scan"
              onPress={scan}
              disabled={!!cooldown}
              style={styles.routeBtn}
            />
          )}
        </View>

        {/* Las cinco líneas */}
        {progress && !scanning && (
          <>
            <SectionHeader
              title="Tus listas"
              note={ratio !== null ? `${ratio.toFixed(2).replace('.', ',')} seguidores por seguido` : undefined}
            />
            <LineRow line="nofollow" count={progress.nofollow.length} onPress={() => openList('nofollow')} />
            <LineRow line="fans" count={progress.fans.length} onPress={() => openList('fans')} />
            <LineRow
              line="lost"
              count={progress.lost.length}
              delta={progress.lost.length > 0 ? 'down' : undefined}
              onPress={() => openList('lost')}
            />
            <LineRow
              line="new"
              count={progress.new.length}
              delta={progress.new.length > 0 ? 'up' : undefined}
              onPress={() => openList('new')}
            />
            <LineRow line="whitelist" count={whitelistCount} onPress={() => openList('wl')} last />
            <Text style={styles.footnote}>
              Toca una lista para ver las cuentas.{!progress.previousDate ? ' Perdidos y Nuevos aparecen a partir del segundo escaneo.' : ''}
            </Text>
          </>
        )}

        {!progress && !scanning && (
          <Text style={styles.empty}>
            Escanea tu cuenta para ver quién no te sigue de vuelta. Tarda unos minutos y avanza con pausas para no
            levantar sospechas en Instagram.
          </Text>
        )}

        {/* Registro de actividad */}
        {logs.length > 0 && (
          <>
            <SectionHeader title="Actividad" note={logs.length > 5 ? `${logs.length} entradas` : undefined} />
            <View style={styles.logBox}>
              {logs.slice(showAllLogs ? -30 : -5).map((l) => (
                <View key={l.at + l.msg} style={styles.logRow}>
                  <Text style={styles.logTime}>{new Date(l.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</Text>
                  <Text style={styles.logMsg}>{l.msg}</Text>
                </View>
              ))}
            </View>
            {logs.length > 5 && (
              <Pressable
                onPress={() => setShowAllLogs((v) => !v)}
                style={styles.moreBtn}
                accessibilityRole="button"
              >
                <Text style={styles.moreText}>{showAllLogs ? 'Ver menos' : 'Ver toda la actividad'}</Text>
                <Icon name={showAllLogs ? 'chevron-up' : 'chevron-down'} size={18} color={palette.accent} />
              </Pressable>
            )}
          </>
        )}
      </Screen>
    </View>
  );
}

function OptionRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      style={styles.optionRow}
    >
      <Text style={styles.optionLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: palette.borderStrong, true: palette.accent }}
        thumbColor={value ? palette.text : palette.textDim}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.bg },
  topBar: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.lg, paddingBottom: spacing.md, backgroundColor: palette.bg,
  },
  logo: { width: 32, height: 32, borderRadius: 9 },
  brand: { color: palette.text, fontFamily: fonts.black, fontSize: 22, letterSpacing: -0.4, includeFontPadding: false },
  account: { marginLeft: 'auto', color: palette.textDim, fontSize: font.small, maxWidth: '45%' },

  safetyBanner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md,
    borderWidth: 1, borderColor: palette.warning, backgroundColor: 'rgba(255,181,71,0.08)',
  },
  safetyTitle: { color: palette.warning, fontFamily: fonts.extrabold, fontSize: font.body },
  safetyMsg: { color: palette.textDim, fontSize: font.small, marginTop: 2, lineHeight: 18 },

  routeCard: {
    backgroundColor: palette.bgAlt, borderRadius: radius.lg, padding: spacing.lg,
    borderWidth: 1, borderColor: palette.border,
  },
  routeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md, gap: spacing.sm },
  routeTitle: {
    flex: 1, color: palette.textDim, fontFamily: fonts.bold, fontSize: font.tiny,
    textTransform: 'uppercase', letterSpacing: 1,
  },
  optionsToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  optionsToggleText: { color: palette.textDim, fontFamily: fonts.semibold, fontSize: font.small },
  options: {
    marginBottom: spacing.md, paddingBottom: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: palette.border,
  },
  optionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
  optionLabel: { color: palette.text, fontSize: font.body, flex: 1 },
  routeBtn: { marginTop: spacing.lg },

  moreBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, alignSelf: 'flex-start' },
  moreText: { color: palette.accent, fontFamily: fonts.semibold, fontSize: font.body },
  footnote: { color: palette.textFaint, fontSize: font.small, marginTop: spacing.md, lineHeight: 18 },
  empty: { color: palette.textDim, fontSize: font.body, lineHeight: 22, marginTop: spacing.xl },

  logBox: { borderTopWidth: 1, borderTopColor: palette.border },
  logRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: palette.border },
  logTime: { color: palette.textFaint, fontSize: font.tiny, fontVariant: ['tabular-nums'], width: 62, marginTop: 1 },
  logMsg: { color: palette.textDim, fontSize: font.small, flex: 1, lineHeight: 18 },
});
