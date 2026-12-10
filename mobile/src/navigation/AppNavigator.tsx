import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@/state/authStore';
import { useUpdateStore } from '@/state/updateStore';
import { LoginScreen } from '@/screens/LoginScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { ListsScreen } from '@/screens/ListsScreen';
import { IncognitoScreen } from '@/screens/IncognitoScreen';
import { HistoryScreen } from '@/screens/HistoryScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { View, StyleSheet } from 'react-native';
import { palette, fonts } from '@/theme';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

type IoniconName = keyof typeof Ionicons.glyphMap;
const TAB_ICONS: Record<string, [IoniconName, IoniconName]> = {
  Escaneo: ['scan-outline', 'scan'],
  Listas: ['people-outline', 'people'],
  Incógnito: ['eye-off-outline', 'eye-off'],
  Historial: ['time-outline', 'time'],
  Ajustes: ['settings-outline', 'settings'],
};

function MainTabs() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 6);
  const updateReady = useUpdateStore((s) => !!s.info && s.status !== 'uptodate');
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: palette.bg },
        headerShadowVisible: false,
        headerTintColor: palette.text,
        headerTitleStyle: { fontFamily: fonts.black, fontSize: 24 },
        headerTitleAlign: 'left',
        sceneStyle: { backgroundColor: palette.bg },
        tabBarStyle: {
          backgroundColor: palette.bgAlt,
          borderTopColor: palette.border,
          height: 72 + bottomInset,
          paddingBottom: bottomInset + 6,
          paddingTop: 10,
        },
        tabBarLabelStyle: { fontSize: 12, fontFamily: fonts.semibold, marginTop: 4 },
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.textDim,
        tabBarIcon: ({ focused, color }) => {
          const pair = TAB_ICONS[route.name] || ['ellipse-outline', 'ellipse'];
          // Indicador de pastilla de Material 3 detrás del icono activo.
          return (
            <View style={[tabStyles.indicator, focused && tabStyles.indicatorOn]}>
              <Ionicons name={focused ? pair[1] : pair[0]} size={22} color={color} />
            </View>
          );
        },
      })}
    >
      <Tabs.Screen name="Escaneo" component={HomeScreen} options={{ headerShown: false }} />
      <Tabs.Screen name="Listas" component={ListsScreen} />
      <Tabs.Screen name="Incógnito" component={IncognitoScreen} />
      <Tabs.Screen name="Historial" component={HistoryScreen} />
      <Tabs.Screen
        name="Ajustes"
        component={SettingsScreen}
        options={{
          tabBarBadge: updateReady ? '' : undefined,
          tabBarBadgeStyle: { backgroundColor: palette.accent, minWidth: 10, maxHeight: 10, borderRadius: 5, top: 4 },
        }}
      />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const session = useAuthStore((s) => s.session);
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {session ? (
        <Stack.Screen name="Main" component={MainTabs} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
}

const tabStyles = StyleSheet.create({
  indicator: { width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  indicatorOn: { backgroundColor: palette.accentDim },
});
