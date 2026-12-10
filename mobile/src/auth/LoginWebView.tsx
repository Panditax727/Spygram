import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { WebView, WebViewNavigation } from 'react-native-webview';
import CookieManager from '@react-native-cookies/cookies';
import { IgSession, saveSession } from './session';
import { palette, fonts } from '@/theme';

const IG_URL = 'https://www.instagram.com';
const LOGIN_URL = 'https://www.instagram.com/accounts/login/';
const DESKTOP_UA =
  'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

// Solo para leer www-claim (no es cookie); sessionid es HttpOnly y se lee con CookieManager.
const JS_CLAIM = `
(function () {
  try {
    var claim = null;
    try { claim = window.sessionStorage.getItem('www-claim-v2'); } catch (e) {}
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'claim', wwwClaim: claim }));
  } catch (e) {}
})();
true;
`;

interface Props {
  onSuccess: (s: IgSession) => void;
  onCancel: () => void;
}

export function LoginWebView({ onSuccess, onCancel }: Props) {
  const webRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('Inicia sesión en Instagram…');
  const capturedRef = useRef(false);
  const wwwClaimRef = useRef<string | undefined>(undefined);

  // Lee las cookies reales del WebView (incluye sessionid HttpOnly, que document.cookie no ve).
  const tryCaptureFromCookieStore = useCallback(async () => {
    if (capturedRef.current) return;
    try {
      const jar = await CookieManager.get(IG_URL, true);
      const sessionid = jar.sessionid?.value;
      const dsUserId = jar.ds_user_id?.value;
      const csrftoken = jar.csrftoken?.value;
      if (!sessionid || !dsUserId) {
        setStatus('Esperando a que completes el inicio de sesión…');
        return;
      }
      capturedRef.current = true;
      setStatus('Sesión detectada, guardando en Spygram…');
      const session: IgSession = {
        sessionid,
        csrftoken: csrftoken || '',
        ds_user_id: dsUserId,
        mid: jar.mid?.value,
        ig_did: jar.ig_did?.value,
        rur: jar.rur?.value,
        wwwClaim: wwwClaimRef.current,
        savedAt: Date.now(),
      };
      await saveSession(session);
      onSuccess(session);
    } catch {
      setStatus('No se pudieron leer las cookies. Reintenta iniciar sesión.');
    }
  }, [onSuccess]);

  const onNav = useCallback(
    (nav: WebViewNavigation) => {
      webRef.current?.injectJavaScript(JS_CLAIM);
      // Tras cualquier navegación dentro de instagram.com, intenta capturar.
      if (/instagram\.com/.test(nav.url)) void tryCaptureFromCookieStore();
    },
    [tryCaptureFromCookieStore]
  );

  const handleMessage = useCallback((event: { nativeEvent: { data: string } }) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data);
      if (payload.type === 'claim' && payload.wwwClaim) wwwClaimRef.current = payload.wwwClaim;
    } catch {
      /* ignore */
    }
  }, []);

  // Sondeo periódico: cuando el login termina no siempre hay evento de navegación.
  useEffect(() => {
    const id = setInterval(() => { void tryCaptureFromCookieStore(); }, 1500);
    return () => clearInterval(id);
  }, [tryCaptureFromCookieStore]);

  return (
    <View style={styles.container}>
      <View style={styles.bar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>Spygram</Text>
          <Text style={styles.title} numberOfLines={1}>{status}</Text>
        </View>
        <TouchableOpacity onPress={onCancel}>
          <Text style={styles.cancel}>Cancelar</Text>
        </TouchableOpacity>
      </View>
      <WebView
        ref={webRef}
        source={{ uri: LOGIN_URL }}
        userAgent={DESKTOP_UA}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => { setLoading(false); void tryCaptureFromCookieStore(); }}
        onNavigationStateChange={onNav}
        onMessage={handleMessage}
        injectedJavaScript={JS_CLAIM}
        style={{ flex: 1 }}
      />
      {loading && (
        <View style={styles.spinner}>
          <ActivityIndicator color={palette.accent} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.bg },
  bar: {
    padding: 12,
    backgroundColor: palette.bgAlt,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { color: palette.accent, fontFamily: fonts.extrabold, fontSize: 15 },
  title: { color: palette.textDim, fontSize: 12 },
  cancel: { color: palette.accent, fontFamily: fonts.bold },
  spinner: { position: 'absolute', top: 60, right: 12 },
});
