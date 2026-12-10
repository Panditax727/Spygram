import { computeDiff } from '../diff';
import { IgUser } from '@/api/instagram';

const u = (pk: string, username = 'u' + pk): IgUser => ({
  pk, username, fullName: '', pic: '', verified: false, private: false,
});

const toMap = (users: IgUser[]) => new Map(users.map((x) => [x.pk, x]));

describe('computeDiff', () => {
  it('detecta quién no te sigue de vuelta (nofollow)', () => {
    const following = toMap([u('1'), u('2'), u('3')]);
    const followers = toMap([u('2')]);
    const r = computeDiff(following, followers);
    expect(r.nofollow.map((x) => x.pk).sort()).toEqual(['1', '3']);
  });

  it('detecta fans (te siguen y no los sigues)', () => {
    const following = toMap([u('1')]);
    const followers = toMap([u('1'), u('9')]);
    const r = computeDiff(following, followers);
    expect(r.fans.map((x) => x.pk)).toEqual(['9']);
  });

  it('sin snapshot previo, lost y gained van vacíos', () => {
    const r = computeDiff(toMap([u('1')]), toMap([u('1')]));
    expect(r.lost).toEqual([]);
    expect(r.gained).toEqual([]);
  });

  it('detecta perdidos y ganados respecto al snapshot anterior', () => {
    const followers = toMap([u('1'), u('2')]); // ahora
    const prev = [u('1'), u('3')];             // antes
    const r = computeDiff(toMap([]), followers, prev);
    expect(r.lost.map((x) => x.pk)).toEqual(['3']);   // 3 se fue
    expect(r.gained.map((x) => x.pk)).toEqual(['2']); // 2 es nuevo
  });

  it('caso vacío total no rompe', () => {
    const r = computeDiff(new Map(), new Map());
    expect(r).toEqual({ nofollow: [], fans: [], lost: [], gained: [] });
  });

  it('escaneo solo de seguidos: no inventa nofollow, fans ni perdidos', () => {
    const following = toMap([u('1'), u('2')]);
    const prev = [u('1'), u('3')];
    const r = computeDiff(following, new Map(), prev, { hasFollowing: true, hasFollowers: false });
    expect(r).toEqual({ nofollow: [], fans: [], lost: [], gained: [] });
  });

  it('escaneo solo de seguidores: compara perdidos pero no nofollow/fans', () => {
    const followers = toMap([u('1'), u('2')]);
    const prev = [u('1'), u('3')];
    const r = computeDiff(new Map(), followers, prev, { hasFollowing: false, hasFollowers: true });
    expect(r.nofollow).toEqual([]);
    expect(r.fans).toEqual([]);
    expect(r.lost.map((x) => x.pk)).toEqual(['3']);
    expect(r.gained.map((x) => x.pk)).toEqual(['2']);
  });
});
