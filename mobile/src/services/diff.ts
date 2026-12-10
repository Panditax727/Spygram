import { IgUser } from '@/api/instagram';

export interface DiffResult {
  /** Sigo pero no me siguen de vuelta */
  nofollow: IgUser[];
  /** Me siguen pero yo no los sigo */
  fans: IgUser[];
  /** Estaban antes y ya no me siguen */
  lost: IgUser[];
  /** Followers nuevos desde el escaneo anterior */
  gained: IgUser[];
}

export interface DiffScope {
  /** Este escaneo leyó la lista de seguidos. */
  hasFollowing: boolean;
  /** Este escaneo leyó la lista de seguidores. */
  hasFollowers: boolean;
}

const FULL_SCOPE: DiffScope = { hasFollowing: true, hasFollowers: true };

/**
 * Lógica pura de comparación de seguidores. Sin efectos secundarios: fácil de testear.
 *
 * Con un escaneo parcial (solo una de las dos listas) no se pueden calcular
 * nofollow/fans: la lista que falta estaría vacía y marcaría a todos por error.
 * Igual con lost/gained si no se leyeron seguidores.
 */
export function computeDiff(
  following: Map<string, IgUser>,
  followers: Map<string, IgUser>,
  prevFollowers?: IgUser[],
  scope: DiffScope = FULL_SCOPE
): DiffResult {
  const nofollow: IgUser[] = [];
  const fans: IgUser[] = [];

  if (scope.hasFollowing && scope.hasFollowers) {
    following.forEach((u, pk) => {
      if (!followers.has(pk)) nofollow.push(u);
    });
    followers.forEach((u, pk) => {
      if (!following.has(pk)) fans.push(u);
    });
  }

  let lost: IgUser[] = [];
  let gained: IgUser[] = [];
  if (scope.hasFollowers && prevFollowers && prevFollowers.length) {
    const prevSet = new Set(prevFollowers.map((u) => u.pk));
    lost = prevFollowers.filter((u) => !followers.has(u.pk));
    gained = [...followers.values()].filter((u) => !prevSet.has(u.pk));
  }

  return { nofollow, fans, lost, gained };
}
