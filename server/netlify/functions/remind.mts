import type { Config } from '@netlify/functions';
import { dueDay, type Saved } from '../../lib/due';
import { devices, push, sent, vapid } from '../../lib/push';

/** Every quarter hour: remind each device whose time has come and whose day is not complete. */
export default async () => {
  const now = new Date();
  const store = devices();
  const { blobs } = await store.list();
  if (!blobs.length) return;
  const keys = await vapid();
  let count = 0;
  await Promise.all(blobs.map(async ({ key }) => {
    try {
      const s = (await store.get(key, { type: 'json' })) as Saved | null;
      if (!s) return;
      const day = dueDay(s, now, await sent().get(key));
      if (!day) return;
      if (await push(s, keys, 3 * 3600)) {
        await sent().set(key, day);
        count++;
      } else {
        await Promise.all([store.delete(key), sent().delete(key)]);
      }
    } catch (err) {
      console.error('push failed', key.slice(0, 8), (err as { statusCode?: number }).statusCode, (err as Error).message); // retried next run
    }
  }));
  console.log(`devices ${blobs.length}, reminded ${count}`);
};

export const config: Config = { schedule: '*/15 * * * *' };
