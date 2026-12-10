import { parseBackup, backupFileName, BACKUP_FORMAT } from '../backup';

// expo-sqlite y los módulos nativos no hacen falta para validar el archivo.
jest.mock('@/db/database', () => ({ getDb: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({}));
jest.mock('expo-document-picker', () => ({}));

const valid = {
  app: 'spygram',
  format: BACKUP_FORMAT,
  exportedAt: 1,
  whitelist: [{ account_id: '1', username: 'ana', added_at: 5 }, { username: 'sin-cuenta' }],
  snapshots: [
    {
      account_id: '1', taken_at: 10, following_count: 2, followers_count: 1,
      users: [['9', 'bob', 'Bob', '', 0, 0, 'following'], ['malo']],
    },
  ],
  unfollowHistory: [{ account_id: '1', username: 'eva', at: 7, result: 'ok' }],
};

describe('parseBackup', () => {
  it('acepta una copia válida y descarta las filas incompletas', () => {
    const b = parseBackup(JSON.stringify(valid));
    expect(b.whitelist).toEqual([{ account_id: '1', username: 'ana', added_at: 5 }]);
    expect(b.snapshots[0].users).toEqual([['9', 'bob', 'Bob', '', 0, 0, 'following']]);
    expect(b.unfollowHistory).toHaveLength(1);
  });

  it('rechaza archivos que no son de Spygram', () => {
    expect(() => parseBackup('no es json')).toThrow('no es una copia de Spygram');
    expect(() => parseBackup(JSON.stringify({ app: 'otra', format: 1 }))).toThrow('no es una copia de Spygram');
  });

  it('rechaza copias de un formato más nuevo', () => {
    expect(() => parseBackup(JSON.stringify({ ...valid, format: BACKUP_FORMAT + 1 }))).toThrow('más nueva');
  });
});

describe('backupFileName', () => {
  it('lleva la fecha del día', () => {
    expect(backupFileName(new Date(2026, 11, 3))).toBe('spygram-copia-2026-12-03.json');
  });
});
