import { InstagramClient } from '@/api/client';
import { fetchFriendshipList, IgUser } from '@/api/instagram';
import { computeDiff } from './diff';
import {
  latestSnapshotWithFollowersBefore,
  loadSnapshotUsers,
  saveSnapshot,
  pruneSnapshots,
  listSnapshots,
} from '@/db/repositories';

export interface ScanResult {
  snapshotId: number;
  following: IgUser[];
  followers: IgUser[];
  nofollow: IgUser[]; // sigo pero no me siguen
  fans: IgUser[];    // me siguen pero no sigo
  lost: IgUser[];    // se fueron respecto al snapshot anterior
  new: IgUser[];     // nuevos followers respecto al snapshot anterior
  previousDate?: number;
  scannedAt?: number; // cuándo se hizo este escaneo
}

export interface ScanConfig {
  scanFollowing: boolean;
  scanFollowers: boolean;
}

export interface ScanCallbacks {
  onLog: (msg: string) => void;
  onPhase?: (phase: 'following' | 'followers' | 'comparing') => void;
  onCount?: (kind: 'following' | 'followers', n: number) => void;
}

const DEFAULT_CONFIG: ScanConfig = { scanFollowing: true, scanFollowers: true };

export async function runScan(
  client: InstagramClient,
  cb: ScanCallbacks,
  config: ScanConfig = DEFAULT_CONFIG
): Promise<ScanResult> {
  const accountId = client.session.ds_user_id;
  const { onLog, onPhase, onCount } = cb;

  let following = new Map<string, IgUser>();
  let followers = new Map<string, IgUser>();

  if (config.scanFollowing) {
    onPhase?.('following');
    onLog('Leyendo a quién sigues…');
    following = await fetchFriendshipList(client, 'following', (n) => {
      onCount?.('following', n);
      onLog(`Seguidos: ${n}`);
    });
  }

  if (config.scanFollowers) {
    onPhase?.('followers');
    onLog('Leyendo quién te sigue…');
    followers = await fetchFriendshipList(client, 'followers', (n) => {
      onCount?.('followers', n);
      onLog(`Seguidores: ${n}`);
    });
  }

  // Si Instagram devuelve listas vacías (bloqueo suave, sesión rara), NO guardamos:
  // un snapshot vacío haría que el siguiente escaneo marque a todos como "nuevos".
  const readSomething =
    (config.scanFollowing && following.size > 0) || (config.scanFollowers && followers.size > 0);
  if (!readSomething) {
    throw new Error(
      'Instagram devolvió listas vacías. No se guardó el escaneo; inténtalo más tarde.'
    );
  }

  onPhase?.('comparing');
  onLog('Comparando y guardando…');
  // Comparamos contra el último escaneo que SÍ leyó seguidores (saltando los
  // parciales), y solo si este escaneo también los leyó.
  const prev = config.scanFollowers
    ? await latestSnapshotWithFollowersBefore(accountId, Date.now())
    : null;
  const prevFollowers = prev ? await loadSnapshotUsers(prev.id, 'followers') : undefined;
  const snapshotId = await saveSnapshot(accountId, following, followers);
  await pruneSnapshots(accountId, 10);

  const { nofollow, fans, lost, gained } = computeDiff(following, followers, prevFollowers, {
    hasFollowing: config.scanFollowing,
    hasFollowers: config.scanFollowers,
  });
  if (prevFollowers) {
    onLog(`Comparado con escaneo anterior: ${lost.length} se fueron, ${gained.length} nuevos.`);
  }

  return {
    snapshotId,
    following: [...following.values()],
    followers: [...followers.values()],
    nofollow, fans, lost, new: gained,
    previousDate: prev?.takenAt,
    scannedAt: Date.now(),
  };
}

/**
 * Reconstruye el último escaneo guardado desde la base de datos (sin tocar Instagram).
 * Permite mostrar los resultados al abrir la app sin tener que re-escanear cada vez.
 */
export async function loadLatestScan(accountId: string): Promise<ScanResult | null> {
  const snaps = await listSnapshots(accountId, 1);
  if (!snaps.length) return null;
  const latest = snaps[0];
  const hasFollowers = latest.followersCount > 0;
  const prev = hasFollowers
    ? await latestSnapshotWithFollowersBefore(accountId, latest.takenAt)
    : null;

  const [followingArr, followersArr] = await Promise.all([
    loadSnapshotUsers(latest.id, 'following'),
    loadSnapshotUsers(latest.id, 'followers'),
  ]);
  const following = new Map(followingArr.map((u) => [u.pk, u]));
  const followers = new Map(followersArr.map((u) => [u.pk, u]));

  const prevFollowers = prev ? await loadSnapshotUsers(prev.id, 'followers') : undefined;
  const { nofollow, fans, lost, gained } = computeDiff(following, followers, prevFollowers, {
    hasFollowing: latest.followingCount > 0,
    hasFollowers,
  });

  return {
    snapshotId: latest.id,
    following: followingArr,
    followers: followersArr,
    nofollow, fans, lost, new: gained,
    previousDate: prev?.takenAt,
    scannedAt: latest.takenAt,
  };
}
