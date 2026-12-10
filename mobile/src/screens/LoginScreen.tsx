import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, Image, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoginWebView } from '@/auth/LoginWebView';
import { useAuthStore } from '@/state/authStore';
import { Button, Icon, LineBadge } from '@/components';
import { palette, spacing, radius, font, fonts, lines, LineKey } from '@/theme';

const LOGO = require('../../assets/icon.png');

const FEATURES: { line: LineKey; text: string }[] = [
  { line: 'nofollow', text: 'Quién no te sigue de vuelta.' },
  { line: 'lost', text: 'Quién te dejó de seguir desde el último escaneo.' },
  { line: 'whitelist', text: 'Una lista blanca para proteger a quien quieras conservar.' },
];

export function LoginScreen() {
  const [showWeb, setShowWeb] = useState(false);
  const setSession = useAuthStore((s) => s.setSession);

  return (
    <SafeAreaView style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
          <Text style={styles.brand} accessibilityRole="header">Spy<Text style={{ color: palette.accent }}>gram</Text></Text>
          <Text style={styles.tag}>Tus seguidores de Instagram, línea por línea.</Text>
        </View>

        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.line} style={styles.feature}>
              <LineBadge line={f.line} size={32} />
              <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{lines[f.line].label}</Text>
                <Text style={styles.featureDesc}>{f.text}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.privacy}>
          <Icon name="lock-closed" size={18} color={palette.text} />
          <Text style={styles.privacyText}>
            Inicias sesión en la página oficial de Instagram; Spygram nunca ve tu contraseña. La sesión se
            guarda cifrada en este teléfono y nada pasa por otros servidores.
          </Text>
        </View>

        <Button label="Conectar con Instagram" icon="log-in-outline" onPress={() => setShowWeb(true)} />
      </ScrollView>

      <Modal visible={showWeb} animationType="slide" onRequestClose={() => setShowWeb(false)}>
        <LoginWebView
          onCancel={() => setShowWeb(false)}
          onSuccess={(s) => {
            setShowWeb(false);
            setSession(s);
          }}
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.bg },
  container: { flexGrow: 1, padding: spacing.xl, justifyContent: 'center' },
  hero: { marginBottom: spacing.xxl },
  logo: { width: 72, height: 72, borderRadius: 20, marginBottom: spacing.xl },
  brand: { fontSize: 48, fontFamily: fonts.black, color: palette.text, letterSpacing: -1.2, includeFontPadding: false },
  tag: { color: palette.textDim, marginTop: spacing.sm, fontSize: font.title, lineHeight: 23 },
  features: { gap: spacing.lg, marginBottom: spacing.xl },
  feature: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  featureTitle: { color: palette.text, fontFamily: fonts.semibold, fontSize: font.title, includeFontPadding: false },
  featureDesc: { color: palette.textDim, fontSize: font.small, marginTop: 2, lineHeight: 18 },
  privacy: {
    flexDirection: 'row', gap: spacing.md, padding: spacing.lg, marginBottom: spacing.xl,
    borderRadius: radius.lg, backgroundColor: palette.bgAlt, borderWidth: 1, borderColor: palette.border,
  },
  privacyText: { flex: 1, color: palette.textDim, fontSize: font.small, lineHeight: 19 },
});
