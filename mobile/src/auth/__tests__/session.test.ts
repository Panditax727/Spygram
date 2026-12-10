import { parseCookieString, serializeCookieHeader, IgSession } from '../session';

describe('parseCookieString', () => {
  it('extrae pares clave=valor', () => {
    const r = parseCookieString('sessionid=abc; csrftoken=xyz; ds_user_id=123');
    expect(r.sessionid).toBe('abc');
    expect(r.csrftoken).toBe('xyz');
    expect(r.ds_user_id).toBe('123');
  });

  it('tolera espacios y valores con signos =', () => {
    const r = parseCookieString('a=1;  b=va=lue');
    expect(r.a).toBe('1');
    expect(r.b).toBe('va=lue');
  });

  it('devuelve objeto vacío para cadena vacía', () => {
    expect(parseCookieString('')).toEqual({});
  });
});

describe('serializeCookieHeader', () => {
  const base: IgSession = {
    sessionid: 'S', csrftoken: 'C', ds_user_id: '1', savedAt: 0,
  };

  it('incluye siempre las tres cookies obligatorias', () => {
    const h = serializeCookieHeader(base);
    expect(h).toContain('sessionid=S');
    expect(h).toContain('csrftoken=C');
    expect(h).toContain('ds_user_id=1');
  });

  it('añade las opcionales solo si existen', () => {
    const h = serializeCookieHeader({ ...base, mid: 'M', ig_did: 'D' });
    expect(h).toContain('mid=M');
    expect(h).toContain('ig_did=D');
    expect(h).not.toContain('rur=');
  });
});
