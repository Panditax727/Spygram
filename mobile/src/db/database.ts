import * as SQLite from 'expo-sqlite';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  const db = await SQLite.openDatabaseAsync('spygram.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id TEXT NOT NULL,
      taken_at INTEGER NOT NULL,
      following_count INTEGER NOT NULL,
      followers_count INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_snapshots_account ON snapshots(account_id, taken_at DESC);

    CREATE TABLE IF NOT EXISTS snapshot_users (
      snapshot_id INTEGER NOT NULL,
      pk TEXT NOT NULL,
      username TEXT NOT NULL,
      full_name TEXT,
      pic TEXT,
      verified INTEGER DEFAULT 0,
      private INTEGER DEFAULT 0,
      kind TEXT NOT NULL,
      PRIMARY KEY (snapshot_id, pk, kind),
      FOREIGN KEY (snapshot_id) REFERENCES snapshots(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_snapshot_users_lookup ON snapshot_users(snapshot_id, kind);

    CREATE TABLE IF NOT EXISTS whitelist (
      account_id TEXT NOT NULL,
      username TEXT NOT NULL,
      added_at INTEGER NOT NULL,
      PRIMARY KEY (account_id, username)
    );

    CREATE TABLE IF NOT EXISTS unfollow_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id TEXT NOT NULL,
      username TEXT NOT NULL,
      at INTEGER NOT NULL,
      result TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_history_account_at ON unfollow_history(account_id, at DESC);

    CREATE TABLE IF NOT EXISTS profile_cache (
      username TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      cached_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);
  dbInstance = db;
  return db;
}

export function getDb(): SQLite.SQLiteDatabase {
  if (!dbInstance) throw new Error('DB no inicializada. Llama initDatabase() primero.');
  return dbInstance;
}
