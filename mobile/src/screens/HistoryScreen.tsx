import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { useAuthStore } from '@/state/authStore';
import { recentHistory, StoredHistoryEntry, listSnapshots, StoredSnapshot } from '@/db/repositories';
import { Icon, IconName, SectionHeader } from '@/components';
import { palette, spacing, font, fonts } from '@/theme';

const RESULT: Record<string, { icon: IconName; color: string; label: string }> = {
  ok: { icon: 'checkmark-circle', color: palette.success, label: 'Hecho' },
  fail: { icon: 'close-circle', color: palette.danger, label: 'Falló' },
  blocked: { icon: 'shield', color: palette.warning, label: 'Bloqueado' },
};

const fmtDay = (ts: number) =>
  new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (ts: number) =>
  new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

/**
 * Historial como una línea de viajes: cada escaneo es una estación, con el
 * cambio de seguidores respecto al viaje anterior que sí los leyó.
 */
function TripLine({ snaps }: { snaps: StoredSnapshot[] }) {
  return (
    <View>
      {snaps.map((s, i) => {
        const partial = s.followersCount === 0 || s.followingCount === 0;
        const prev = snaps.slice(i + 1).find((p) => p.followersCount > 0);
        const delta = !partial && prev ? s.followersCount - prev.followersCount : null;
        const last = i === snaps.length - 1;
        return (
          <View
            key={s.id}
            style={styles.trip}
            accessible
            accessibilityLabel={`${fmtDay(s.takenAt)} ${fmtTime(s.takenAt)}. ${
              partial ? 'Escaneo parcial' : `Sigues ${s.followingCount}, te siguen ${s.followersCount}`
            }${delta ? `, ${delta > 0 ? 'ganaste' : 'perdiste'} ${Math.abs(delta)}` : ''}`}
          >
            <View style={styles.rail}>
              <View style={[styles.station, partial && styles.stationPartial, i === 0 && styles.stationNow]} />
              {!last && <View style={styles.segment} />}
            </View>
            <View style={styles.tripBody}>
              <View style={styles.tripHead}>
                <Text style={[styles.tripDate, partial && styles.dim]}>{fmtDay(s.takenAt)}</Text>
                <Text style={styles.tripTime}>{fmtTime(s.takenAt)}</Text>
                {delta !== null && delta !== 0 && (
                  <Text style={[styles.delta, { color: delta > 0 ? palette.success : palette.danger }]}>
                    {delta > 0 ? '+' : '−'}{Math.abs(delta)}
                  </Text>
                )}
              </View>
              {partial ? (
                <Text style={styles.tripMeta}>Escaneo parcial: no se usa para comparar</Text>
              ) : (
                <Text style={styles.tripMeta}>
                  <Text style={styles.tripNum}>{s.followingCount}</Text> sigues ·{' '}
                  <Text style={styles.tripNum}>{s.followersCount}</Text> te siguen
                </Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function HistoryScreen() {
  const session = useAuthStore((s) => s.session);
  const [history, setHistory] = useState<StoredHistoryEntry[]>([]);
  const [snaps, setSnaps] = useState<StoredSnapshot[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    setRefreshing(true);
    try {
      const [h, s] = await Promise.all([
        recentHistory(session.ds_user_id, 200),
        listSnapshots(session.ds_user_id, 15),
      ]);
      setHistory(h);
      setSnaps(s);
    } finally {
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  const okCount = history.filter((h) => h.result === 'ok').length;

  return (
    <FlatList
      style={styles.flat}
      contentContainerStyle={styles.content}
      data={history}
      keyExtractor={(x) => String(x.id)}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={load}
          colors={[palette.onAccent]}
          progressBackgroundColor={palette.accent}
        />
      }
      ListHeaderComponent={
        <View>
          <SectionHeader title="Escaneos" note={snaps.length ? `${snaps.length} guardados` : undefined} />
          {snaps.length === 0 ? (
            <Text style={styles.emptyText}>Todavía no hay escaneos guardados.</Text>
          ) : (
            <TripLine snaps={snaps} />
          )}
          <SectionHeader title="Dejaste de seguir" note={history.length ? `${okCount} con éxito` : undefined} />
          {history.length === 0 && <Text style={styles.emptyText}>Aún no has dejado de seguir a nadie desde Spygram.</Text>}
        </View>
      }
      renderItem={({ item }) => {
        const r = RESULT[item.result] || RESULT.fail;
        return (
          <View style={styles.row} accessible accessibilityLabel={`@${item.username}, ${r.label}, ${fmtDay(item.at)}`}>
            <Icon name={r.icon} size={20} color={r.color} />
            <Text style={styles.username} numberOfLines={1}>@{item.username}</Text>
            <Text style={[styles.result, { color: r.color }]}>{r.label}</Text>
            <Text style={styles.date}>{new Date(item.at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</Text>
          </View>
        );
      }}
    />
  );
}

const STATION = 18;
const styles = StyleSheet.create({
  flat: { flex: 1, backgroundColor: palette.bg },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  emptyText: { color: palette.textDim, fontSize: font.body, lineHeight: 22 },
  dim: { color: palette.textDim },

  trip: { flexDirection: 'row', gap: spacing.lg, minHeight: 64 },
  rail: { width: STATION, alignItems: 'center' },
  station: {
    width: STATION, height: STATION, borderRadius: STATION / 2, marginTop: 3,
    borderWidth: 4, borderColor: palette.accent, backgroundColor: palette.bg,
  },
  stationNow: { backgroundColor: palette.accent },
  stationPartial: { borderColor: palette.borderStrong },
  segment: { flex: 1, width: 4, backgroundColor: palette.borderStrong, marginVertical: 2, borderRadius: 2 },
  tripBody: { flex: 1, paddingBottom: spacing.lg },
  tripHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  tripDate: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.title, includeFontPadding: false },
  tripTime: { color: palette.textDim, fontSize: font.small },
  delta: { marginLeft: 'auto', fontFamily: fonts.black, fontSize: font.title, fontVariant: ['tabular-nums'] },
  tripMeta: { color: palette.textDim, fontSize: font.small, marginTop: 2 },
  tripNum: { color: palette.text, fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    minHeight: 52, borderBottomWidth: 1, borderBottomColor: palette.border,
  },
  username: { flex: 1, color: palette.text, fontFamily: fonts.semibold, fontSize: font.body },
  result: { fontFamily: fonts.semibold, fontSize: font.small },
  date: { color: palette.textFaint, fontSize: font.small, width: 56, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
