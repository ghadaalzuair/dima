// Builds public/reminders/HHMM.ics — one daily repeating calendar event per quarter hour, with an alert.
// A web app cannot wake itself when closed (iOS or Android) and ديمة has no server, so reminders live in
// the phone's own calendar: it rings even when the app is closed, and nothing leaves the device.
// Run: npm run reminders
import { mkdirSync, writeFileSync } from 'node:fs';

const pad = (n) => String(n).padStart(2, '0');
const TITLE = 'ديمة: وقت وردك';
const URL = 'https://ghadaalzuair.github.io/dima/';

/** iCalendar lines are at most 75 octets; longer ones continue on a line that starts with a space. */
function fold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) { out.push(cur); cur = ' ' + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

mkdirSync('public/reminders', { recursive: true });
let n = 0;
for (let h = 0; h < 24; h++) {
  for (const m of [0, 15, 30, 45]) {
    const t = `${pad(h)}${pad(m)}`;
    const endM = m + 10;
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dima//Daily wird reminder//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:dima-reminder-${t}@ghadaalzuair.github.io`,
      'DTSTAMP:20261224T000000Z',
      // Floating local time: it follows the phone's time zone. Past days never alert.
      `DTSTART:20260101T${t}00`,
      `DTEND:20260101T${pad(h)}${pad(endM)}00`,
      'RRULE:FREQ=DAILY',
      `SUMMARY:${TITLE}`,
      'DESCRIPTION:افتح ديمة لوردك اليومي.',
      `URL:${URL}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${TITLE}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR',
    ].map(fold).join('\r\n') + '\r\n';
    writeFileSync(`public/reminders/${t}.ics`, ics);
    n++;
  }
}
console.log(`wrote ${n} reminder files in public/reminders/`);
