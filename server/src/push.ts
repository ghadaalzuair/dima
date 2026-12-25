import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import webpush from 'web-push';
import type { Saved } from './due';

const APP = 'https://ghadaalzuair.github.io';

export const devices = () => getStore({ name: 'devices', consistency: 'strong' });
export const sent = () => getStore({ name: 'sent', consistency: 'strong' });
export const deviceId = (endpoint: string) => createHash('sha256').update(endpoint).digest('hex');

interface Vapid { publicKey: string; privateKey: string }

/** The signing keys are made here once and never leave this project's private store. */
export async function vapid(): Promise<Vapid> {
  const store = getStore({ name: 'keys', consistency: 'strong' });
  const have = (await store.get('vapid', { type: 'json' })) as Vapid | null;
  if (have) return have;
  await store.setJSON('vapid', webpush.generateVAPIDKeys(), { onlyIfNew: true });
  return (await store.get('vapid', { type: 'json' })) as Vapid; // whichever call won
}

/** False when the address is gone for good (the app was removed or notifications were turned off). */
export async function push(s: Saved, keys: Vapid, ttl: number): Promise<boolean> {
  try {
    // The message is empty of personal data: the phone itself works out what is left.
    await webpush.sendNotification(s.subscription, '1', {
      vapidDetails: { subject: `${APP}/dima/`, ...keys }, TTL: ttl, urgency: 'high', topic: 'dima-reminder', timeout: 8000,
    });
    return true;
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return false;
    throw err;
  }
}

/** The app lives on GitHub Pages, so its calls are cross-origin: allowed for that one origin only. */
const headers = { 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
export const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
export const preflight = (req: Request) => (req.method === 'OPTIONS' ? new Response(null, { status: 204, headers }) : null);
export async function body(req: Request): Promise<any> {
  const text = await req.text();
  if (text.length > 4000) return null;
  try { return JSON.parse(text); } catch { return null; }
}
