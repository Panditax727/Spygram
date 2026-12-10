import { InstagramClient } from './client';

export interface StoryItem {
  id: string;
  takenAt: number;
  isVideo: boolean;
  imageUrl: string;
  videoUrl?: string;
  expiresAt: number;
}

/**
 * Obtiene las historias de un usuario SIN marcarlas como vistas.
 *
 * Clave del "modo incógnito": Instagram solo registra que viste una historia
 * cuando se llama explícitamente a /api/v1/media/seen/. Aquí solo LEEMOS el
 * contenido (reel) y nunca enviamos ese evento, así que el otro usuario no
 * verá tu nombre en la lista de vistas. Solo funciona con contenido que tu
 * cuenta ya puede ver (cuentas públicas o privadas que te aceptan).
 */
export async function fetchUserStories(
  client: InstagramClient,
  userId: string
): Promise<StoryItem[]> {
  const j = await client.request<{
    reel?: { items?: any[] };
    items?: any[];
  }>(`/api/v1/feed/user/${userId}/story/`);

  const items = j.reel?.items || j.items || [];
  return items.map((it) => {
    const img = it.image_versions2?.candidates?.[0]?.url || '';
    const vid = it.video_versions?.[0]?.url;
    return {
      id: String(it.pk || it.id),
      takenAt: (it.taken_at || 0) * 1000,
      isVideo: !!vid,
      imageUrl: img,
      videoUrl: vid,
      expiresAt: (it.expiring_at || 0) * 1000,
    };
  });
}

export interface PostItem {
  id: string;
  takenAt: number;
  isVideo: boolean;
  thumbnailUrl: string;
  videoUrl?: string;
  caption: string;
  likes: number;
  comments: number;
}

/** Publicaciones recientes de un usuario (solo lectura, no deja rastro). */
export async function fetchUserPosts(
  client: InstagramClient,
  userId: string,
  count = 12
): Promise<PostItem[]> {
  const j = await client.request<{ items?: any[] }>(
    `/api/v1/feed/user/${userId}/?count=${count}`
  );
  const items = j.items || [];
  return items.map((it) => {
    const vid = it.video_versions?.[0]?.url;
    return {
      id: String(it.pk || it.id),
      takenAt: (it.taken_at || 0) * 1000,
      isVideo: !!vid,
      thumbnailUrl: it.image_versions2?.candidates?.[0]?.url || '',
      videoUrl: vid,
      caption: it.caption?.text || '',
      likes: it.like_count ?? 0,
      comments: it.comment_count ?? 0,
    };
  });
}
