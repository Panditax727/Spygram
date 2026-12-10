import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, ScrollView,
  Alert, Linking, Pressable,
} from 'react-native';
import { useAuthStore } from '@/state/authStore';
import { useScanStore } from '@/state/scanStore';
import { toggleWhitelist } from '@/db/repositories';
import { runUnfollowBatch, SpeedMode } from '@/services/unfollowService';
import { InstagramClient } from '@/api/client';
import { IgUser } from '@/api/instagram';
import { toFriendlyError } from '@/utils/errors';
import {
  checkUnfollowAllowed, recordUnfollowSession, registerBlockSignal, humanWait, formatWhen,
} from '@/services/safety';
import { Avatar, StateView, Icon, LineBadge, Button } from '@/components';
import { palette, spacing, radius, font, fonts, lines, LineKey } from '@/theme';

const ROW_HEIGHT = 68;

type TabId = 'nofollow' | 'fans' | 'lost' | 'new' | 'wl';
const TABS: { id: TabId; line: LineKey }[] = [
  { id: 'nofollow', line: 'nofollow' },
  { id: 'fans', line: 'fans' },
  { id: 'lost', line: 'lost' },
  { id: 'new', line: 'new' },
  { id: 'wl', line: 'whitelist' },
];
const SPEED_LABEL: Record<SpeedMode, string> = { safe: 'Muy seguro', normal: 'Normal' };

