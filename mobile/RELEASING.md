# Publicar una versión de la app

Cada versión genera automáticamente el APK en GitHub y lo deja en
[Releases](https://github.com/Panditax727/Spygram/releases) para que cualquiera lo descargue.

## Lanzar una versión

Desde `main`, con todo fusionado:

```powershell
git tag v1.1.0
git push origin v1.1.0
```

O sin terminal: en GitHub, pestaña **Actions** → **Publicar APK** → **Run workflow**, escribe la versión
(por ejemplo `1.1.0`) y pulsa **Run workflow**.

El workflow ([`.github/workflows/release-apk.yml`](../.github/workflows/release-apk.yml)) tarda unos 15–25 minutos:

1. Comprueba tipos, lint y tests. Si algo falla, no publica nada.
2. Pone la versión en la app (`1.1.0` → `versionCode` 10100).
3. Compila el APK para teléfonos ARM de 32 y 64 bits.
4. Lo firma con la clave de Spygram, si está configurada.
5. Crea la release `v1.1.0` con `Spygram-1.1.0.apk`, instrucciones de instalación y la lista de cambios.

Usa siempre un número mayor que el anterior (`1.0.1`, `1.1.0`, `2.0.0`…); si no, Android no deja actualizar.

## Actualizaciones dentro de la app

Cada vez que se abre, Spygram consulta la última release de este repositorio en GitHub
(`/releases/latest`). Si su versión es mayor que la instalada, muestra un aviso con las novedades y el
botón **Actualizar ahora**, que descarga el APK y abre el instalador de Android. También se puede buscar a
mano en **Ajustes → Buscar actualizaciones**.

- **Novedades:** salen de los títulos de los pull requests incluidos en la release, así que conviene ponerles
  títulos claros para quien usa la app.
- **Primera vez:** Android pide permitir «Instalar apps desconocidas» para Spygram.
- **«Más tarde»:** no vuelve a avisar de esa versión, pero sí de la siguiente.
- **Seguridad:** solo se aceptan APK publicados en este repositorio, y Android solo instala la actualización
  si está firmada con la misma clave que la app instalada.
- Las releases marcadas como *pre-release* o borrador no se ofrecen.

## Clave de firma (hazlo una vez)

Android solo instala una actualización si está firmada con la **misma clave** que la versión instalada.
Sin clave propia, el workflow usa la clave de depuración pública de React Native: funciona, pero cualquiera
podría firmar con ella una app falsa que se instale encima de Spygram.

Para crear la clave propia y subirla a GitHub, ejecuta desde la raíz del repositorio:

```powershell
powershell -ExecutionPolicy Bypass -File mobile\scripts\setup-signing.ps1
```

El script pide la contraseña dos veces, crea la clave en `%USERPROFILE%\spygram-keys\`, comprueba que
abre con esa contraseña y guarda en GitHub los secrets `ANDROID_KEYSTORE_BASE64`,
`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD` y `ANDROID_KEY_ALIAS`. Si ya había una clave, la
renombra a `.old-<fecha>` en vez de borrarla. Necesita el JDK de Eclipse Adoptium y `gh` con sesión iniciada.

Guarda el archivo de la clave y su contraseña en un lugar seguro: si los pierdes, nadie podrá actualizar sin
desinstalar primero. Usa una contraseña sin comillas dobles.

**No subas** `spygram-release.keystore` al repositorio (`*.keystore` ya está en `.gitignore`).

Cambiar de clave obliga a desinstalar una vez la versión anterior (se pierden los escaneos guardados en el
teléfono), así que conviene configurarla antes de repartir la app.
