import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator } from 'react-native';
import { RootNavigator } from '@/navigation/AppNavigator';
import { initDatabase } from '@/db/database';
import { loadSession, loadProfile } from '@/auth/session';
import { isLockEnabled } from '@/auth/appLock';
import { LockScreen } from '@/screens/LockScreen';
import { useAuthStore } from '@/state/authStore';
import { useConfigStore } from '@/state/configStore';
import { useScanStore } from '@/state/scanStore';
import { loadLatestScan } from '@/services/scanner';
import { useUpdateStore } from '@/state/updateStore';
import { UpdateSheet } from '@/components/UpdateSheet';
import { navTheme, palette } from '@/theme';
import {
  useFonts,
  Overpass_400Regular,
  Overpass_600SemiBold,
  Overpass_700Bold,
  Overpass_800ExtraBold,
  Overpass_900Black,
} from '@expo-google-fonts/overpass';

export default function App() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Overpass_400Regular,
    Overpass_600SemiBold,
    Overpass_700Bold,
    Overpass_800ExtraBold,
    Overpass_900Black,
  });
  const [locked, setLocked] = useState(false);
  const setSession = useAuthStore((s) => s.setSession);
  const setProfile = useAuthStore((s) => s.setProfile);
  const hydrateConfig = useConfigStore((s) => s.hydrate);
  const setResult = useScanStore((s) => s.setResult);
  const checkUpdate = useUpdateStore((s) => s.check);

  // Busca una versión nueva en GitHub una vez por arranque, ya dentro de la app.
  useEffect(() => {
    if (ready && !locked) void checkUpdate();
  }, [ready, locked, checkUpdate]);

  useEffect(() => {
    (async () => {
      await initDatabase();
      const [s, p, lock] = await Promise.all([loadSession(), loadProfile(), isLockEnabled(), hydrateConfig()]);
      if (s) setSession(s);
      if (p) setProfile(p);
      if (s && lock) setLocked(true);
      // Restaura el último escaneo guardado para no tener que re-escanear al abrir.
      if (s) {
        try {
          const last = await loadLatestScan(s.ds_user_id);
          if (last) setResult(last);
        } catch { /* sin escaneos previos */ }
      }
      setReady(true);
    })();
  }, [setSession, setProfile, hydrateConfig, setResult]);

  // Si la fuente falla, seguimos con la del sistema en vez de quedarnos en blanco.
  if (!ready || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg, justifyContent: 'center' }}>
        <ActivityIndicator color={palette.accent} size="large" />
      </View>
    );
  }

  if (locked) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor={palette.bg} />
        <LockScreen onUnlock={() => setLocked(false)} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <StatusBar style="light" backgroundColor={palette.bg} />
        <RootNavigator />
        <UpdateSheet />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
