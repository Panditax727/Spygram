import { RateLimiter, backoff } from '../rateLimit';

describe('backoff', () => {
  it('devuelve el resultado al primer intento exitoso', async () => {
    const fn = jest.fn().mockResolvedValue('ok');
    const r = await backoff(fn);
    expect(r).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('reintenta y acaba devolviendo el valor', async () => {
    let calls = 0;
    const r = await backoff(
      async () => {
        calls++;
        if (calls < 3) throw new Error('temporal');
        return 'listo';
      },
      { attempts: 5, baseMs: 1, jitterMs: 0 }
    );
    expect(r).toBe('listo');
    expect(calls).toBe(3);
  });

  it('no reintenta si el error es fatal', async () => {
    const fatal = Object.assign(new Error('stop'), { fatal: true });
    const fn = jest.fn().mockRejectedValue(fatal);
    await expect(backoff(fn, { attempts: 4, baseMs: 1, jitterMs: 0 })).rejects.toThrow('stop');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('agota los intentos y lanza el último error', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('siempre falla'));
    await expect(backoff(fn, { attempts: 3, baseMs: 1, jitterMs: 0 })).rejects.toThrow('siempre falla');
    expect(fn).toHaveBeenCalledTimes(3);
  });
});

describe('RateLimiter', () => {
  it('ejecuta las tareas en orden serial', async () => {
    const limiter = new RateLimiter(0, 0);
    const order: number[] = [];
    await Promise.all([
      limiter.schedule(async () => { order.push(1); }),
      limiter.schedule(async () => { order.push(2); }),
      limiter.schedule(async () => { order.push(3); }),
    ]);
    expect(order).toEqual([1, 2, 3]);
  });

  it('propaga el valor devuelto', async () => {
    const limiter = new RateLimiter(0, 0);
    await expect(limiter.schedule(async () => 42)).resolves.toBe(42);
  });
});
