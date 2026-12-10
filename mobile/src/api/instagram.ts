import { InstagramClient } from './client';
import { sleep, rnd } from '@/utils/sleep';

export interface IgUser {
  pk: string;
  username: string;
  fullName: string;
  pic: string;
  verified: boolean;
  private: boolean;
}

interface FriendshipListResponse {
  users?: {
    pk?: string | number;
    pk_id?: string | number;
    id?: string | number;
    username: string;
    full_name?: string;
    profile_pic_url?: string;
    is_verified?: boolean;
    is_private?: boolean;
  }[];
  next_max_id?: string;
}

const pickPk = (u: FriendshipListResponse['users'] extends (infer T)[] | undefined ? T : never): string =>
  String((u as any).pk ?? (u as any).pk_id ?? (u as any).id ?? '');

export type ListKind = 'following' | 'followers';

/** Descarga completa de following/followers paginando por next_max_id. */
export async function fetchFriendshipList(
  client: InstagramClient,
  kind: ListKind,
  onProgress?: (count: number) => void
): Promise<Map<string, IgUser>> {
  const out = new Map<string, IgUser>();
  const uid = client.session.ds_user_id;
  let maxId = '';
  let page = 0;
  do {
    const url =
      `/api/v1/friendships/${uid}/${kind}/?count=100` +
      (maxId ? `&max_id=${encodeURIComponent(maxId)}` : '');
    const j = await client.request<FriendshipListResponse>(url);
    (j.users || []).forEach((u) => {
      const pk = pickPk(u);
      if (!pk) return;
      out.set(pk, {
        pk,
        username: u.username,
        fullName: u.full_name || '',
        pic: u.profile_pic_url || '',
        verified: !!u.is_verified,
        private: !!u.is_private,
      });
    });
    maxId = j.next_max_id || '';
    page += 1;
    onProgress?.(out.size);
    if (page % 12 === 0) await sleep(rnd(8000, 15000));
  } while (maxId);
  return out;
}

export interface FriendshipStatus {
  following?: boolean;
  followed_by?: boolean;
  outgoing_request?: boolean;
}

export async function getFriendship(
  client: InstagramClient,
  pk: string
): Promise<FriendshipStatus> {
  const j = await client.request<{ friendship_statuses?: Record<string, FriendshipStatus> } & FriendshipStatus>(
    `/api/v1/friendships/show/${pk}/`
  );
  if (j.friendship_statuses && j.friendship_statuses[pk]) return j.friendship_statuses[pk];
  return j;
}

export async function unfollow(
  client: InstagramClient,
  pk: string
): Promise<{ ok: boolean; info?: string }> {
  const errors: string[] = [];
  const attempts: { url: string; body: string }[] = [
    { url: `/web/friendships/${pk}/unfollow/`, body: '' },
    { url: `/api/v1/friendships/destroy/${pk}/`, body: `container_module=profile&user_id=${pk}` },
  ];

  for (const attempt of attempts) {
    try {
      const j = await client.request<{ status?: string; friendship_status?: FriendshipStatus }>(
        attempt.url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: attempt.body,
        }
      );
      if (j && j.status === 'ok') {
        const still = j.friendship_status?.following;
        if (still !== true) return { ok: true };
      }
      errors.push(`${attempt.url}: ${JSON.stringify(j).slice(0, 90)}`);
    } catch (e) {
      if ((e as { block?: boolean; fatal?: boolean }).block) throw e;
      errors.push(`${attempt.url}: ${(e as Error).message}`);
    }
    await sleep(rnd(1200, 2500));
  }

  try {
    const chk = await getFriendship(client, pk);
    if (chk.following === false) return { ok: true };
  } catch (e) {
    if ((e as { block?: boolean }).block) throw e;
  }

  return { ok: false, info: errors.join(' | ') };
}

export interface FullProfile {
  pk: string;
  username: string;
  fullName: string;
  biography: string;
  followers: number;
  following: number;
  posts: number;
  private: boolean;
  verified: boolean;
  pic: string;
}

export interface SearchUser {
  pk: string;
  username: string;
  fullName: string;
  pic: string;
  verified: boolean;
  private: boolean;
}

/**
 * Sugerencias de perfiles mientras escribes (autocompletar). Usa el mismo endpoint
 * de búsqueda que el Instagram web (topsearch). Pensado para llamadas interactivas.
 */
export async function searchUsers(
  client: InstagramClient,
  query: string,
  limit = 8
): Promise<SearchUser[]> {
  const q = query.trim().replace(/^@/, '');
  if (!q) return [];
  type TopSearch = { users?: { user: any }[] };
  const qs = `?context=blended&query=${encodeURIComponent(q)}`;
  let j: TopSearch;
  try {
    // Ruta actual del Instagram web; la antigua (/web/search/topsearch/) da 404.
    j = await client.request<TopSearch>(`/api/v1/web/search/topsearch/${qs}`);
  } catch (e) {
    if ((e as { status?: number }).status !== 404) throw e;
    j = await client.request<TopSearch>(`/web/search/topsearch/${qs}`);
  }
  return (j.users || [])
    .map((entry) => entry.user)
    .filter((u) => u && u.username)
    .slice(0, limit)
    .map((u) => ({
      pk: String(u.pk ?? u.pk_id ?? u.id ?? ''),
      username: u.username,
      fullName: u.full_name || '',
      pic: u.profile_pic_url || '',
      verified: !!u.is_verified,
      private: !!u.is_private,
    }));
}

export async function fetchProfile(
  client: InstagramClient,
  username: string
): Promise<FullProfile | null> {
  const j = await client.request<{
    data?: { user?: any };
  }>(`/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`);
  const u = j.data?.user;
  if (!u) return null;
  return {
    pk: String(u.id),
    username: u.username,
    fullName: u.full_name || '',
    biography: u.biography || '',
    followers: u.edge_followed_by?.count ?? 0,
    following: u.edge_follow?.count ?? 0,
    posts: u.edge_owner_to_timeline_media?.count ?? 0,
    private: !!u.is_private,
    verified: !!u.is_verified,
    pic: u.profile_pic_url_hd || u.profile_pic_url || '',
  };
}

function mapUserToProfile(u: any, uid: string): FullProfile {
  return {
    pk: String(u.pk || u.id || uid),
    username: u.username,
    fullName: u.full_name || '',
    biography: u.biography || '',
    followers: u.follower_count ?? u.edge_followed_by?.count ?? 0,
    following: u.following_count ?? u.edge_follow?.count ?? 0,
    posts: u.media_count ?? u.edge_owner_to_timeline_media?.count ?? 0,
    private: !!u.is_private,
    verified: !!u.is_verified,
    pic: u.hd_profile_pic_url_info?.url || u.profile_pic_url_hd || u.profile_pic_url || '',
  };
}

/**
 * Perfil de la cuenta con la que iniciaste sesión (para personalizar la app).
 * Prueba primero /accounts/current_user/ (lo que usa el Instagram web para el
 * usuario logueado y que casi nunca está limitado) y, si falla, cae a /users/{id}/info/.
 */
export async function fetchCurrentUser(client: InstagramClient): Promise<FullProfile | null> {
  const uid = client.session.ds_user_id;
  try {
    const j = await client.request<{ user?: any }>(`/api/v1/accounts/current_user/?edit=true`);
    if (j.user && j.user.username) return mapUserToProfile(j.user, uid);
  } catch {
    /* probamos el siguiente endpoint */
  }
  const j = await client.request<{ user?: any }>(`/api/v1/users/${uid}/info/`);
  if (!j.user) return null;
  return mapUserToProfile(j.user, uid);
}
