import type { Config, Context } from '@netlify/functions';
import { parseSaved, validEndpoint, type Saved } from '../../lib/due';
import { body, deviceId, devices, preflight, push, reply, sent, vapid } from '../../lib/push';

export default async (req: Request, context: Context) => {
  const pre = preflight(req);
  if (pre) return pre;
  const action = context.params.action;

  if (action === 'key' && req.method === 'GET') return reply({ key: (await vapid()).publicKey });
  if (req.method !== 'POST') return reply({ error: 'not found' }, 404);
  const b = await body(req);

  if (action === 'save') {
    const s = parseSaved(b);
    if (!s) return reply({ error: 'bad request' }, 400);
    await devices().setJSON(deviceId(s.subscription.endpoint), s);
    return reply({ ok: true });
  }

  if (!validEndpoint(b?.endpoint)) return reply({ error: 'bad request' }, 400);
  const id = deviceId(b.endpoint);

  if (action === 'remove') {
    await Promise.all([devices().delete(id), sent().delete(id)]);
    return reply({ ok: true });
  }
  if (action === 'test') {
    const s = (await devices().get(id, { type: 'json' })) as Saved | null;
    if (!s) return reply({ error: 'unknown device' }, 404);
    try {
      if (await push(s, await vapid(), 300)) return reply({ ok: true });
      await devices().delete(id);
      return reply({ error: 'gone' }, 410);
    } catch (err) {
      console.error('test push failed', (err as { statusCode?: number }).statusCode, (err as Error).message);
      return reply({ error: 'push failed' }, 502);
    }
  }
  return reply({ error: 'not found' }, 404);
};

export const config: Config = {
  path: '/api/:action',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 40 },
};
