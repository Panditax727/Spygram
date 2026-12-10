import * as SecureStore from 'expo-secure-store';

export interface IgSession {
  sessionid: string;
  csrftoken: string;
  ds_user_id: string;
  mid?: string;
  ig_did?: string;
  rur?: string;
  wwwClaim?: string;
  savedAt: number;
}

const KEY = 'spygram.session.v1';

export async function saveSession(s: IgSession): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(s), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
}

export async function loadSession(): Promise<IgSession | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as IgSession;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
  await SecureStore.deleteItemAsync(PROFILE_KEY);
}

const PROFILE_KEY = 'spygram.profile.v1';

export interface CachedProfile {
  pk: string;
  username: string;
  fullName: string;
  pic: string;
  followers: number;
  following: number;
  posts: number;
  verified: boolean;
}

export async function saveProfile(p: CachedProfile): Promise<void> {
  await SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(p));
}

export async function loadProfile(): Promise<CachedProfile | null> {
  const raw = await SecureStore.getItemAsync(PROFILE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CachedProfile;
  } catch {
    return null;
  }
}

export function serializeCookieHeader(s: IgSession): string {
  const parts: string[] = [
    `sessionid=${s.sessionid}`,
    `csrftoken=${s.csrftoken}`,
    `ds_user_id=${s.ds_user_id}`,
  ];
  if (s.mid) parts.push(`mid=${s.mid}`);
  if (s.ig_did) parts.push(`ig_did=${s.ig_did}`);
  if (s.rur) parts.push(`rur=${s.rur}`);
  return parts.join('; ');
}

export function parseCookieString(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  raw.split(/;\s*/).forEach((p) => {
    const idx = p.indexOf('=');
    if (idx > 0) out[p.slice(0, idx).trim()] = p.slice(idx + 1).trim();
  });
  return out;
}
