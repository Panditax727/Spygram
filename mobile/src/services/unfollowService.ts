import { InstagramClient } from '@/api/client';
import { IgUser, unfollow } from '@/api/instagram';
import { abortableSleep, rnd } from '@/utils/sleep';
import { countUnfollowsSince, recordUnfollow } from '@/db/repositories';

export type SpeedMode = 'safe' | 'normal';

export interface UnfollowJob {
  users: IgUser[];
  speed: SpeedMode;
  maxPerSession: number;
  dailyLimit?: number;
}

export interface UnfollowProgress {
  index: number;
  total: number;
  username: string;
  result: 'ok' | 'fail' | 'blocked' | 'skipped';
  message?: string;
}

const SPEED: Record<SpeedMode, [number, number]> = {
  safe: [45_000, 90_000],
  normal: [25_000, 50_000],
};

export async function runUnfollowBatch(
  client: InstagramClient,
  job: UnfollowJob,
  onProgress: (p: UnfollowProgress) => void,
  signal: { aborted: boolean }
): Promise<{ ok: number; failed: number; stopped: boolean; reason?: string }> {
  const accountId = client.session.ds_user_id;
  const [minPause, maxPause] = SPEED[job.speed];
  const queue = job.users.slice(0, job.maxPerSession);

  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const doneToday = await countUnfollowsSince(accountId, dayAgo);
  const dailyLimit = job.dailyLimit ?? 150;
  const remainingDaily = Math.max(0, dailyLimit - doneToday);
  if (remainingDaily === 0) {
    return { ok: 0, failed: 0, stopped: true, reason: `Límite diario alcanzado (${dailyLimit}/día).` };
  }
  const trimmed = queue.slice(0, remainingDaily);

  let ok = 0, failed = 0, consecutiveFailures = 0;

  for (let i = 0; i < trimmed.length; i++) {
    if (signal.aborted) {
      return { ok, failed, stopped: true, reason: 'Detenido por el usuario.' };
    }
    const u = trimmed[i];
    try {
      const res = await unfollow(client, u.pk);
      if (res.ok) {
        ok++; consecutiveFailures = 0;
        await recordUnfollow(accountId, u.username, 'ok');
        onProgress({ index: i + 1, total: trimmed.length, username: u.username, result: 'ok' });
      } else {
        failed++; consecutiveFailures++;
        await recordUnfollow(accountId, u.username, 'fail');
        onProgress({
          index: i + 1, total: trimmed.length, username: u.username,
          result: 'fail', message: res.info,
        });
      }
    } catch (e) {
      const err = e as { block?: boolean; fatal?: boolean; message?: string };
      if (err.block) {
        await recordUnfollow(accountId, u.username, 'blocked');
        onProgress({
          index: i + 1, total: trimmed.length, username: u.username,
          result: 'blocked', message: 'feedback_required',
        });
        return { ok, failed, stopped: true, reason: 'Instagram bloqueó la acción. Espera 24-48h.' };
      }
      failed++; consecutiveFailures++;
      await recordUnfollow(accountId, u.username, 'fail');
      onProgress({
        index: i + 1, total: trimmed.length, username: u.username,
        result: 'fail', message: err.message,
      });
      // Sesión caducada o cancelación: seguir intentando no sirve de nada.
      if (err.fatal) {
        const reason = signal.aborted
          ? 'Detenido por el usuario.'
          : 'La sesión caducó o fue rechazada. Vuelve a iniciar sesión.';
        return { ok, failed, stopped: true, reason };
      }
    }

    if (consecutiveFailures >= 3) {
      return { ok, failed, stopped: true, reason: '3 fallos seguidos. Revisa la sesión.' };
    }

    if (i < trimmed.length - 1) {
      const isBreak = (i + 1) % 10 === 0;
      const wait = isBreak ? rnd(240_000, 360_000) : rnd(minPause, maxPause);
      await abortableSleep(wait, signal);
    }
  }

  return { ok, failed, stopped: false };
}
