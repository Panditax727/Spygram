import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import { getDb } from '@/db/database';

/**
 * Copia de seguridad de los datos locales: lista blanca, escaneos guardados
 * y registro de unfollows. La sesión de Instagram no se incluye: está cifrada
 * con una clave de este teléfono y no puede moverse a otro.
 */

export const BACKUP_FORMAT = 1;

/** Usuario de un escaneo: [pk, username, full_name, pic, verified, private, kind] */
export type BackupUser = [string, string, string, string, number, number, string];

export interface BackupSnapshot {
  account_id: string;
  taken_at: number;
  following_count: number;
  followers_count: number;
  users: BackupUser[];
}

export interface Backup {
  app: 'spygram';
  format: number;
  exportedAt: number;
  whitelist: { account_id: string; username: string; added_at: number }[];
  snapshots: BackupSnapshot[];
  unfollowHistory: { account_id: string; username: string; at: number; result: string }[];
}

export interface ImportSummary {
  whitelist: number;
  snapshots: number;
  unfollows: number;
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Valida el texto de un archivo de copia y devuelve los datos, o lanza un error legible. */
export function parseBackup(text: string): Backup {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es una copia de Spygram.');
  }
  if (!data || data.app !== 'spygram' || !isNum(data.format)) {
    throw new Error('El archivo no es una copia de Spygram.');
  }
  if (data.format > BACKUP_FORMAT) {
    throw new Error('Esta copia es de una versión más nueva de Spygram. Actualiza la app e inténtalo de nuevo.');
  }
  const whitelist = Array.isArray(data.whitelist) ? data.whitelist : [];
  const snapshots = Array.isArray(data.snapshots) ? data.snapshots : [];
  const unfollowHistory = Array.isArray(data.unfollowHistory) ? data.unfollowHistory : [];
  return {
    app: 'spygram',
    format: data.format,
    exportedAt: isNum(data.exportedAt) ? data.exportedAt : 0,
    whitelist: whitelist.filter(
      (w: any) => w && isStr(w.account_id) && isStr(w.username) && isNum(w.added_at)
    ),
    snapshots: snapshots
      .filter(
        (s: any) =>
          s && isStr(s.account_id) && isNum(s.taken_at) &&
          isNum(s.following_count) && isNum(s.followers_count) && Array.isArray(s.users)
      )
      .map((s: any) => ({
        ...s,
        users: s.users.filter(
          (u: any) => Array.isArray(u) && u.length === 7 && isStr(u[0]) && isStr(u[1]) && isStr(u[6])
        ),
      })),
    unfollowHistory: unfollowHistory.filter(
      (h: any) => h && isStr(h.account_id) && isStr(h.username) && isNum(h.at) && isStr(h.result)
    ),
  };
}

/** Nombre del archivo exportado, con la fecha del día: spygram-copia-2026-12-10.json */
export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `spygram-copia-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

async function buildBackup(): Promise<Backup> {
  const db = getDb();
  const whitelist = await db.getAllAsync<Backup['whitelist'][number]>(
    'SELECT account_id, username, added_at FROM whitelist'
  );
  const snaps = await db.getAllAsync<{ id: number } & Omit<BackupSnapshot, 'users'>>(
    'SELECT id, account_id, taken_at, following_count, followers_count FROM snapshots ORDER BY taken_at'
  );
  const snapshots: BackupSnapshot[] = [];
  for (const { id, ...s } of snaps) {
    const rows = await db.getAllAsync<any>(
      'SELECT pk, username, full_name, pic, verified, private, kind FROM snapshot_users WHERE snapshot_id = ?',
      [id]
    );
    snapshots.push({
      ...s,
      users: rows.map((r) => [r.pk, r.username, r.full_name ?? '', r.pic ?? '', r.verified ? 1 : 0, r.private ? 1 : 0, r.kind]),
    });
  }
  const unfollowHistory = await db.getAllAsync<Backup['unfollowHistory'][number]>(
    'SELECT account_id, username, at, result FROM unfollow_history ORDER BY at'
  );
  return { app: 'spygram', format: BACKUP_FORMAT, exportedAt: Date.now(), whitelist, snapshots, unfollowHistory };
}

/**
 * Guarda la copia en una carpeta que elige el usuario (por ejemplo, Descargas).
 * Devuelve el nombre del archivo, o null si el usuario canceló.
 */
export async function exportBackup(): Promise<string | null> {
  const SAF = FileSystem.StorageAccessFramework;
  const perm = await SAF.requestDirectoryPermissionsAsync();
  if (!perm.granted) return null;
  const name = backupFileName();
  const uri = await SAF.createFileAsync(perm.directoryUri, name.replace(/\.json$/, ''), 'application/json');
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(await buildBackup()));
  return name;
}

/**
 * Añade los datos de una copia a los que ya hay, sin borrar nada.
 * Los escaneos y unfollows que ya existen (misma cuenta y misma hora) no se duplican.
 */
export async function importBackupData(backup: Backup): Promise<ImportSummary> {
  const db = getDb();
  const summary: ImportSummary = { whitelist: 0, snapshots: 0, unfollows: 0 };
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const w of backup.whitelist) {
      const r = await tx.runAsync(
        'INSERT OR IGNORE INTO whitelist (account_id, username, added_at) VALUES (?, ?, ?)',
        [w.account_id, w.username, w.added_at]
      );
      summary.whitelist += r.changes;
    }
    for (const s of backup.snapshots) {
      const exists = await tx.getFirstAsync(
        'SELECT 1 FROM snapshots WHERE account_id = ? AND taken_at = ?',
        [s.account_id, s.taken_at]
      );
      if (exists) continue;
      const r = await tx.runAsync(
        'INSERT INTO snapshots (account_id, taken_at, following_count, followers_count) VALUES (?, ?, ?, ?)',
        [s.account_id, s.taken_at, s.following_count, s.followers_count]
      );
      const stmt = await tx.prepareAsync(
        'INSERT OR IGNORE INTO snapshot_users (snapshot_id, pk, username, full_name, pic, verified, private, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      );
      try {
        for (const u of s.users) await stmt.executeAsync([r.lastInsertRowId, ...u]);
      } finally {
        await stmt.finalizeAsync();
      }
      summary.snapshots++;
    }
    for (const h of backup.unfollowHistory) {
      const exists = await tx.getFirstAsync(
        'SELECT 1 FROM unfollow_history WHERE account_id = ? AND username = ? AND at = ?',
        [h.account_id, h.username, h.at]
      );
      if (exists) continue;
      await tx.runAsync(
        'INSERT INTO unfollow_history (account_id, username, at, result) VALUES (?, ?, ?, ?)',
        [h.account_id, h.username, h.at, h.result]
      );
      summary.unfollows++;
    }
  });
  return summary;
}

/** Abre el selector de archivos e importa la copia elegida. Devuelve null si el usuario canceló. */
export async function pickAndImportBackup(): Promise<ImportSummary | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const text = await FileSystem.readAsStringAsync(res.assets[0].uri);
  return importBackupData(parseBackup(text));
}
