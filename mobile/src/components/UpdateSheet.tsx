import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable, ScrollView, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUpdateStore } from '@/state/updateStore';
import { currentVersion, formatSize, isOfficialBuild } from '@/services/updater';
import { palette, spacing, radius, font, fonts } from '@/theme';
import { Button } from './Button';
import { Icon } from './Icon';

/** Hoja inferior que anuncia una versión nueva y la descarga e instala desde GitHub. */
export function UpdateSheet() {
  const insets = useSafeAreaInsets();
  const { sheetOpen, info, status, progress, error, install, cancel, later, closeSheet } = useUpdateStore();
  if (!info) return null;

  const busy = status === 'downloading';
  const pct = Math.round(progress * 100);

  return (
    <Modal
      visible={sheetOpen}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => (busy ? undefined : closeSheet())}
    >
      <Pressable style={styles.backdrop} onPress={() => (busy ? undefined : closeSheet())} accessibilityLabel="Cerrar" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]} accessibilityViewIsModal>
        <View style={styles.handle} />

        <View style={styles.head}>
          <View style={styles.iconBox}>
            <Icon name="arrow-down-circle" size={28} color={palette.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} accessibilityRole="header">Nueva versión disponible</Text>
            <Text style={styles.versions}>
              <Text style={styles.dim}>{currentVersion()}</Text>
              {'  →  '}
              <Text style={styles.newVer}>{info.version}</Text>
              {info.sizeBytes ? <Text style={styles.dim}>{`  ·  ${formatSize(info.sizeBytes)}`}</Text> : null}
            </Text>
          </View>
        </View>

        {info.changes.length > 0 && (
          <ScrollView style={styles.changes} contentContainerStyle={{ gap: spacing.sm }}>
            <Text style={styles.changesTitle}>Novedades</Text>
            {info.changes.map((c) => (
              <View key={c} style={styles.change}>
                <View style={styles.dot} />
                <Text style={styles.changeText}>{c}</Text>
              </View>
            ))}
          </ScrollView>
        )}

        {busy && (
          <View style={styles.progressBox} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.progressText}>Descargando… {pct}%</Text>
          </View>
        )}

        {!isOfficialBuild && (
          <View style={styles.errorBox}>
            <Icon name="information-circle" size={18} color={palette.warning} />
            <Text style={styles.errorText}>
              Esta copia de Spygram no se instaló desde GitHub, así que Android no dejará actualizarla
              encima. Desinstálala e instala la versión de GitHub. Se borrarán tu sesión, tu historial y tu
              lista blanca; las próximas actualizaciones ya se harán desde aquí.
            </Text>
          </View>
        )}

        {status === 'installing' && (
          <Text style={styles.note}>
            Se abrió el instalador de Android. Si te pide permiso para «instalar apps desconocidas», actívalo para
            Spygram y vuelve atrás. Tus datos se conservan.
          </Text>
        )}

        {status === 'error' && !!error && (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Icon name="alert-circle" size={18} color={palette.warning} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.actions}>
          {busy ? (
            <Button label="Cancelar descarga" variant="secondary" icon="close" onPress={cancel} />
          ) : (
            <>
              {isOfficialBuild ? (
                <Button
                  label={status === 'installing' || status === 'error' ? 'Volver a intentar' : 'Actualizar ahora'}
                  icon="download-outline"
                  onPress={install}
                />
              ) : (
                <Button label="Abrir la descarga en GitHub" icon="open-outline" onPress={() => Linking.openURL(info.pageUrl)} />
              )}
              <View style={styles.row}>
                <Pressable onPress={later} style={styles.link} accessibilityRole="button">
                  <Text style={styles.linkText}>Más tarde</Text>
                </Pressable>
                <Pressable onPress={() => Linking.openURL(info.pageUrl)} style={styles.link} accessibilityRole="link">
                  <Text style={styles.linkText}>Ver en GitHub</Text>
                  <Icon name="open-outline" size={16} color={palette.textDim} />
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,5,9,0.6)' },
  sheet: {
    backgroundColor: palette.bgAlt, borderTopLeftRadius: radius.lg + 8, borderTopRightRadius: radius.lg + 8,
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.lg,
    borderTopWidth: 1, borderColor: palette.border, maxHeight: '85%',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: palette.borderStrong },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  iconBox: {
    width: 52, height: 52, borderRadius: 16, backgroundColor: palette.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: palette.text, fontFamily: fonts.extrabold, fontSize: font.h2, includeFontPadding: false },
  versions: { marginTop: 4, color: palette.text, fontSize: font.body, fontVariant: ['tabular-nums'] },
  dim: { color: palette.textDim },
  newVer: { color: palette.accent, fontFamily: fonts.bold },
  changes: { maxHeight: 220 },
  changesTitle: { color: palette.textDim, fontFamily: fonts.semibold, fontSize: font.small },
  change: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.accent, marginTop: 8 },
  changeText: { flex: 1, color: palette.text, fontSize: font.body, lineHeight: 21 },
  progressBox: { gap: spacing.sm },
  track: { height: 8, borderRadius: 4, backgroundColor: palette.surface, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: palette.accent },
  progressText: { color: palette.textDim, fontSize: font.small, fontVariant: ['tabular-nums'] },
  note: { color: palette.textDim, fontSize: font.small, lineHeight: 19 },
  errorBox: {
    flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md,
    borderWidth: 1, borderColor: 'rgba(255,181,71,0.45)', backgroundColor: 'rgba(255,181,71,0.06)',
  },
  errorText: { flex: 1, color: palette.text, fontSize: font.small, lineHeight: 19 },
  actions: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: spacing.sm },
  linkText: { color: palette.textDim, fontFamily: fonts.semibold, fontSize: font.body },
});
