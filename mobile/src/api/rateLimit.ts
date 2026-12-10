import { sleep, rnd, abortableSleep } from '@/utils/sleep';

/**
 * Cola serial con throttling: cada tarea espera un jitter mínimo respecto a la anterior.
 * Evita ráfagas incluso si el llamador invoca en paralelo.
 */
export class RateLimiter {
  private last = 0;
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private minMs: number, private maxMs: number) {}

  schedule<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.tail.then(async () => {
      const wait = rnd(this.minMs, this.maxMs);
      const since = Date.now() - this.last;
      if (since < wait) await sleep(wait - since);
      this.last = Date.now();
      return fn();
    });
    this.tail = p.catch(() => undefined);
    return p as Promise<T>;
  }
}

export async function backoff<T>(
  fn: (attempt: number) => Promise<T>,
  opts: {
    attempts?: number;
    baseMs?: number;
    jitterMs?: number;
    signal?: { aborted: boolean };
    onRetry?: (n: number, waitMs: number, e: unknown) => void;
  } = {}
): Promise<T> {
  const attempts = opts.attempts ?? 4;
  const base = opts.baseMs ?? 120_000;
  const jitter = opts.jitterMs ?? 5_000;
  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    if (opts.signal?.aborted) throw Object.assign(new Error('cancelado'), { fatal: true });
    try {
      return await fn(i);
    } catch (e) {
      lastErr = e;
      if ((e as { fatal?: boolean }).fatal) throw e;
      if (i === attempts) break;
      const wait = base * i + Math.floor(Math.random() * jitter);
      opts.onRetry?.(i, wait, e);
      // Espera abortable: si el usuario pulsa Detener, corta al instante.
      await abortableSleep(wait, opts.signal);
      if (opts.signal?.aborted) throw Object.assign(new Error('cancelado'), { fatal: true });
    }
  }
  throw lastErr;
}
