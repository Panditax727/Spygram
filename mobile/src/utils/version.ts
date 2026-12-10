/** Versión semántica sencilla: mayor.menor.parche (acepta prefijo «v»). */
export type Version = [number, number, number];

export function parseVersion(raw: string | null | undefined): Version | null {
  if (!raw) return null;
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(raw.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** >0 si a es mayor que b, <0 si es menor, 0 si son iguales. Las versiones ilegibles cuentan como 0.0.0. */
export function compareVersions(a: string, b: string): number {
  const va = parseVersion(a) ?? [0, 0, 0];
  const vb = parseVersion(b) ?? [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    if (va[i] !== vb[i]) return va[i] - vb[i];
  }
  return 0;
}

export function isNewer(candidate: string, current: string): boolean {
  return parseVersion(candidate) !== null && compareVersions(candidate, current) > 0;
}

/**
 * Saca la lista de cambios de las notas de una release de GitHub: lo que va tras «## Cambios»
 * (o todo el texto), sin enlaces, menciones, «New Contributors» ni la línea «Full Changelog».
 */
export function extractChangelog(body: string | null | undefined, maxItems = 8): string[] {
  if (!body) return [];
  const idx = body.search(/^##\s+Cambios\s*$/m);
  const section = idx >= 0 ? body.slice(idx).replace(/^##\s+Cambios\s*$/m, '') : body;
  const items: string[] = [];
  for (const rawLine of section.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!/^[-*]\s+/.test(line)) continue;
    const text = line
      .replace(/^[-*]\s+/, '')
      .replace(/\s+by\s+@[\w-]+(\s+in\s+\S+)?\s*$/i, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*|__|`/g, '')
      .trim();
    const noise = /^full changelog/i.test(text) || /made their first contribution/i.test(text) || /https?:\/\//.test(text);
    if (text && !noise) items.push(text);
    if (items.length >= maxItems) break;
  }
  return items;
}
