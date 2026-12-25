// الخيارات — the few things a person may want to set, plus the backup that keeps their record safe.
// Nothing here talks to a server: the backup is a file the user saves and opens themselves.

import { useRef, useState } from 'react';
import { ar, daysPhrase } from '../lib/arabic';
import { backupFileName, makeBackup, parseBackup, type BackupFile } from '../lib/backup';
import { isDone } from '../lib/model';
import { disablePush, enablePush, pushSupport, roundQuarter, testPush, timeLabel } from '../lib/push';
import { useAppState, useStoreApi } from '../lib/useStore';
import { ChevronBack, Wordmark } from '../components/Icons';
import { Sheet } from '../components/Sheet';

/**
 * Must be called straight from the tap, with nothing awaited before `navigator.share`:
 * iOS allows the share sheet only inside the user's gesture.
 */
async function saveFile(name: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'> {
  const file = new File([text], name, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: 'نسخة ديمة' });
      return 'shared';
    } catch (e) {
      const n = (e as DOMException)?.name;
      if (n === 'AbortError') return 'cancelled';
      if (n === 'NotAllowedError') return 'failed';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

/** التذكير: one switch, one time. It arrives only when something is left, and names it. */
function Reminder() {
  const store = useStoreApi();
  const { prefs, today, days } = useAppState();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const support = pushSupport();
  const entries = days.get(today)?.entries ?? [];
  const day = { today, done: entries.length > 0 && entries.every(isDone) };

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      if (prefs.nudgeOn) {
        store.setPrefs({ nudgeOn: false });
        await disablePush();
      } else if ((await enablePush(prefs, day)) === 'on') {
        store.setPrefs({ nudgeOn: true });
      } else {
        setMsg('لم يُسمح بالإشعارات. اسمح بها من إعدادات الجوال، ثم الإشعارات، ثم ديمة.');
      }
    } catch {
      setMsg(navigator.onLine ? 'تعذّر تشغيل التنبيه الآن. أعد المحاولة بعد قليل.' : 'لا يوجد اتصال بالإنترنت. اتصل ثم أعد المحاولة.');
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      await testPush();
      setMsg('أُرسل تنبيه تجريبي. يصلك خلال ثوانٍ.');
    } catch {
      setMsg('تعذّر إرسال التنبيه التجريبي. أعد المحاولة بعد قليل.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="o-sec">
      <button className="o-line o-switch" role="switch" aria-checked={prefs.nudgeOn} aria-labelledby="o-nudge" disabled={support !== 'ok' || busy} onClick={() => void toggle()}>
        <span className="o-sw-label" id="o-nudge">ذكّرني بما لم أتمّه</span>
        <span className="o-sw-state" aria-hidden="true">{prefs.nudgeOn ? 'يعمل' : 'متوقف'}</span>
        <span className="switch" aria-hidden="true" />
      </button>
      {support === 'install' && <p className="o-hint">التنبيهات تعمل من التطبيق على الشاشة الرئيسية. أضف ديمة إليها أولًا.</p>}
      {support === 'denied' && <p className="o-hint">إشعارات ديمة موقفة. فعّلها من إعدادات الجوال، ثم الإشعارات، ثم ديمة.</p>}
      {support === 'unsupported' && <p className="o-hint">هذا المتصفح لا يدعم التنبيهات.</p>}
      {support === 'ok' && !prefs.nudgeOn && <p className="o-hint">تنبيه قبل نهاية يومك باسم ما بقي من أورادك. إن أتممتها لا يصلك شيء.</p>}
      {prefs.nudgeOn && (
        <>
          <div className="field o-time">
            <label htmlFor="o-time">وقت التنبيه</label>
            <input
              id="o-time"
              className="input"
              type="time"
              step={900}
              value={prefs.nudgeTime}
              onChange={(e) => e.target.value && store.setPrefs({ nudgeTime: roundQuarter(e.target.value) })}
            />
          </div>
          <p className="o-hint">يصلك {timeLabel(prefs.nudgeTime)} إن بقي من أورادك شيء. إن أتممتها لا يصلك شيء.</p>
          <button className="text-btn" disabled={busy} onClick={() => void test()}>جرّب التنبيه الآن</button>
        </>
      )}
      {msg && <p className="o-msg" role="status">{msg}</p>}
    </section>
  );
}

export function Options({ onBack }: { onBack: () => void }) {
  const store = useStoreApi();
  const { prefs, wirds, days, firstUse, today } = useAppState();
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<BackupFile | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function exportBackup() {
    // Built from what is on screen (the in-memory state is the source of every write).
    const b = makeBackup({ wirds, days: days.values(), firstUse, prefs });
    const name = backupFileName(today);
    const r = await saveFile(name, JSON.stringify(b));
    if (r === 'shared') setMsg(`حُفظت نسخة فيها ${daysPhrase(Math.max(1, b.days.length))} من السجل.`);
    else if (r === 'downloaded') setMsg(`نُزّل الملف ${name}. تجده في التنزيلات أو في تطبيق الملفات.`);
    else if (r === 'failed') setMsg('لم يُفتح الحفظ. اضغط «حفظ نسخة» مرة أخرى.');
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    const res = parseBackup(await f.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!res.ok) setMsg(res.error);
    else setPending(res.data);
  }

  async function restore() {
    if (!pending) return;
    const b = pending;
    setPending(null);
    try {
      await store.restore(b);
      setMsg('استُعيدت النسخة.');
    } catch {
      setMsg('تعذّرت الاستعادة، ولم يتغيّر شيء على هذا الجهاز. أعد المحاولة.');
    }
  }

  const activeCount = wirds.filter((w) => !w.archivedOn).length;

  return (
    <div className="layer push">
      <div className="screen">
        <div className="nav">
          <button className="nav-back" onClick={onBack}>
            <ChevronBack />
            اليوم
          </button>
        </div>
        <div className="scroll">
          <div className="page-head">
            <h1>الخيارات</h1>
          </div>

          <section className="o-sec">
            <h2 id="o-day">بداية اليوم</h2>
            <div className="seg" role="radiogroup" aria-labelledby="o-day" style={{ ['--n' as string]: 2 }}>
              <button role="radio" aria-checked={prefs.dayStartHour === 0} onClick={() => store.setPrefs({ dayStartHour: 0 })}>
                منتصف الليل
              </button>
              <button role="radio" aria-checked={prefs.dayStartHour === 3} onClick={() => store.setPrefs({ dayStartHour: 3 })}>
                الثالثة فجرًا
              </button>
            </div>
            <p className="o-hint">
              {prefs.dayStartHour === 3
                ? 'ما تقرؤه بعد منتصف الليل وقبل الثالثة فجرًا يُحتسب لليوم السابق، كأذكار ما قبل النوم.'
                : 'يبدأ يوم جديد عند منتصف الليل.'}
            </p>
          </section>

          <section className="o-sec">
            <h2 id="o-theme">المظهر</h2>
            <div className="seg" role="radiogroup" aria-labelledby="o-theme" style={{ ['--n' as string]: 3 }}>
              {([['dark', 'داكن'], ['light', 'فاتح'], ['system', 'حسب الجوال']] as const).map(([v, label]) => (
                <button key={v} role="radio" aria-checked={prefs.theme === v} onClick={() => store.setPrefs({ theme: v })}>
                  {label}
                </button>
              ))}
            </div>
          </section>

          <Reminder />

          <section className="o-sec">
            <button
              className="o-line o-switch"
              role="switch"
              aria-checked={prefs.haptics}
              aria-labelledby="o-hap"
              onClick={() => store.setPrefs({ haptics: !prefs.haptics })}
            >
              <span className="o-sw-label" id="o-hap">الاهتزاز عند العدّ</span>
              <span className="o-sw-state" aria-hidden="true">{prefs.haptics ? 'يعمل' : 'متوقف'}</span>
              <span className="switch" aria-hidden="true" />
            </button>
            <p className="o-hint">نبضة خفيفة مع كل عدّة، وأوضح عند كل عشر (أو كل ثلاث وثلاثين في التسبيح)، ومميّزة عند التمام. يعمل حيث يدعمه الجهاز.</p>
          </section>

          <section className="o-sec">
            <h2>نسخة احتياطية</h2>
            <p className="o-hint">
              أورادك وسجلّك على هذا الجهاز وحده. احفظ نسخة في ملفاتك لتنقلها أو تستعيدها.
            </p>
            <p className="o-hint">على آيفون: التطبيق على الشاشة الرئيسية وسفاري لا يتشاركان البيانات، فانقلها بنسخة.</p>
            <div className="o-acts">
              <button className="btn btn-quiet" onClick={exportBackup} disabled={activeCount === 0 && days.size === 0}>
                حفظ نسخة
              </button>
              <button className="btn btn-quiet" onClick={() => fileRef.current?.click()}>
                استعادة من نسخة
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void pick(e.target.files?.[0])}
              />
            </div>
            <p className="o-msg" role="status">{msg}</p>
          </section>

          <section className="o-about">
            <Wordmark className="o-wm" />
            <p className="o-hadith" lang="ar">«كَانَ عَمَلُهُ دِيمَةً»</p>
            <span className="o-src">متفق عليه</span>
            <p className="o-hint">
              ديمة: المطر الدائم في سكون. وردٌ يومي تداوم عليه.
            </p>
          </section>
        </div>
      </div>

      {pending && (
        <Sheet label="استعادة النسخة" onClose={() => setPending(null)}>
          <div className="cs">
            <h2>استعادة هذه النسخة؟</h2>
            <p className="lede">
              فيها {ar(pending.wirds.filter((w) => !w.archivedOn).length)} من الأوراد و{daysPhrase(Math.max(1, pending.days.length))} من السجل.
              ستحلّ محلّ ما على هذا الجهاز الآن.
            </p>
            <div className="cs-confirm">
              <button className="btn btn-quiet" onClick={() => setPending(null)}>
                إلغاء
              </button>
              <button className="btn btn-primary" onClick={() => void restore()}>
                استعادة
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
