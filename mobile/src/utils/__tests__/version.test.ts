import { compareVersions, extractChangelog, isNewer, parseVersion } from '../version';

describe('parseVersion', () => {
  it('acepta con y sin «v»', () => {
    expect(parseVersion('1.2.3')).toEqual([1, 2, 3]);
    expect(parseVersion('v10.0.7')).toEqual([10, 0, 7]);
  });
  it('rechaza lo que no es versión', () => {
    expect(parseVersion('latest')).toBeNull();
    expect(parseVersion('1.2')).toBeNull();
    expect(parseVersion(undefined)).toBeNull();
  });
});

describe('compareVersions / isNewer', () => {
  it('compara numéricamente, no como texto', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareVersions('2.0.0', '10.0.0')).toBeLessThan(0);
    expect(compareVersions('v1.1.0', '1.1.0')).toBe(0);
  });
  it('solo avisa si la candidata es mayor', () => {
    expect(isNewer('1.2.0', '1.1.0')).toBe(true);
    expect(isNewer('1.1.0', '1.1.0')).toBe(false);
    expect(isNewer('1.0.9', '1.1.0')).toBe(false);
    expect(isNewer('nightly', '1.1.0')).toBe(false);
  });
});

describe('extractChangelog', () => {
  const body = [
    '## Descargar e instalar',
    '',
    '1. Descarga **Spygram-1.2.0.apk**.',
    '',
    '## Cambios',
    '',
    "## What's Changed",
    '* Aviso de actualizaciones dentro de la app by @Panditax727 in https://github.com/Panditax727/Spygram/pull/2',
    '* Corrige el **filtro** de [verificados](https://x.y) by @someone',
    '',
    '## New Contributors',
    '* @Panditax727 made their first contribution in https://github.com/Panditax727/Spygram/pull/1',
    '',
    '**Full Changelog**: https://github.com/Panditax727/Spygram/compare/v1.1.0...v1.2.0',
  ].join('\n');

  it('toma solo los puntos de «Cambios», sin autor ni enlaces', () => {
    expect(extractChangelog(body)).toEqual([
      'Aviso de actualizaciones dentro de la app',
      'Corrige el filtro de verificados',
    ]);
  });
  it('devuelve vacío sin notas', () => {
    expect(extractChangelog(null)).toEqual([]);
  });
});
