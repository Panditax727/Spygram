export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export async function abortableSleep(ms: number, signal?: { aborted: boolean }): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (signal?.aborted) return;
    await sleep(Math.min(200, end - Date.now()));
  }
}
