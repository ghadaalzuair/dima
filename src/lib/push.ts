// The end-of-day reminder. A closed web app cannot wake itself, so a small server (server/) sends a push at the
// chosen time, and only when today is not complete. The server knows three things: this device's push address,
// the time, and whether today is complete. Never names or counts: the service worker reads those from this
// device when the push arrives, and writes the notification itself.

import type { Prefs } from './db';

export const PUSH_API: string = import.meta.env?.VITE_PUSH_API ?? 'https://dima-reminders-gz.netlify.app/api';

export type PushSupport = 'ok' | 'install' | 'denied' | 'unsupported';

export function pushSupport(): PushSupport {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (ios && !installed) return 'install'; // iOS allows notifications only for the home-screen app
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return Notification.permission === 'denied' ? 'denied' : 'ok';
}

async function call(path: string, body?: unknown): Promise<Response> {
  const res = await fetch(`${PUSH_API}/${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true, // still sent if the app is closed right after the last count
  });
  if (!res.ok) throw new Error(`push ${path}: ${res.status}`);
  return res;
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64url.length / 4) * 4, '='));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export interface DayState { today: string; done: boolean }

const payload = (sub: PushSubscription, p: Prefs, d: DayState) => ({
  subscription: sub.toJSON(),
  time: p.nudgeTime,
  dayStart: p.dayStartHour,
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  doneDate: d.done ? d.today : null,
});

/** Must start inside the tap: iOS shows its permission question only then. */
export async function enablePush(p: Prefs, d: DayState): Promise<'on' | 'denied'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = (await (await call('key')).json()) as { key: string };
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  }
  await call('save', payload(sub, p, d));
  return 'on';
}

/** Keeps the server in step: time, time zone, and whether today is complete. False if this device has no address. */
export async function syncPush(p: Prefs, d: DayState): Promise<boolean> {
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!sub) return false;
  await call('save', payload(sub, p, d));
  return true;
}

export async function disablePush(): Promise<void> {
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!sub) return;
  await call('remove', { endpoint: sub.endpoint }).catch(() => {}); // a dead address is dropped at the next send
  await sub.unsubscribe();
}

export async function testPush(): Promise<void> {
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!sub) throw new Error('no subscription');
  await call('test', { endpoint: sub.endpoint });
}

/** "HH:MM" → the nearest quarter hour, "HH:MM". */
export function roundQuarter(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '21:00';
  const total = (Math.round((h * 60 + m) / 15) * 15) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const ar = (s: string) => s.replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]);

/** «٨:٣٠ صباحًا», «١٢:٠٠ ظهرًا», «٩:١٥ مساءً» */
export function timeLabel(time: string): string {
  const [h, m] = roundQuarter(time).split(':').map(Number);
  const part = h < 12 ? 'صباحًا' : h === 12 ? 'ظهرًا' : 'مساءً';
  return `${ar(String(h % 12 || 12))}:${ar(String(m).padStart(2, '0'))} ${part}`;
}
