// الخيارات — the few things a person may want to set, plus the backup that keeps their record safe.
// Nothing here talks to a server: the backup is a file the user saves and opens themselves.

import { useRef, useState } from 'react';
import { ar, daysPhrase } from '../lib/arabic';
import { backupFileName, makeBackup, parseBackup, type BackupFile } from '../lib/backup';
import { useAppState, useStoreApi } from '../lib/useStore';
import { ChevronBack, Wordmark } from '../components/Icons';
import { Sheet } from '../components/Sheet';

async function saveFile(name: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], name, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: 'نسخة ديمة' });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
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

export function Options({ onBack }: { onBack: () => void }) {
  const store = useStoreApi();
  const { prefs, wirds, days, firstUse, today } = useAppState();
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<BackupFile | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function exportBackup() {
    await store.flush();
    const b = makeBackup({ wirds, days: days.values(), firstUse });
    const r = await saveFile(backupFileName(today), JSON.stringify(b));
    if (r !== 'cancelled') setMsg(`حُفظت نسخة فيها ${daysPhrase(Math.max(1, b.days.length))} من السجل.`);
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
    await store.restore(b);
    setMsg('استُعيدت النسخة.');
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
            <div className="o-line">
              <h2 id="o-hap">الاهتزاز عند العدّ</h2>
              <button
                className="switch"
                role="switch"
                aria-labelledby="o-hap"
                aria-checked={prefs.haptics}
                onClick={() => store.setPrefs({ haptics: !prefs.haptics })}
              />
            </div>
            <p className="o-hint">نبضة خفيفة مع كل عدّة، وأوضح عند كل عشر، ومميّزة عند التمام. يعمل حيث يدعمه الجهاز.</p>
          </section>

          <section className="o-sec">
            <h2>نسخة احتياطية</h2>
            <p className="o-hint">
              بياناتك محفوظة على هذا الجهاز فقط، ولا تُرسل إلى أي مكان. احفظ نسخة في ملفاتك لتنقلها إلى جهاز آخر أو تستعيدها عند الحاجة.
              على آيفون لا يتشارك التطبيق المثبّت وسفاري البيانات، فاستخدم النسخة للنقل بينهما.
            </p>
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
              ديمة: المطر الدائم في سكون. وردٌ يومي تداوم عليه، على جهازك وحدك، بلا حسابات ولا إعلانات.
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
