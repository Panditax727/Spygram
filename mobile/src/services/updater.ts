import { Platform } from 'react-native';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as SecureStore from 'expo-secure-store';
import { extractChangelog, isNewer, parseVersion } from '@/utils/version';

/** Repositorio donde se publican las versiones (GitHub Releases). */
export const UPDATE_REPO = 'Panditax727/Spygram';
const LATEST_URL = `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`;
const DOWNLOAD_PREFIX = `https://github.com/${UPDATE_REPO}/releases/download/`;
const SKIP_KEY = 'spygram.update.skip';

export interface UpdateInfo {
  version: string;
  title: string;
  changes: string[];
  apkUrl: string;
  apkName: string;
  sizeBytes: number;
  pageUrl: string;
  publishedAt: string;
}

/**
 * true en los APK que compila GitHub Actions (firmados con la clave oficial). Una copia compilada en
 * otro equipo lleva otra firma, y Android rechaza instalar la versión oficial encima de ella.
 */
export const isOfficialBuild = process.env.EXPO_PUBLIC_OFFICIAL_BUILD === '1';

/** Versión instalada, leída del propio APK (versionName). */
export function currentVersion(): string {
  return Application.nativeApplicationVersion || Constants.expoConfig?.version || '0.0.0';
}

interface GhAsset { name: string; browser_download_url: string; size: number }
interface GhRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  html_url: string;
  published_at: string;
  draft: boolean;
  prerelease: boolean;
  assets: GhAsset[];
}

/** Consulta la última release publicada. Devuelve null si no hay APK válido en ella. */
export async function fetchLatestRelease(signal?: AbortSignal): Promise<UpdateInfo | null> {
  const res = await fetch(LATEST_URL, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    signal,
  });
  if (res.status === 404) return null; // aún no hay ninguna release
  if (res.status === 403 || res.status === 429) throw new Error('GitHub limitó las consultas. Prueba en un rato.');
  if (!res.ok) throw new Error(`GitHub respondió ${res.status}.`);

  const rel = (await res.json()) as GhRelease;
  if (rel.draft || rel.prerelease || !parseVersion(rel.tag_name)) return null;

  // Solo aceptamos un APK publicado en este mismo repositorio.
  const apk = rel.assets.find(
    (a) => a.name.toLowerCase().endsWith('.apk') && a.browser_download_url.startsWith(DOWNLOAD_PREFIX),
  );
  if (!apk) return null;

  const version = rel.tag_name.replace(/^v/, '');
  return {
    version,
    title: rel.name || `Spygram ${version}`,
    changes: extractChangelog(rel.body),
    apkUrl: apk.browser_download_url,
    apkName: apk.name,
    sizeBytes: apk.size,
    pageUrl: rel.html_url,
    publishedAt: rel.published_at,
  };
}

/** Devuelve la actualización si la última release es más nueva que la instalada. */
export async function checkForUpdate(signal?: AbortSignal): Promise<UpdateInfo | null> {
  if (Platform.OS !== 'android') return null;
  const latest = await fetchLatestRelease(signal);
  if (!latest || !isNewer(latest.version, currentVersion())) return null;
  return latest;
}

/** Versión que el usuario pidió no volver a recordar (hasta que salga otra más nueva). */
export async function getSkippedVersion(): Promise<string | null> {
  try { return await SecureStore.getItemAsync(SKIP_KEY); } catch { return null; }
}

export async function setSkippedVersion(version: string | null): Promise<void> {
  try {
    if (version) await SecureStore.setItemAsync(SKIP_KEY, version);
    else await SecureStore.deleteItemAsync(SKIP_KEY);
  } catch { /* no es crítico */ }
}

let active: FileSystem.DownloadResumable | null = null;

/**
 * Descarga el APK a la caché y abre el instalador de Android. Android comprueba que la firma
 * coincide con la de la app instalada, así que un APK manipulado no podría instalarse encima.
 */
export async function downloadAndInstall(info: UpdateInfo, onProgress: (fraction: number) => void): Promise<void> {
  if (!info.apkUrl.startsWith(DOWNLOAD_PREFIX)) throw new Error('El enlace de descarga no es de GitHub.');
  const dest = `${FileSystem.cacheDirectory}Spygram-${info.version}.apk`;

  // Limpia descargas anteriores (p. ej. una interrumpida).
  await FileSystem.deleteAsync(dest, { idempotent: true });

  active = FileSystem.createDownloadResumable(info.apkUrl, dest, {}, (p) => {
    const total = p.totalBytesExpectedToWrite > 0 ? p.totalBytesExpectedToWrite : info.sizeBytes;
    if (total > 0) onProgress(Math.min(1, p.totalBytesWritten / total));
  });

  let result: FileSystem.FileSystemDownloadResult | undefined;
  try {
    result = await active.downloadAsync();
  } finally {
    active = null;
  }
  if (!result) throw new Error('Descarga cancelada.');
  if (result.status !== 200) throw new Error(`La descarga falló (HTTP ${result.status}).`);

  const file = await FileSystem.getInfoAsync(result.uri);
  if (!file.exists || (info.sizeBytes > 0 && file.size !== info.sizeBytes)) {
    await FileSystem.deleteAsync(result.uri, { idempotent: true });
    throw new Error('El archivo descargado está incompleto. Vuelve a intentarlo.');
  }

  onProgress(1);
  const contentUri = await FileSystem.getContentUriAsync(result.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    type: 'application/vnd.android.package-archive',
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
  });
}

export async function cancelDownload(): Promise<void> {
  try { await active?.cancelAsync(); } catch { /* ya terminó */ }
  active = null;
}

export function formatSize(bytes: number): string {
  if (!bytes) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
