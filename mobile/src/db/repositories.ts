import { getDb } from './database';
import { IgUser } from '@/api/instagram';

export interface StoredSnapshot {
  id: number;
  accountId: string;
  takenAt: number;
  followingCount: number;
  followersCount: number;
}

export interface StoredHistoryEntry {
  id: number;
  username: string;
  at: number;
  result: string;
}

export async function saveSnapshot(
  accountId: string,
  following: Map<string, IgUser>,
  followers: Map<string, IgUser>
): Promise<number> {
  const db = getDb();
  const now = Date.now();
  const result = await db.runAsync(
    'INSERT INTO snapshots (account_id, taken_at, following_count, followers_count) VALUES (?, ?, ?, ?)',
    [accountId, now, following.size, followers.size]
  );
  const snapshotId = result.lastInsertRowId as number;

  // Sentencia preparada una sola vez: con miles de usuarios es mucho más rápido
  // que compilar el SQL en cada inserción.
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(
      'INSERT OR REPLACE INTO snapshot_users (snapshot_id, pk, username, full_name, pic, verified, private, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    try {
      const writeUser = (u: IgUser, kind: 'following' | 'followers') =>
        stmt.executeAsync([
          snapshotId, u.pk, u.username, u.fullName, u.pic, u.verified ? 1 : 0, u.private ? 1 : 0, kind,
        ]);
      for (const u of following.values()) await writeUser(u, 'following');
      for (const u of followers.values()) await writeUser(u, 'followers');
    } finally {
      await stmt.finalizeAsync();
    }
  });
  return snapshotId;
}

export async function latestSnapshotBefore(
  accountId: string,
  before: number
): Promise<StoredSnapshot | null> {
  const db = getDb();
  const row = await db.getFirstAsync<any>(
    'SELECT id, account_id AS accountId, taken_at AS takenAt, following_count AS followingCount, followers_count AS followersCount FROM snapshots WHERE account_id = ? AND taken_at < ? ORDER BY taken_at DESC LIMIT 1',
    [accountId, before]
  );
  return row || null;
}

/**
 * Último snapshot anterior a `before` que sí leyó seguidores. Los escaneos
 * parciales (solo "seguidos") guardan 0 seguidores y no sirven para comparar.
 */
export async function latestSnapshotWithFollowersBefore(
  accountId: string,
  before: number
): Promise<StoredSnapshot | null> {
  const db = getDb();
  const row = await db.getFirstAsync<any>(
    'SELECT id, account_id AS accountId, taken_at AS takenAt, following_count AS followingCount, followers_count AS followersCount FROM snapshots WHERE account_id = ? AND taken_at < ? AND followers_count > 0 ORDER BY taken_at DESC LIMIT 1',
    [accountId, before]
  );
  return row || null;
}

export async function loadSnapshotUsers(
  snapshotId: number,
  kind: 'following' | 'followers'
): Promise<IgUser[]> {
  const db = getDb();
  const rows = await db.getAllAsync<any>(
    'SELECT pk, username, full_name AS fullName, pic, verified, private FROM snapshot_users WHERE snapshot_id = ? AND kind = ?',
    [snapshotId, kind]
  );
  return rows.map((r) => ({ ...r, verified: !!r.verified, private: !!r.private }));
}

export async function listSnapshots(accountId: string, limit = 20): Promise<StoredSnapshot[]> {
  const db = getDb();
  return db.getAllAsync<StoredSnapshot>(
    'SELECT id, account_id AS accountId, taken_at AS takenAt, following_count AS followingCount, followers_count AS followersCount FROM snapshots WHERE account_id = ? ORDER BY taken_at DESC LIMIT ?',
    [accountId, limit]
  );
}

export async function pruneSnapshots(accountId: string, keep = 10): Promise<void> {
  const db = getDb();
  await db.runAsync(
    `DELETE FROM snapshots
     WHERE account_id = ?
       AND id NOT IN (SELECT id FROM snapshots WHERE account_id = ? ORDER BY taken_at DESC LIMIT ?)`,
    [accountId, accountId, keep]
  );
}

export async function getWhitelist(accountId: string): Promise<Set<string>> {
  const db = getDb();
  const rows = await db.getAllAsync<{ username: string }>(
    'SELECT username FROM whitelist WHERE account_id = ?',
    [accountId]
  );
  return new Set(rows.map((r) => r.username));
}

export async function toggleWhitelist(accountId: string, username: string): Promise<boolean> {
  const db = getDb();
  const exists = await db.getFirstAsync<{ username: string }>(
    'SELECT username FROM whitelist WHERE account_id = ? AND username = ?',
    [accountId, username]
  );
  if (exists) {
    await db.runAsync('DELETE FROM whitelist WHERE account_id = ? AND username = ?', [
      accountId,
      username,
    ]);
    return false;
  }
  await db.runAsync(
    'INSERT INTO whitelist (account_id, username, added_at) VALUES (?, ?, ?)',
    [accountId, username, Date.now()]
  );
  return true;
}

export async function recordUnfollow(
  accountId: string,
  username: string,
  result: 'ok' | 'fail' | 'blocked'
): Promise<void> {
  const db = getDb();
  await db.runAsync(
    'INSERT INTO unfollow_history (account_id, username, at, result) VALUES (?, ?, ?, ?)',
    [accountId, username, Date.now(), result]
  );
}

export async function recentHistory(accountId: string, limit = 200): Promise<StoredHistoryEntry[]> {
  const db = getDb();
  return db.getAllAsync<StoredHistoryEntry>(
    'SELECT id, username, at, result FROM unfollow_history WHERE account_id = ? ORDER BY at DESC LIMIT ?',
    [accountId, limit]
  );
}

export async function countUnfollowsSince(accountId: string, sinceMs: number): Promise<number> {
  const db = getDb();
  const row = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM unfollow_history WHERE account_id = ? AND at >= ? AND result = 'ok'",
    [accountId, sinceMs]
  );
  return row?.n ?? 0;
}