export function ListsScreen() {
  const session = useAuthStore((s) => s.session);
  const {
    progress, whitelist, selected, activeTab, query, hideVerified, hideWhitelist,
    setTab, setQuery, setHideVerified, setHideWhitelist,
    toggleSelected, toggleWhitelistLocal, selectAllVisible, addLog, removeUnfollowed,
  } = useScanStore();

  const [speed, setSpeed] = useState<SpeedMode>('safe');
  const [maxPerSession, setMaxPerSession] = useState('40');
  const [running, setRunning] = useState(false);
  const abortRef = useRef({ aborted: false });
  const tabsRef = useRef<ScrollView>(null);
  const tabX = useRef<Record<string, number>>({});

  // Lleva a la vista la línea activa (p. ej. al llegar desde Inicio a «Perdidos»).
  useEffect(() => {
    const x = tabX.current[activeTab];
    if (x !== undefined) tabsRef.current?.scrollTo({ x: Math.max(0, x - spacing.lg), animated: true });
  }, [activeTab]);

  const source: IgUser[] = useMemo(() => {
    if (!progress) return [];
    switch (activeTab) {
      case 'nofollow': return progress.nofollow;
      case 'fans': return progress.fans;
      case 'lost': return progress.lost;
      case 'new': return progress.new;
      case 'wl': return progress.following.filter((u) => whitelist.has(u.username));
    }
  }, [progress, activeTab, whitelist]);

  const visible = useMemo(() => {
    const q = query.toLowerCase().replace(/^@/, '');
    return source.filter((u) => {
      if (q && !u.username.toLowerCase().includes(q) && !u.fullName.toLowerCase().includes(q)) return false;
      if (hideVerified && u.verified) return false;
      if (hideWhitelist && activeTab !== 'wl' && whitelist.has(u.username)) return false;
      return true;
    }).sort((a, b) => a.username.localeCompare(b.username));
  }, [source, query, hideVerified, hideWhitelist, activeTab, whitelist]);

  const canSelect = activeTab === 'nofollow';

  const runUnfollow = async () => {
    if (!session || !progress) return;
    const chosen = progress.following.filter((u) => selected.has(u.pk) && !whitelist.has(u.username));
    if (!chosen.length) return;
    // Freno de seguridad: no permitir otra tanda si hay pausa o fue hace poco.
    const safety = await checkUnfollowAllowed(session.ds_user_id);
    if (safety.status === 'blocked') {
      Alert.alert(safety.title, safety.message);
      return;
    }
    const cap = Math.max(1, Math.min(150, Number(maxPerSession) || 40));
    Alert.alert(
      '¿Dejar de seguir?',
      `Dejar de seguir a ${Math.min(chosen.length, cap)} cuentas en modo «${SPEED_LABEL[speed]}».\nDeja la app abierta mientras termina.`,
      [
        { text: 'Cancelar' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: async () => {
            setRunning(true);
            abortRef.current = { aborted: false };
            const client = new InstagramClient({ session, onLog: addLog, signal: abortRef.current });
            const byUsername = new Map(chosen.map((u) => [u.username, u.pk]));
            const unfollowedPks: string[] = [];
            const summary = await runUnfollowBatch(
              client,
              { users: chosen, speed, maxPerSession: cap },
              (p) => {
                if (p.result === 'ok') {
                  const pk = byUsername.get(p.username);
                  if (pk) unfollowedPks.push(pk);
                }
                addLog(`(${p.index}/${p.total}) @${p.username} → ${p.result}${p.message ? ' · ' + p.message : ''}`);
              },
              abortRef.current
            );
            setRunning(false);
            // Quita de la lista las cuentas que SÍ se dejaron de seguir y limpia la selección,
            // para no reintentarlas por error.
            removeUnfollowed(unfollowedPks);
            // Freno de seguridad tras la tanda.
            let extra = '';
            if (summary.reason && /bloque/i.test(summary.reason)) {
              const until = await registerBlockSignal(session.ds_user_id, 'Instagram bloqueó acciones por actividad automática.');
              extra = `\n\nPausa de seguridad activada hasta ${formatWhen(until)}. No dejes de seguir a nadie hasta entonces.`;
            } else if (summary.ok > 0) {
              const until = await recordUnfollowSession(session.ds_user_id);
              extra = `\n\nFue suficiente por ahora. Espera ${humanWait(until - Date.now())} antes de otra tanda para no arriesgar tu cuenta.`;
            }
            Alert.alert(
              summary.stopped ? 'Detenido' : 'Completado',
              `Dejaste de seguir: ${summary.ok} · Fallos: ${summary.failed}${summary.reason ? '\n' + summary.reason : ''}${extra}`
            );
          },
        },
      ]
    );
  };

  const handleStar = useCallback(async (user: IgUser) => {
    if (!session) return;
    try {
      await toggleWhitelist(session.ds_user_id, user.username);
      toggleWhitelistLocal(user.username);
    } catch (e) {
      Alert.alert('Error', toFriendlyError(e).message);
    }
  }, [session, toggleWhitelistLocal]);

  const renderItem = useCallback(({ item }: { item: IgUser }) => (
    <UserRow
      user={item}
      selectable={canSelect}
      selected={selected.has(item.pk)}
      starred={whitelist.has(item.username)}
      onToggle={() => toggleSelected(item.pk)}
      onStar={() => handleStar(item)}
    />
  ), [canSelect, selected, whitelist, toggleSelected, handleStar]);

  const counts: Record<TabId, number> = progress
    ? {
        nofollow: progress.nofollow.length,
        fans: progress.fans.length,
        lost: progress.lost.length,
        new: progress.new.length,
        wl: progress.following.filter((u) => whitelist.has(u.username)).length,
      }
    : { nofollow: 0, fans: 0, lost: 0, new: 0, wl: 0 };

  if (!progress) {
    return (
      <View style={styles.empty}>
        <StateView
          icon="scan-outline"
          title="Aún no hay datos"
          message="Haz un escaneo desde la pestaña Escaneo para ver tus listas."
        />
      </View>
    );
  }

  const activeLine = lines[TABS.find((t) => t.id === activeTab)!.line];

  return (
    <View style={styles.container}>
      <ScrollView
        ref={tabsRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
      >
        {TABS.map((t) => {
          const on = activeTab === t.id;
          const l = lines[t.line];
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              onLayout={(e) => {
                tabX.current[t.id] = e.nativeEvent.layout.x;
                if (on) tabsRef.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - spacing.lg), animated: false });
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${l.label}, ${counts[t.id]}`}
              style={[styles.tab, on && { backgroundColor: `${l.color}26`, borderColor: l.color, borderWidth: 2 }]}
            >
              <LineBadge line={t.line} size={24} />
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{l.label}</Text>
              <Text style={[styles.tabCount, on && styles.tabTextOn]}>{counts[t.id]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.tools}>
        <View style={styles.search}>
          <Icon name="search" size={18} color={palette.textDim} />
          <TextInput
            style={styles.input}
            placeholder="Buscar @usuario o nombre"
            placeholderTextColor={palette.textDim}
            selectionColor={palette.text}
            cursorColor={palette.text}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Buscar en la lista"
          />
          {!!query && (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Borrar búsqueda">
              <Icon name="close-circle" size={18} color={palette.textDim} />
            </Pressable>
          )}
        </View>

        <View style={styles.filterRow}>
          <FilterChip label="Sin verificados" on={hideVerified} onPress={() => setHideVerified(!hideVerified)} />
          {activeTab !== 'wl' && (
            <FilterChip label="Sin lista blanca" on={hideWhitelist} onPress={() => setHideWhitelist(!hideWhitelist)} />
          )}
          <Text style={styles.visibleCount}>{visible.length} de {source.length}</Text>
        </View>
        <View style={styles.hintRow}>
          <Icon name="information-circle-outline" size={16} color={palette.textDim} />
          <Text style={styles.hintText}>
            {canSelect
              ? 'Toca un perfil para verlo en Instagram · marca la casilla para dejar de seguir'
              : 'Toca para ver el perfil · ☆ añade a la lista blanca'}
          </Text>
        </View>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(u) => u.pk}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        renderItem={renderItem}
        getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
        initialNumToRender={15}
        maxToRenderPerBatch={20}
        windowSize={10}
        removeClippedSubviews
        ListEmptyComponent={
          <StateView
            icon="checkmark-done-outline"
            title={query || hideVerified || hideWhitelist ? 'Nada coincide' : `${activeLine.label}: vacía`}
            message={query || hideVerified || hideWhitelist ? 'Prueba con otra búsqueda o quita los filtros.' : activeLine.hint + '. No hay nadie aquí ahora mismo.'}
          />
        }
      />

      {canSelect && selected.size === 0 && !running && visible.length > 0 && (
        <View style={styles.actionsCompact}>
          <Text style={styles.compactText}>Selecciona cuentas para dejar de seguirlas</Text>
          <Pressable
            onPress={() => selectAllVisible(visible)}
            style={styles.compactBtn}
            accessibilityRole="button"
          >
            <Icon name="checkbox-outline" size={18} color={palette.onAccent} />
            <Text style={styles.compactBtnText}>Todas</Text>
          </Pressable>
        </View>
      )}

      {canSelect && (selected.size > 0 || running) && (
        <View style={styles.actions}>
          <View style={styles.actionsTop}>
            <Pressable
              onPress={() => selectAllVisible(visible)}
              style={styles.textBtn}
              accessibilityRole="button"
              hitSlop={6}
            >
              <Icon name="checkbox-outline" size={18} color={palette.text} />
              <Text style={styles.textBtnLabel}>Seleccionar visibles</Text>
            </Pressable>
            <Text style={styles.selCount}>{selected.size} seleccionadas</Text>
            <Pressable
              onPress={() => selected.forEach((pk) => toggleSelected(pk))}
              style={styles.textBtn}
              accessibilityRole="button"
              accessibilityLabel="Quitar la selección"
              hitSlop={6}
            >
              <Icon name="close" size={18} color={palette.textDim} />
            </Pressable>
          </View>

          <View style={styles.settingsRow}>
            <View style={styles.segment} accessibilityRole="radiogroup">
              {(['safe', 'normal'] as SpeedMode[]).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setSpeed(m)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: speed === m }}
                  style={[styles.segmentItem, speed === m && styles.segmentOn]}
                >
                  {speed === m && <Icon name="checkmark" size={16} color={palette.onAccent} />}
                  <Text style={[styles.segmentText, speed === m && styles.segmentTextOn]}>{SPEED_LABEL[m]}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.capBox}>
              <Text style={styles.capLabel}>Máx.</Text>
              <TextInput
                style={styles.capInput}
                keyboardType="number-pad"
                value={maxPerSession}
                onChangeText={setMaxPerSession}
                selectionColor={palette.text}
                accessibilityLabel="Máximo de cuentas en esta tanda"
                maxLength={3}
              />
            </View>
          </View>

          {running ? (
            <Button label="Detener la tanda" variant="secondary" icon="stop" onPress={() => { abortRef.current.aborted = true; }} />
          ) : (
            <Button
              label={`Dejar de seguir (${Math.min(selected.size, Math.max(1, Number(maxPerSession) || 40))})`}
              variant="danger"
              icon="person-remove"
              disabled={selected.size === 0}
              onPress={runUnfollow}
            />
          )}
        </View>
      )}
    </View>
  );
}

function FilterChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      style={[styles.chip, on && styles.chipOn]}
    >
      {on && <Icon name="checkmark" size={16} color={palette.onAccent} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

interface RowProps {
  user: IgUser; selectable: boolean; selected: boolean; starred: boolean;
  onToggle: () => void; onStar: () => void;
}

/**
 * Fila compacta: casilla, avatar, usuario y nombre; el estado (verificada,
 * privada) va como marca en una celda fija a la derecha, antes de la estrella.
 */
const UserRow = memo(function UserRow({
  user, selectable, selected, starred, onToggle, onStar,
}: RowProps) {
  // Como en la primera versión: tocar el perfil siempre abre Instagram; la casilla es solo para marcar.
  const open = () => Linking.openURL(`https://www.instagram.com/${user.username}/`);
  return (
    <Pressable
      onPress={open}
      onLongPress={selectable ? onToggle : undefined}
      android_ripple={{ color: 'rgba(251,241,245,0.08)' }}
      accessibilityRole="link"
      accessibilityLabel={`@${user.username}${user.fullName ? ', ' + user.fullName : ''}${user.verified ? ', verificada' : ''}${user.private ? ', privada' : ''}`}
      accessibilityHint="Abre el perfil en Instagram"
      style={[styles.rowItem, selected && styles.rowSelected]}
    >
      {selectable && (
        <Pressable
          onPress={onToggle}
          hitSlop={{ top: 14, bottom: 14, left: 14, right: 8 }}
          style={[styles.check, selected && styles.checkOn]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={`Marcar a @${user.username} para dejar de seguir`}
        >
          {selected && <Icon name="checkmark" size={16} color={palette.onAccent} />}
        </Pressable>
      )}
      <Avatar uri={user.pic} seed={user.username} size={40} />
      <View style={styles.who}>
        <Text style={styles.username} numberOfLines={1}>@{user.username}</Text>
        {!!user.fullName && <Text style={styles.name} numberOfLines={1}>{user.fullName}</Text>}
      </View>
      <View style={styles.marks}>
        {user.verified && <Icon name="checkmark-circle" size={16} color={palette.info} />}
        {user.private && <Icon name="lock-closed" size={14} color={palette.textDim} />}
      </View>
      <Pressable
        onPress={onStar}
        hitSlop={10}
        style={styles.star}
        accessibilityRole="button"
        accessibilityLabel={starred ? `Quitar a @${user.username} de la lista blanca` : `Añadir a @${user.username} a la lista blanca`}
      >
        <Icon name={starred ? 'star' : 'star-outline'} size={22} color={starred ? lines.whitelist.color : palette.textFaint} />
      </Pressable>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.bg },
  empty: { flex: 1, backgroundColor: palette.bg, justifyContent: 'center', padding: 30 },

  tabsScroll: { flexGrow: 0 },
  tabs: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintText: { flex: 1, color: palette.textDim, fontSize: font.tiny, lineHeight: 16 },
  actionsCompact: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    borderTopWidth: 1, borderTopColor: palette.border, backgroundColor: palette.bgAlt,
  },
  compactText: { flex: 1, color: palette.textDim, fontSize: font.small, lineHeight: 18 },
  compactBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: spacing.lg,
    borderRadius: radius.pill, backgroundColor: palette.accent,
  },
  compactBtnText: { color: palette.onAccent, fontFamily: fonts.extrabold, fontSize: font.body },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 44,
    paddingLeft: 10, paddingRight: 14, borderRadius: radius.pill,
    borderWidth: 1.5, borderColor: palette.border,
  },
  tabText: { color: palette.textDim, fontFamily: fonts.semibold, fontSize: font.body, includeFontPadding: false },
  tabTextOn: { color: palette.text },
  tabCount: { color: palette.textFaint, fontFamily: fonts.black, fontSize: font.body, fontVariant: ['tabular-nums'], includeFontPadding: false },

  tools: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 48,
    paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: palette.bgAlt,
    borderWidth: 1, borderColor: palette.border,
  },
  input: { flex: 1, color: palette.text, fontSize: font.body, paddingVertical: 0 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14,
    borderRadius: radius.sm, borderWidth: 1, borderColor: palette.borderStrong,
  },
  chipOn: { backgroundColor: palette.accent, borderColor: palette.accent, paddingLeft: 10 },
  chipText: { color: palette.textDim, fontFamily: fonts.semibold, fontSize: font.small, includeFontPadding: false },
  chipTextOn: { color: palette.onAccent },
  visibleCount: { marginLeft: 'auto', color: palette.textFaint, fontSize: font.small, fontVariant: ['tabular-nums'] },

  list: { flex: 1, borderTopWidth: 1, borderTopColor: palette.border },
  listContent: { paddingBottom: spacing.lg },
  rowItem: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    height: ROW_HEIGHT, paddingHorizontal: spacing.lg,
    borderBottomWidth: 1, borderBottomColor: palette.border,
  },
  rowSelected: { backgroundColor: 'rgba(255,92,138,0.10)' },
  check: {
    width: 22, height: 22, borderWidth: 2, borderColor: palette.textDim,
    borderRadius: 4, alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  who: { flex: 1, gap: 2 },
  username: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.body, includeFontPadding: false },
  name: { color: palette.textDim, fontSize: font.small },
  marks: { width: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  star: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },

  actions: {
    gap: spacing.md, padding: spacing.lg, backgroundColor: palette.bgAlt,
    borderTopWidth: 1, borderTopColor: palette.border,
  },
  actionsTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  textBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  textBtnLabel: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.body },
  selCount: { color: palette.textDim, fontSize: font.small, fontVariant: ['tabular-nums'] },
  settingsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  segment: {
    flex: 1, flexDirection: 'row', height: 44, borderRadius: radius.pill,
    borderWidth: 1, borderColor: palette.borderStrong, overflow: 'hidden',
  },
  segmentItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  segmentOn: { backgroundColor: palette.accent },
  segmentText: { color: palette.textDim, fontFamily: fonts.semibold, fontSize: font.small },
  segmentTextOn: { color: palette.onAccent },
  capBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderWidth: 1, borderColor: palette.borderStrong,
  },
  capLabel: { color: palette.textDim, fontSize: font.small },
  capInput: { color: palette.text, fontFamily: fonts.black, fontSize: font.title, minWidth: 34, paddingVertical: 0, textAlign: 'center' },
});
