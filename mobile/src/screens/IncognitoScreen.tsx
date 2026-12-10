import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, FlatList, Image,
  TouchableOpacity, ActivityIndicator, Dimensions, Linking, Modal, Keyboard,
} from 'react-native';
import { useAuthStore } from '@/state/authStore';
import { InstagramClient } from '@/api/client';
import { fetchProfile, FullProfile, searchUsers, SearchUser } from '@/api/instagram';
import { fetchUserStories, StoryItem, fetchUserPosts, PostItem } from '@/api/stories';
import { toFriendlyError } from '@/utils/errors';
import { Screen, Avatar, StateView, Icon } from '@/components';
import { palette, spacing, radius, font, fonts } from '@/theme';

const COL_GAP = spacing.sm;
const NUM_COLS = 3;
const screenW = Dimensions.get('window').width;
const cellSize = (screenW - spacing.lg * 2 - COL_GAP * (NUM_COLS - 1)) / NUM_COLS;

type Mode = 'stories' | 'posts';
interface MediaCell { id: string; uri: string; isVideo: boolean; videoUrl?: string }

export function IncognitoScreen() {
  const session = useAuthStore((s) => s.session);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [target, setTarget] = useState<FullProfile | null>(null);
  const [mode, setMode] = useState<Mode>('stories');
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SearchUser[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [viewer, setViewer] = useState<MediaCell | null>(null);

  const runSearch = useCallback(async (raw?: string) => {
    const username = (raw ?? query).trim().replace(/^@/, '').toLowerCase();
    if (!session || !username) return;
    Keyboard.dismiss();
    setSuggestions([]);
    setLoading(true);
    setError(null);
    setTarget(null);
    setStories([]);
    setPosts([]);
    setMode('stories');
    const client = new InstagramClient({ session, interactive: true });
    try {
      const profile = await fetchProfile(client, username);
      if (!profile) {
        setError('No se encontró ese usuario.');
        return;
      }
      setTarget(profile);
      if (profile.private) {
        setError('Cuenta privada: solo verás su contenido si te acepta como seguidor.');
      }
      const [st, ps] = await Promise.all([
        fetchUserStories(client, profile.pk).catch(() => []),
        fetchUserPosts(client, profile.pk).catch(() => []),
      ]);
      setStories(st);
      setPosts(ps);
      if (!st.length && !ps.length && !profile.private) {
        setError('Sin historias activas ni publicaciones visibles.');
      }
    } catch (e) {
      setError(toFriendlyError(e).message);
    } finally {
      setLoading(false);
    }
  }, [query, session]);

  // Autocompletar: sugerencias de perfiles mientras escribes (con debounce).
  useEffect(() => {
    const q = query.trim().replace(/^@/, '');
    if (!session || q.length < 2) { setSuggestions([]); setSuggesting(false); return; }
    // Si ya cargamos justo ese perfil, no re-sugerir.
    if (target && q.toLowerCase() === target.username.toLowerCase()) { setSuggestions([]); return; }
    let cancelled = false;
    setSuggesting(true);
    const t = setTimeout(async () => {
      try {
        const client = new InstagramClient({ session, interactive: true });
        const res = await searchUsers(client, q);
        if (!cancelled) setSuggestions(res);
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSuggesting(false);
      }
    }, 450);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query, session, target]);

  const onPick = useCallback((u: SearchUser) => {
    setQuery(u.username);
    setSuggestions([]);
    void runSearch(u.username);
  }, [runSearch]);

  const cells: MediaCell[] = mode === 'stories'
    ? stories.map((s) => ({ id: s.id, uri: s.imageUrl, isVideo: s.isVideo, videoUrl: s.videoUrl }))
    : posts.map((p) => ({ id: p.id, uri: p.thumbnailUrl, isVideo: p.isVideo, videoUrl: p.videoUrl }));

  const showSuggestions = suggestions.length > 0 || suggesting;

  return (
    <Screen padded={false}>
      <View style={styles.header}>
        <View style={styles.badge}>
          <Icon name="eye-off" size={16} color={palette.textDim} />
          <Text style={styles.badgeText}>No dejas rastro: nadie verá que miraste</Text>
        </View>
        <View style={styles.searchRow}>
          <View style={styles.inputWrap}>
            <Icon name="search" size={16} color={palette.textDim} />
            <TextInput
              style={styles.input}
              placeholder="Busca un @usuario o nombre"
              placeholderTextColor={palette.textDim}
              selectionColor={palette.text}
              cursorColor={palette.text}
              accessibilityLabel="Buscar usuario"
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={() => runSearch()}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => { setQuery(''); setSuggestions([]); }} hitSlop={10} accessibilityLabel="Borrar búsqueda">
                <Icon name="close-circle" size={18} color={palette.textFaint} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => runSearch()}
            style={styles.searchBtn}
            accessibilityRole="button"
            accessibilityLabel="Buscar"
          >
            <Icon name="arrow-forward" size={22} color={palette.onAccent} />
          </TouchableOpacity>
        </View>

        {/* Sugerencias de autocompletar */}
        {showSuggestions && (
          <View style={styles.suggestBox}>
            {suggesting && suggestions.length === 0 && (
              <View style={styles.suggestLoading}>
                <ActivityIndicator color={palette.text} size="small" />
                <Text style={styles.suggestHint}>Buscando perfiles…</Text>
              </View>
            )}
            {suggestions.map((u, i) => (
              <TouchableOpacity
                key={u.pk || u.username}
                style={[styles.suggestRow, i > 0 && styles.suggestDivider]}
                activeOpacity={0.7}
                onPress={() => onPick(u)}
              >
                <Avatar uri={u.pic} seed={u.username} size={38} />
                <View style={{ flex: 1 }}>
                  <View style={styles.suggestNameRow}>
                    <Text style={styles.suggestName} numberOfLines={1}>@{u.username}</Text>
                    {u.verified && <Icon name="checkmark-circle" size={13} color={palette.info} />}
                    {u.private && <Icon name="lock-closed" size={12} color={palette.textFaint} />}
                  </View>
                  {!!u.fullName && <Text style={styles.suggestFull} numberOfLines={1}>{u.fullName}</Text>}
                </View>
                <Icon name="arrow-forward" size={16} color={palette.textFaint} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {target && !showSuggestions && (
        <View style={styles.targetCard}>
          <Avatar uri={target.pic} seed={target.username} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={styles.targetName}>@{target.username}</Text>
            <Text style={styles.targetMeta}>
              {target.followers.toLocaleString('es-ES')} seguidores · {target.posts} posts
            </Text>
          </View>
          {target.verified && <Icon name="checkmark-circle" size={18} color={palette.info} />}
          {target.private && <Icon name="lock-closed" size={18} color={palette.textDim} />}
        </View>
      )}

      {target && !showSuggestions && (
        <View style={styles.tabs} accessibilityRole="tablist">
          <ModeTab label={`Historias (${stories.length})`} active={mode === 'stories'} onPress={() => setMode('stories')} />
          <ModeTab label={`Publicaciones (${posts.length})`} active={mode === 'posts'} onPress={() => setMode('posts')} />
        </View>
      )}

      {loading && <ActivityIndicator color={palette.text} size="large" style={{ marginTop: spacing.xxl }} />}

      {!loading && !target && !showSuggestions && !error && (
        <StateView
          icon="eye-off-outline"
          title="Ver sin ser visto"
          message="Busca un usuario para ver sus historias y publicaciones sin que aparezca que las viste. Solo funciona con contenido que tu cuenta ya puede ver."
        />
      )}

      {!loading && error && !showSuggestions && (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Icon name="alert-circle" size={20} color={palette.warning} />
          <Text style={styles.error}>{error}</Text>
        </View>
      )}

      {!loading && target && !showSuggestions && (
        <FlatList
          data={cells}
          key={mode}
          keyExtractor={(x) => x.id}
          numColumns={NUM_COLS}
          columnWrapperStyle={{ gap: COL_GAP }}
          contentContainerStyle={{ padding: spacing.lg, gap: COL_GAP }}
          renderItem={({ item }) => (
            <TouchableOpacity activeOpacity={0.85} onPress={() => setViewer(item)}>
              <Image source={{ uri: item.uri }} style={styles.cell} />
              {item.isVideo && (
                <View style={styles.playBadge}>
                  <Icon name="play" size={14} color="#fff" />
                </View>
              )}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {mode === 'stories' ? 'No hay historias activas ahora.' : 'No hay publicaciones visibles.'}
            </Text>
          }
        />
      )}

      {/* Visor a pantalla completa */}
      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <View style={styles.viewerBackdrop}>
          <TouchableOpacity style={styles.viewerClose} onPress={() => setViewer(null)} hitSlop={12}>
            <Icon name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {viewer && (
            <Image source={{ uri: viewer.uri }} style={styles.viewerImage} resizeMode="contain" />
          )}
          {viewer?.isVideo && viewer.videoUrl && (
            <TouchableOpacity
              style={styles.viewerBtn}
              activeOpacity={0.85}
              onPress={() => { if (viewer.videoUrl) Linking.openURL(viewer.videoUrl); }}
            >
              <Icon name="play" size={18} color={palette.onAccent} />
              <Text style={styles.viewerBtnText}>Reproducir vídeo</Text>
            </TouchableOpacity>
          )}
        </View>
      </Modal>
    </Screen>
  );
}

function ModeTab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.tab, active && styles.tabOn]}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
    >
      {active && <Icon name="checkmark" size={16} color={palette.onAccent} />}
      <Text style={[styles.tabText, active && styles.tabTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: spacing.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badgeText: { color: palette.textDim, fontSize: font.small },
  searchRow: { flexDirection: 'row', gap: spacing.sm },
  inputWrap: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 52,
    backgroundColor: palette.bgAlt, borderRadius: radius.pill,
    borderWidth: 1, borderColor: palette.border, paddingHorizontal: spacing.lg,
  },
  input: { flex: 1, color: palette.text, fontSize: font.body, paddingVertical: 0 },
  searchBtn: {
    backgroundColor: palette.accent, borderRadius: 26,
    width: 52, height: 52, alignItems: 'center', justifyContent: 'center',
  },
  // --- Sugerencias ---
  suggestBox: {
    backgroundColor: palette.bgAlt, borderRadius: radius.lg,
    borderWidth: 1, borderColor: palette.border, overflow: 'hidden',
  },
  suggestLoading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  suggestHint: { color: palette.textDim, fontSize: font.small },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 60 },
  suggestDivider: { borderTopWidth: 1, borderTopColor: palette.border },
  suggestNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  suggestName: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.body },
  suggestFull: { color: palette.textDim, fontSize: font.small, marginTop: 1 },
  // --- Perfil objetivo ---
  targetCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    marginHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.border,
  },
  targetName: { color: palette.text, fontFamily: fonts.extrabold, fontSize: font.h2, includeFontPadding: false },
  targetMeta: { color: palette.textDim, fontSize: font.small, marginTop: 2, fontVariant: ['tabular-nums'] },
  tabs: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, marginTop: spacing.md },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: spacing.lg,
    borderRadius: radius.sm, borderWidth: 1, borderColor: palette.borderStrong,
  },
  tabOn: { backgroundColor: palette.accent, borderColor: palette.accent, paddingLeft: spacing.md },
  tabText: { color: palette.textDim, fontFamily: fonts.semibold, fontSize: font.small },
  tabTextOn: { color: palette.onAccent },
  cell: { width: cellSize, height: cellSize, borderRadius: radius.sm, backgroundColor: palette.surface },
  playBadge: {
    position: 'absolute', top: 6, right: 6,
    backgroundColor: 'rgba(22,13,20,0.7)', borderRadius: radius.pill, padding: 5,
  },
  errorBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, margin: spacing.lg, padding: spacing.lg,
    borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(255,181,71,0.45)', backgroundColor: 'rgba(255,181,71,0.06)',
  },
  error: { flex: 1, color: palette.text, fontSize: font.body, lineHeight: 21 },
  empty: { color: palette.textDim, textAlign: 'center', padding: spacing.xl, fontSize: font.body },
  // --- Visor pantalla completa ---
  viewerBackdrop: { flex: 1, backgroundColor: 'rgba(5,9,14,0.96)', alignItems: 'center', justifyContent: 'center' },
  viewerClose: {
    position: 'absolute', top: 44, right: 16, zIndex: 2, width: 48, height: 48,
    alignItems: 'center', justifyContent: 'center',
  },
  viewerImage: { width: '100%', height: '80%' },
  viewerBtn: {
    position: 'absolute', bottom: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: palette.accent, height: 52, paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
  },
  viewerBtnText: { color: palette.onAccent, fontFamily: fonts.extrabold, fontSize: font.body },
});
