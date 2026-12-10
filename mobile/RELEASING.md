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

## Clave de firma (hazlo una vez)

Android solo instala una actualización si está firmada con la **misma clave** que la versión instalada.
Sin clave propia, el workflow usa la clave de depuración pública de React Native: funciona, pero cualquiera
podría firmar con ella una app falsa que se instale encima de Spygram.

Para usar una clave propia:

1. Crea la clave (guarda el archivo y las contraseñas en un lugar seguro: si los pierdes, nadie podrá
   actualizar sin desinstalar primero):

   ```powershell
   keytool -genkeypair -v -keystore spygram-release.keystore -alias spygram -keyalg RSA -keysize 4096 -validity 10000
   ```

2. En GitHub: **Settings → Secrets and variables → Actions → New repository secret**, crea:

   | Secret | Valor |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | el archivo en base64: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("spygram-release.keystore"))` |
   | `ANDROID_KEYSTORE_PASSWORD` | contraseña del almacén |
   | `ANDROID_KEY_ALIAS` | `spygram` |
   | `ANDROID_KEY_PASSWORD` | contraseña de la clave |

3. **No subas** `spygram-release.keystore` al repositorio (`*.keystore` ya está en `.gitignore`).

Cambiar de clave obliga a desinstalar una vez la versión anterior (se pierden los escaneos guardados en el
teléfono), así que conviene configurarla antes de repartir la app.
