import { ApiError } from '@/api/client';

export type ErrorKind = 'rate_limit' | 'blocked' | 'session' | 'not_found' | 'network' | 'unknown';

export interface FriendlyError {
  kind: ErrorKind;
  message: string;
  /** true si conviene forzar re-login */
  requiresReauth: boolean;
}

/** Convierte cualquier error en un mensaje claro en español y lo clasifica. */
export function toFriendlyError(e: unknown): FriendlyError {
  const err = e as ApiError & { message?: string };
  const msg = err?.message || '';

  if (err?.block || msg === 'feedback_required') {
    return {
      kind: 'blocked',
      message: 'Instagram ha limitado temporalmente esta acción. Espera 24–48 h antes de volver a intentarlo.',
      requiresReauth: false,
    };
  }
  if (err?.status === 429 || msg === 'rate_limited') {
    return {
      kind: 'rate_limit',
      message: 'Instagram pide ir más despacio. Prueba de nuevo en unos minutos.',
      requiresReauth: false,
    };
  }
  if (err?.status === 401 || err?.status === 403 || msg === 'login_required' || /sesi[oó]n/i.test(msg)) {
    return {
      kind: 'session',
      message: 'Tu sesión de Instagram caducó. Vuelve a conectar tu cuenta.',
      requiresReauth: true,
    };
  }
  if (err?.status === 404 || msg === 'HTTP 404') {
    // Instagram responde 404 tanto si el usuario no existe como cuando limita
    // temporalmente las consultas de una sesión.
    return {
      kind: 'not_found',
      message: 'No se encontró ese usuario, o Instagram está limitando las consultas ahora mismo. Revisa el nombre y prueba más tarde.',
      requiresReauth: false,
    };
  }
  if (/network|fetch|timeout|internet|ECONN/i.test(msg)) {
    return {
      kind: 'network',
      message: 'Sin conexión con Instagram. Revisa tu internet e inténtalo de nuevo.',
      requiresReauth: false,
    };
  }
  return {
    kind: 'unknown',
    message: msg ? `Ocurrió un error: ${msg}` : 'Ocurrió un error inesperado.',
    requiresReauth: false,
  };
}
