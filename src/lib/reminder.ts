// Daily reminders, with no server. A web app cannot wake itself up when it is closed (iOS or Android),
// so ديمة hands the phone's own calendar a daily repeating event with an alert: the calendar rings even
// when the app is closed, nothing leaves the device, and the user removes it from the calendar.
// The events are static files, one per quarter hour (public/reminders/HHMM.ics, scripts/make-reminders.mjs),
// so opening one is an ordinary link: iPhone shows "Add to Calendar", Android opens the calendar app.

/** "HH:MM" → the nearest quarter hour, "HH:MM". */
export function roundQuarter(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '08:00';
  const total = (Math.round((h * 60 + m) / 15) * 15) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function reminderHref(time: string): string {
  return `reminders/${roundQuarter(time).replace(':', '')}.ics`;
}

const DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (s: string) => s.replace(/\d/g, (x) => DIGITS[+x]);

/** «٨:٣٠ صباحًا», «١٢:٠٠ ظهرًا», «٩:١٥ مساءً» */
export function timeLabel(time: string): string {
  const [h, m] = roundQuarter(time).split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const part = h < 12 ? 'صباحًا' : h === 12 ? 'ظهرًا' : 'مساءً';
  return `${ar(String(h12))}:${ar(String(m).padStart(2, '0'))} ${part}`;
}
