import { toFriendlyError } from '../errors';

describe('toFriendlyError', () => {
  it('clasifica feedback_required como bloqueo', () => {
    const r = toFriendlyError(Object.assign(new Error('feedback_required'), { block: true }));
    expect(r.kind).toBe('blocked');
    expect(r.requiresReauth).toBe(false);
  });

  it('clasifica 429 como rate_limit', () => {
    const r = toFriendlyError(Object.assign(new Error('rate_limited'), { status: 429 }));
    expect(r.kind).toBe('rate_limit');
  });

  it('clasifica 401 como sesión y pide reautenticar', () => {
    const r = toFriendlyError(Object.assign(new Error('login_required'), { status: 401 }));
    expect(r.kind).toBe('session');
    expect(r.requiresReauth).toBe(true);
  });

  it('clasifica errores de red', () => {
    const r = toFriendlyError(new Error('Network request failed'));
    expect(r.kind).toBe('network');
  });

  it('cae en unknown para errores no reconocidos', () => {
    const r = toFriendlyError(new Error('algo raro'));
    expect(r.kind).toBe('unknown');
    expect(r.message).toContain('algo raro');
  });

  it('404 de Instagram se explica en vez de mostrar "HTTP 404"', () => {
    const r = toFriendlyError(Object.assign(new Error('HTTP 404'), { status: 404 }));
    expect(r.kind).toBe('not_found');
    expect(r.message).not.toContain('HTTP 404');
  });
});
