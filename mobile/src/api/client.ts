import { IgSession, serializeCookieHeader } from '@/auth/session';
import { RateLimiter, backoff } from './rateLimit';

export const IG_APP_ID = '936619743392459';
export const IG_ORIGIN = 'https://www.instagram.com';

// User-Agent FIJO: debe ser el mismo con el que se capturó la sesión en el WebView
// de login. Instagram detecta como sospechoso que una sesión cambie de dispositivo
// entre peticiones, así que NO se rota. Es el mismo enfoque coherente que un navegador.
export const IG_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

export interface ApiError extends Error {
  status?: number;
  block?: boolean;
  fatal?: boolean;
}

export interface ClientOptions {
  session: IgSession;
  onLog?: (msg: string) => void;
  signal?: { aborted: boolean };
  /** true para búsquedas interactivas: falla rápido en vez de esperar minutos. */
  interactive?: boolean;
}

/** Cliente HTTP contra Instagram Web API con cookies del usuario. */
export class InstagramClient {
  readonly session: IgSession;
  private readonly log: (m: string) => void;
  private readonly signal?: { aborted: boolean };
  private readonly interactive: boolean;
  private readonly limiter = new RateLimiter(900, 2200);

  constructor(opts: ClientOptions) {
    this.session = opts.session;
    this.log = opts.onLog ?? (() => {});
    this.signal = opts.signal;
    this.interactive = opts.interactive ?? false;
  }

  private buildHeaders(extra?: Record<string, string>): Record<string, string> {
    return {
      Accept: '*/*',
      'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      'User-Agent': IG_USER_AGENT,
      'X-IG-App-ID': IG_APP_ID,
      // Cabeceras que el Instagram web real envía siempre. Sin ellas, IG marca la
      // petición como sospechosa y responde 429 de inmediato.
      'X-ASBD-ID': '129477',
      'X-Requested-With': 'XMLHttpRequest',
      'X-CSRFToken': this.session.csrftoken,
      'X-IG-WWW-Claim': this.session.wwwClaim || '0',
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      Referer: IG_ORIGIN + '/',
      Origin: IG_ORIGIN,
      Cookie: serializeCookieHeader(this.session),
      ...(extra || {}),
    };
  }

  async request<T = unknown>(
    path: string,
    opts: { method?: string; body?: string; headers?: Record<string, string> } = {}
  ): Promise<T> {
    const url = path.startsWith('http') ? path : IG_ORIGIN + path;
    return this.limiter.schedule(() =>
      backoff(
        async (attempt) => {
          if (this.signal?.aborted) {
            const err: ApiError = Object.assign(new Error('cancelado'), { fatal: true });
            throw err;
          }
          const res = await fetch(url, {
            method: opts.method || 'GET',
            headers: this.buildHeaders(opts.headers),
            body: opts.body,
          });
          // Instagram devuelve el claim actualizado; reusarlo en las siguientes
          // peticiones hace que la sesión parezca legítima y evita bloqueos.
          const newClaim = res.headers.get('x-ig-set-www-claim');
          if (newClaim) this.session.wwwClaim = newClaim;
          if (res.status === 429) {
            this.log(`Instagram pide ir más despacio (429, intento ${attempt}/${this.interactive ? 2 : 3}).`);
            const err: ApiError = new Error('rate_limited');
            err.status = 429;
            throw err;
          }
          if (res.status === 401 || res.status === 403) {
            const err: ApiError = Object.assign(new Error('Sesión expirada o bloqueada'), {
              status: res.status,
              fatal: true,
            });
            throw err;
          }
          const text = await res.text();
          let json: any = null;
          try { json = text ? JSON.parse(text) : null; } catch { json = null; }
          if (json && (json.message === 'feedback_required' || json.spam)) {
            const err: ApiError = Object.assign(new Error('feedback_required'), {
              block: true, fatal: true,
            });
            throw err;
          }
          if (json && json.message === 'login_required') {
            const err: ApiError = Object.assign(new Error('login_required'), {
              status: 401, fatal: true,
            });
            throw err;
          }
          if (!res.ok) {
            const err: ApiError = new Error(`HTTP ${res.status}`);
            err.status = res.status;
            throw err;
          }
          return (json ?? { __raw: text.slice(0, 200) }) as T;
        },
        this.interactive
          ? {
              attempts: 2,
              baseMs: 2_000,
              jitterMs: 1_000,
              signal: this.signal,
              onRetry: (n, waitMs) => this.log(`Reintento ${n} en ${Math.round(waitMs / 1000)} s…`),
            }
          : {
              // 3 intentos (esperas ~90 s y ~180 s). Si Instagram sigue con 429,
              // insistir más solo alarga el límite: mejor parar y pausar.
              attempts: 3,
              baseMs: 90_000,
              signal: this.signal,
              onRetry: (n, waitMs) => this.log(`Reintento ${n} en ${Math.round(waitMs / 1000)} s…`),
            }
      )
    );
  }
}
