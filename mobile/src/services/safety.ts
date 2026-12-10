import * as SecureStore from 'expo-secure-store';

/**
 * "Freno de seguridad": vigila cuánto usas Spygram y te detiene antes de que
 * Instagram te marque como bot. Guarda el historial de uso por cuenta y decide
 * si puedes escanear / dejar de seguir, o si debes esperar.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Umbrales conservadores para proteger la cuenta.
const SCAN_SOFT_GAP = 2 * HOUR;      // aviso (no bloqueo) si escaneas antes de esto
const SCAN_MAX_PER_DAY = 6;          // tope duro de escaneos en 24 h
const UNFOLLOW_COOLDOWN = 4 * HOUR;  // espera obligatoria entre tandas de unfollow
const BLOCK_COOLDOWN = 48 * HOUR;    // pausa larga si Instagram da señales de bloqueo
export const RATE_LIMIT_COOLDOWN = 6 * HOUR; // pausa si Instagram sigue respondiendo 429

export interface SafetyState {
  scans: number[];
  unfollowSessions: number[];
  cooldownUntil?: number;
  cooldownReason?: string;
}

export type SafetyStatus = 'ok' | 'warn' | 'blocked';
export interface SafetyDecision {
  status: SafetyStatus;
  title: string;
  message: string;
  until?: number;
}

const OK: SafetyDecision = { status: 'ok', title: '', message: '' };

const key = (accountId: string) => `spygram.safety.${accountId}`;

async function load(accountId: string): Promise<SafetyState> {
  try {
    const raw = await SecureStore.getItemAsync(key(accountId));
    if (raw) return JSON.parse(raw) as SafetyState;
  } catch {
    /* ignore */
  }
  return { scans: [], unfollowSessions: [] };
}

async function save(accountId: string, s: SafetyState): Promise<void> {
  try {
    await SecureStore.setItemAsync(key(accountId), JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

function prune(s: SafetyState): SafetyState {
  const cutoff = Date.now() - DAY;
  return {
    ...s,
    scans: (s.scans || []).filter((t) => t > cutoff),
    unfollowSessions: (s.unfollowSessions || []).filter((t) => t > cutoff),
  };
}

export function formatWhen(ts: number): string {
  return new Date(ts).toLocaleString('es-ES', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

export function humanWait(ms: number): string {
  if (ms <= 0) return 'un momento';
  const h = Math.ceil(ms / HOUR);
  if (h >= 24) { const d = Math.ceil(h / 24); return `${d} día${d > 1 ? 's' : ''}`; }
  if (h >= 1) return `${h} hora${h > 1 ? 's' : ''}`;
  const m = Math.max(1, Math.ceil(ms / 60000));
  return `${m} min`;
}

/** Pausa de seguridad activa (para mostrar un aviso persistente), o null. */
export async function getActiveCooldown(accountId: string): Promise<{ until: number; reason: string } | null> {
  const s = await load(accountId);
  if (s.cooldownUntil && s.cooldownUntil > Date.now()) {
    return { until: s.cooldownUntil, reason: s.cooldownReason || 'Pausa de seguridad activa.' };
  }
  return null;
}

export async function checkScanAllowed(accountId: string): Promise<SafetyDecision> {
  const s = prune(await load(accountId));
  const now = Date.now();

  if (s.cooldownUntil && s.cooldownUntil > now) {
    return {
      status: 'blocked', title: 'Pausa de seguridad', until: s.cooldownUntil,
      message: `${s.cooldownReason || 'Tu cuenta mostró señales de bloqueo.'}\n\nEspera ${humanWait(s.cooldownUntil - now)} (hasta ${formatWhen(s.cooldownUntil)}) antes de volver a usar Spygram, para no arriesgar tu cuenta.`,
    };
  }
  if (s.scans.length >= SCAN_MAX_PER_DAY) {
    const until = s.scans[0] + DAY;
    return {
      status: 'blocked', title: 'Demasiados escaneos hoy', until,
      message: `Has escaneado ${s.scans.length} veces en 24 h. Escanear tanto parece actividad automática.\n\nEspera ${humanWait(until - now)} antes del siguiente escaneo.`,
    };
  }
  const last = s.scans[s.scans.length - 1];
  if (last && now - last < SCAN_SOFT_GAP) {
    return {
      status: 'warn', title: 'Escaneaste hace poco',
      message: `Tu último escaneo fue hace ${humanWait(now - last)}. Escanear muy seguido aumenta el riesgo de que Instagram te marque como bot.\n\n¿Escanear de todas formas?`,
    };
  }
  return OK;
}

export async function recordScan(accountId: string): Promise<void> {
  const s = prune(await load(accountId));
  s.scans.push(Date.now());
  await save(accountId, s);
}

export async function checkUnfollowAllowed(accountId: string): Promise<SafetyDecision> {
  const s = prune(await load(accountId));
  const now = Date.now();

  if (s.cooldownUntil && s.cooldownUntil > now) {
    return {
      status: 'blocked', title: 'Pausa de seguridad', until: s.cooldownUntil,
      message: `${s.cooldownReason || 'Tu cuenta mostró señales de bloqueo.'}\n\nNo dejes de seguir a nadie hasta ${formatWhen(s.cooldownUntil)} (faltan ${humanWait(s.cooldownUntil - now)}).`,
    };
  }
  const last = s.unfollowSessions[s.unfollowSessions.length - 1];
  if (last && now - last < UNFOLLOW_COOLDOWN) {
    const until = last + UNFOLLOW_COOLDOWN;
    return {
      status: 'blocked', title: 'Ya hiciste una tanda', until,
      message: `Hace poco dejaste de seguir cuentas. Hacerlo en tandas separadas por horas es mucho más seguro.\n\nEspera ${humanWait(until - now)} (hasta ${formatWhen(until)}) antes de otra tanda.`,
    };
  }
  return OK;
}

export async function recordUnfollowSession(accountId: string): Promise<number> {
  const s = prune(await load(accountId));
  s.unfollowSessions.push(Date.now());
  await save(accountId, s);
  return Date.now() + UNFOLLOW_COOLDOWN;
}

/** Instagram dio señales de bloqueo (feedback_required): pausa larga obligatoria. */
export async function registerBlockSignal(
  accountId: string,
  reason: string,
  durationMs: number = BLOCK_COOLDOWN
): Promise<number> {
  const s = prune(await load(accountId));
  const until = Date.now() + durationMs;
  // Nunca acortar una pausa más larga que ya esté activa.
  if (s.cooldownUntil && s.cooldownUntil > until) return s.cooldownUntil;
  s.cooldownUntil = until;
  s.cooldownReason = reason;
  await save(accountId, s);
  return until;
}
