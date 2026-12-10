import { Image } from 'expo-image';
import type { IgUser } from '@/api/instagram';

const CHUNK = 40;

/** Direcciones de foto únicas y no vacías, en el orden en que aparecen. */
export function uniquePicUrls(groups: IgUser[][]): string[] {
  const seen = new Set<string>();
  for (const list of groups) {
    for (const u of list) {
      if (u.pic && !seen.has(u.pic)) seen.add(u.pic);
    }
  }
  return [...seen];
}

/**
 * Guarda en el disco las fotos de perfil recién obtenidas. Instagram firma sus enlaces con una
 * caducidad de pocos días; si la foto ya está en el disco, la app la sigue mostrando después.
 * Va por tandas pequeñas y en segundo plano para no competir con la interfaz.
 */
export async function prefetchAvatars(groups: IgUser[][]): Promise<void> {
  const urls = uniquePicUrls(groups);
  for (let i = 0; i < urls.length; i += CHUNK) {
    try {
      await Image.prefetch(urls.slice(i, i + CHUNK), 'disk');
    } catch {
      // Una foto que no baja no impide guardar las demás.
    }
  }
}
