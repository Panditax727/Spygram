# Spygram Mobile (APK)

Portado a Android nativo de las funciones de [Spygram](https://github.com/Panditax727/Spygram) con arquitectura decoupled, sesión segura y persistencia local.

## 1. Arquitectura

```
+-----------------------------+          +---------------------------+
|         APK (RN + TS)      |          |    Instagram Web API      |
|                             |          |  (i.instagram.com / www)  |
|  +-----------------------+  |          +---------------------------+
|  |  LoginWebView         |  |  cookies       ^
|  |  (react-native-webview)| ------------->   |
|  +----------+------------+  |                |  fetch (User-Agent móvil,
|             |               |                |   Referer, CSRF, WWW-Claim,
|             v               |                |   Cookie: sessionid=…)
|  +----------+------------+  |                |
|  |  SecureStore/Keychain |  |                |
|  |  (IgSession cifrada)  |  |                |
|  +----------+------------+  |                |
|             |               |                |
|             v               |                |
|  +----------+------------+  |    HTTPS      |
|  |  InstagramClient      +--+--------------->
|  |   · RateLimiter (jitter 900–2200ms)      |
|  |   · Exponential backoff (429)            |
|  |   · Rotación User-Agent tras 429         |
|  |   · Detección feedback_required          |
|  +----------+------------+  |
|             |               |
|             v               |
|  +----------+------------+  |
|  |  Services             |  |
|  |   scanner.ts          |  |
|  |   unfollowService.ts  |  |
|  +----------+------------+  |
|             |               |
|             v               |
|  +----------+------------+  |
|  |  expo-sqlite (WAL)    |  |
|  |   snapshots           |  |
|  |   snapshot_users      |  |
|  |   whitelist           |  |
|  |   unfollow_history    |  |
|  |   profile_cache       |  |
|  +-----------------------+  |
|                             |
|  React Navigation           |
|  (Bottom tabs · Zustand)    |
+-----------------------------+
```

**Sin backend intermediario por defecto**: cada dispositivo golpea Instagram con su propia IP y sesión. Un proxy compartido levantaría alertas de fraude en cuentas legítimas.

Si se necesita un backend opcional (p. ej. para analítica agregada o notificaciones push), se sitúa como servicio separado (Node.js / Fastify) consumiendo únicamente datos no sensibles ya cacheados en el dispositivo; nunca almacena `sessionid`.

## 2. Stack

| Capa | Tecnología |
|---|---|
| UI | React Native 0.74 + Expo SDK 51 |
| Lenguaje | TypeScript strict |
| Navegación | React Navigation (stack + bottom-tabs) |
| Estado | Zustand |
| WebView login | react-native-webview + inyección JS |
| Sesión cifrada | expo-secure-store (AES + Keystore/Keychain) |
| BBDD local | expo-sqlite (WAL, transacciones) |
| Cripto | expo-crypto |
| HTTP | fetch + capa `InstagramClient` con backoff, jitter y rotación UA |

## 3. Estructura

```
mobile/
├── App.tsx
├── app.json
├── package.json
├── src/
│   ├── api/
│   │   ├── client.ts        # InstagramClient (headers, backoff, UA rotate)
│   │   ├── instagram.ts     # fetchFriendshipList, unfollow, fetchProfile, getFriendship
│   │   ├── rateLimit.ts     # RateLimiter + backoff()
│   │   └── userAgents.ts    # pool + rotate
│   ├── auth/
│   │   ├── LoginWebView.tsx # captura sessionid, csrftoken, ds_user_id, mid, ig_did, rur, www-claim
│   │   └── session.ts       # SecureStore (WHEN_UNLOCKED)
│   ├── db/
│   │   ├── database.ts      # schema + PRAGMA WAL
│   │   └── repositories.ts  # snapshots, whitelist, history
│   ├── services/
│   │   ├── scanner.ts       # runScan → diff con snapshot previo
│   │   └── unfollowService.ts # runUnfollowBatch (pausas + límite diario)
│   ├── state/
│   │   ├── authStore.ts
│   │   └── scanStore.ts
│   ├── screens/{Login,Home,Lists,History,Settings}Screen.tsx
│   ├── navigation/AppNavigator.tsx
│   ├── theme/colors.ts
│   └── utils/sleep.ts
└── eas.json
```

## 4. Módulo de login e inyección/captura de cookies

`src/auth/LoginWebView.tsx` embebe un `WebView` apuntando a `https://www.instagram.com/accounts/login/`, con `sharedCookiesEnabled` y `thirdPartyCookiesEnabled` a `true`. En cada cambio de navegación se inyecta un snippet que serializa `document.cookie` y `sessionStorage['www-claim-v2']` vía `window.ReactNativeWebView.postMessage`.

Cuando el mensaje contiene `sessionid` y `ds_user_id`, se construye un `IgSession` y se persiste con `expo-secure-store` usando la política `WHEN_UNLOCKED` (queda cifrado en Keystore/Keychain, solo accesible con el dispositivo desbloqueado). El WebView se cierra.

**Revalidación**: cualquier respuesta con `login_required` o `401/403` marca el error como `fatal: true`; la UI muestra el `LoginScreen` y solicita reautenticar por WebView.

**Checkpoints/captcha**: como el flujo transcurre dentro del WebView de Instagram, cualquier checkpoint (`/challenge/…`) se resuelve visualmente por el usuario en la misma pantalla. Ninguna heurística intenta bypass.

## 5. Servicio de consultas y rate limiting

`InstagramClient.request()` compone estas defensas por petición:

1. **Cola serial con jitter** (`RateLimiter` 900–2200 ms mínimo entre requests).
2. **Backoff exponencial** en `429`: 90 s → 180 s → 270 s → 360 s + jitter aleatorio.
3. **Rotación de User-Agent** al recibir `429`, tomando del pool 5 UAs móviles reales.
4. **Cabeceras completas**: `X-IG-App-ID`, `X-CSRFToken`, `X-IG-WWW-Claim`, `Referer`, `Origin`, `Cookie` con serialización estricta.
5. **Detección de `feedback_required` / `spam`**: se lanza como error `block: true, fatal: true` para detener el ciclo. `unfollowService` corta el batch y registra el evento.
6. **Detección de `login_required`** → invalida la sesión.
7. **Cancelación cooperativa** vía objeto `{ aborted: boolean }`.

`unfollowService` añade:
- Pausa aleatoria por unfollow: 45–90 s (modo `safe`) o 25–50 s (modo `normal`).
- Descanso de 4–6 min cada 10 unfollows.
- Corta a los 3 fallos consecutivos.
- **Límite diario** consultado desde `unfollow_history` (por defecto 150/24 h).

## 6. Persistencia local

`expo-sqlite` con WAL habilitado. Tablas:

| Tabla | Uso |
|---|---|
| `snapshots` | Metadatos por escaneo (fecha, totales) |
| `snapshot_users` | Todos los usuarios de cada escaneo (following/followers) |
| `whitelist` | Cuentas protegidas por `account_id + username` |
| `unfollow_history` | Registro de cada intento (`ok/fail/blocked`), base del límite diario |
| `profile_cache` | Perfil completo cacheado (bio, contadores) |
| `settings` | Preferencias (velocidad, límite, orden) |

Se conservan los 10 escaneos más recientes por cuenta (`pruneSnapshots`).

## 7. Compilar la APK

### 7.1 Requisitos

- Node.js ≥ 18
- JDK 17
- Android SDK 34 + Build-Tools 34
- Watchman (opcional)

### 7.2 Instalación

```bash
cd mobile
npm install
```

### 7.3 Ejecutar en desarrollo

```bash
npx expo run:android           # dev-client sobre emulador/dispositivo
```

### 7.4 Build APK Release local (Gradle)

```bash
npx expo prebuild --clean --platform android
cd android
./gradlew assembleRelease
# APK en android/app/build/outputs/apk/release/app-release.apk
```

Firma release (una sola vez):

```bash
keytool -genkey -v -keystore spygram.jks -keyalg RSA -keysize 2048 \
        -validity 10000 -alias spygram
```

Colocar `spygram.jks` en `mobile/android/app/` y añadir a `android/gradle.properties`:

```
SPYGRAM_UPLOAD_STORE_FILE=spygram.jks
SPYGRAM_UPLOAD_KEY_ALIAS=spygram
SPYGRAM_UPLOAD_STORE_PASSWORD=***
SPYGRAM_UPLOAD_KEY_PASSWORD=***
```

Editar `android/app/build.gradle` bloque `signingConfigs.release` con esas variables y volver a lanzar `./gradlew assembleRelease`.

### 7.5 Build APK cloud (EAS)

```bash
npm i -g eas-cli
eas login
eas build -p android --profile production
# Descarga el .apk desde el enlace que devuelve EAS.
```

Perfil `production` en `eas.json` ya está fijado a `buildType: "apk"` (no AAB).

## 8. Riesgos y cumplimiento

- Uso bajo responsabilidad del usuario. Instagram desalienta la automatización; los cortafuegos internos (`feedback_required`, checkpoints, shadow bans) siguen activos.
- La app no comparte datos con terceros. Todas las cookies y snapshots viven en el dispositivo.
- No incluye bypass de captcha ni obfuscación anti-detección.
