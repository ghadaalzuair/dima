// Counting — the heart of ديمة. The dhikr is the focus; the count serves it.
// The whole middle of the screen counts (thumb-reachable, eyes-closed). A count lands on finger-down
// for an immediate response; the scrollable text area (very long recitations) counts on release
// instead, so scrolling never counts. A row of ten vessels shows the rhythm in tens for any target.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { ar, glue, hundredLabel, parseCount, stripMarks, unitAfterTarget } from '../lib/arabic';
import { beat, milestoneStep } from '../lib/haptics';
import { isDone, shownCount } from '../lib/model';
import { useAppState, useStoreApi } from '../lib/useStore';
import { ChevronBack, ChevronForward, EditIcon, UndoIcon } from '../components/Icons';
import { Digits } from '../components/Digits';
import { Sheet } from '../components/Sheet';

interface Props {
  wirdId: string;
  onBack: () => void;
  onNext: (wirdId: string) => void;
}

/** Ignore a second activation faster than any person can tap (ghost / duplicate events). */
const MIN_TAP_INTERVAL_MS = 45;
/** A destructive confirm ignores taps for this long after it appears (no accidental double tap). */
const CONFIRM_ARM_MS = 350;
const ZWSP = String.fromCharCode(0x200b);

/** Ten vessels (or one per count for targets up to 10); each holds an equal share of the target. */
export function segments(target: number): { start: number; end: number }[] {
  const n = Math.max(1, Math.min(10, target));
  return Array.from({ length: n }, (_, i) => ({
    start: Math.floor((i * target) / n),
    end: Math.floor(((i + 1) * target) / n),
  }));
}

function dhikrSize(text: string): 'l' | 'm' | 's' {
  const n = stripMarks(text).length;
  return n <= 60 ? 'l' : n <= 160 ? 'm' : 's';
}

function useWakeLock() {
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    if (!nav.wakeLock) return;
    let lock: { release: () => Promise<void> } | null = null;
    let alive = true;
    const take = () => {
      if (document.visibilityState !== 'visible') return;
      nav.wakeLock!.request('screen').then((l) => {
        if (alive) lock = l;
        else void l.release();
      }).catch(() => {});
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', take);
      void lock?.release().catch(() => {});
    };
  }, []);
}

export function Counting({ wirdId, onBack, onNext }: Props) {
  const store = useStoreApi();
  const { today, days } = useAppState();
  const entries = days.get(today)?.entries ?? [];
  const index = entries.findIndex((e) => e.wirdId === wirdId);
  const entry = index >= 0 ? entries[index] : undefined;

  const [editing, setEditing] = useState(false);
  const [drop, setDrop] = useState(0); // bumps on every count to replay the drop
  const [announce, setAnnounce] = useState('');
  const lastTap = useRef(-Infinity);
  /** The current gesture already counted on finger-down; its click must not count again. */
  const gesture = useRef<{ id: number; at: number; up: boolean } | null>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);

  useWakeLock();

  // The day never changes under the user's thumb: it rolls over when they leave this screen.
  useEffect(() => {
    store.holdRollover(true);
    return () => store.holdRollover(false);
  }, [store]);

  /** Screen readers repeat a message only if its text changes: alternate an invisible mark. */
  const say = useCallback((m: string) => setAnnounce((prev) => (prev === m ? m + ZWSP : m)), []);

  // An update never reloads the app in the middle of counting.
  useEffect(() => {
    document.documentElement.dataset.busy = '1';
    return () => { delete document.documentElement.dataset.busy; };
  }, []);

  // The wird was deleted, or the day rolled over and it is no longer listed.
  useEffect(() => {
    if (!entry && store.get().ready) onBack();
  }, [entry, onBack, store]);

  const count = entry ? shownCount(entry) : 0;
  const target = entry?.target ?? 1;
  const done = count >= target;

  const tap = useCallback(() => {
    if (editing) return;
    const now = performance.now();
    if (now - lastTap.current < MIN_TAP_INTERVAL_MS) return;
    lastTap.current = now;
    const e = store.entry(wirdId);
    if (!e) return;
    if (shownCount(e) >= e.target) {
      beat('refuse');
      say('تمّ هذا الورد، ولم يُحتسب شيء.');
      return;
    }
    const next = store.increment(wirdId, 1);
    setDrop((d) => d + 1);
    if (next >= e.target) {
      beat('complete');
      say(`تمّ. ${e.name}`);
    } else if (next % milestoneStep(e.target) === 0) {
      beat('milestone');
      say(`${ar(next)} من ${ar(e.target)}`);
    } else {
      beat('tap');
    }
  }, [editing, store, wirdId, say]);

  // Undo became unavailable while focused: keep focus on the counting surface, never on nothing.
  useEffect(() => {
    if (count === 0 && document.activeElement === undoRef.current) zoneRef.current?.focus();
  });

  // Only a dhikr that does not fit above the full-size grid gets the compact layout (small grid, number beside it).
  const recitation = entry ? entry.text ?? entry.name : '';
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const fit = () => {
      const text = zoneRef.current?.querySelector('.c-text');
      const root = zoneRef.current?.parentElement;
      if (!text || !root) return;
      root.classList.remove('long');
      const over = text.scrollHeight > text.clientHeight + 2;
      root.classList.toggle('long', over);
      setLong(over);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [recitation, target]);

  if (!entry) return <div className="counting layer" />;

  const unitWord = unitAfterTarget(entry.unit, target, entry.customUnit);
  const ofText = `من ${ar(target)}${unitWord ? ' ' + unitWord : ''}`;
  // The original grid: one square per count, a hundred to a page. Above 100 it shows the current hundred.
  const lastPage = Math.floor((target - 1) / 100);
  const page = Math.min(Math.floor(count / 100), lastPage);
  const cells = Array.from({ length: Math.min(100, target - page * 100) }, (_, i) => i);
  const nextWird = entries
    .slice(index + 1)
    .concat(entries.slice(0, index))
    .find((e) => !isDone(e));

  function undo() {
    const n = store.increment(wirdId, -1);
    say(`العدد ${ar(n)}`);
  }

  function onPointerDown(e: RPointerEvent) {
    if (e.button !== 0 || !e.isPrimary) return; // a second finger or a pinch never counts
    const textEl = (e.target as HTMLElement).closest('.c-text');
    if (textEl && textEl.scrollHeight > textEl.clientHeight + 2) {
      gesture.current = null; // long text: this gesture counts on click, so a scroll never counts
      return;
    }
    gesture.current = { id: e.pointerId, at: performance.now(), up: false };
    tap();
  }
  function onPointerUp(e: RPointerEvent) {
    if (gesture.current?.id === e.pointerId) gesture.current.up = true;
  }
  /** The system took the touch (Android edge-back gesture, an alert): take back the count it made. */
  function onPointerCancel(e: RPointerEvent) {
    const g = gesture.current;
    if (g && g.id === e.pointerId && !g.up && performance.now() - g.at < 600) {
      const cur = store.entry(wirdId);
      if (cur && shownCount(cur) > 0 && shownCount(cur) < cur.target) store.increment(wirdId, -1);
    }
    gesture.current = null;
  }
  function onClick() {
    if (gesture.current) {
      gesture.current = null; // already counted on finger-down
      return;
    }
    tap();
  }
  function openEntry() {
    flushSync(() => setEditing(true));
    // Focus inside the tap itself, or iOS will not raise the keyboard.
    const input = document.querySelector<HTMLInputElement>('.cs-input');
    input?.focus();
    input?.select();
  }

  // When the recitation text already begins with the wird's name, the name above it would repeat it.
  const plain = (t: string) => stripMarks(t).replace(/[^\p{L}\s]/gu, '').replace(/\s+/g, ' ').trim();
  const showName = !!entry.text && !plain(entry.text).startsWith(plain(entry.name));
  const size = dhikrSize(recitation);

  return (
    <div className={`counting layer push${done ? ' is-done' : ''}${long ? ' long' : ''}`} role="main">
      <div className="nav">
        <button className="nav-back" onClick={onBack}>
          <ChevronBack />
          اليوم
        </button>
      </div>

      <div
        ref={zoneRef}
        className="c-zone"
        role="button"
        tabIndex={0}
        aria-label={`عُدّ مرّة، ${ar(count)} ${ofText}${done ? '، تمّ' : ''}، ${entry.name}`}
        aria-describedby={entry.text ? 'c-text' : undefined}
        aria-disabled={done}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.repeat) { e.preventDefault(); return; } // a held key does not keep counting
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp' || e.key === '+') { e.preventDefault(); tap(); }
          if (e.key === 'ArrowDown' || e.key === '-') { e.preventDefault(); undo(); }
        }}
      >
        <div className="c-head">{showName && <span className="c-eyebrow">{entry.name}</span>}</div>

        <div className="c-text-wrap">
          <p id="c-text" className={`c-text ${size}`} lang="ar">{glue(recitation)}</p>
        </div>

        <div className="c-stage" aria-hidden="true">
          <div className={done ? 'c-num done' : 'c-num'}>
            {done ? <span className="c-done-word">تمّ</span> : <Digits value={count} className="c-n" />}
            <span className="c-of">{done ? `${ar(target)} ${ofText}` : ofText}</span>
          </div>
          {target > 100 && <span className="c-page">{hundredLabel(page)}</span>}
          <div className="c-grid">
            {[cells.slice(0, 50), cells.slice(50)].filter((b) => b.length).map((block, bi) => (
              <div key={bi} className="g">
                {block.map((i) => {
                  const n = page * 100 + i; // absolute index of this cell
                  let cls = 'sq';
                  if (n < count) cls += ' on';
                  else if (n === count && !done) cls += ' next';
                  if (n === count - 1 && drop > 0) cls += ' pop';
                  return <span key={n === count - 1 ? `${i}-${drop}` : i} className={cls} />;
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Always present (hidden until done), so the recitation never jumps at the moment of «تمّ». */}
      <div className="c-complete" style={done ? undefined : { visibility: 'hidden' }} aria-hidden={!done}>
        {done && nextWird ? (
          <button className="btn btn-quiet btn-block c-next" onClick={() => onNext(nextWird.wirdId)}>
            <span>التالي: {stripMarks(nextWird.name)}</span>
            <ChevronForward />
          </button>
        ) : (
          <button className="btn btn-quiet btn-block c-next" onClick={onBack} tabIndex={done ? 0 : -1}>
            {done ? 'أتممت أورادك اليوم' : 'التالي'}
          </button>
        )}
      </div>

      <div className="c-bar">
        <button ref={undoRef} className="c-act" onClick={undo} disabled={count === 0}>
          <UndoIcon />
          تراجع
        </button>
        <button className="c-act end" onClick={openEntry}>
          <EditIcon />
          إدخال العدد
        </button>
      </div>

      <div className="sr" aria-live="polite">{announce}</div>

      {editing && (
        <CountSheet
          count={count}
          target={target}
          ofText={ofText}
          onClose={() => setEditing(false)}
          onSet={(v) => {
            store.setCount(wirdId, v);
            say(v === 0 ? 'صُفّر العدد.' : v >= target ? `تمّ. ${entry.name}` : `العدد ${ar(v)}`);
            if (v >= target && count < target) beat('complete');
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

/** Manual entry: type a number, or complete, or reset. Zero / reset always asks once more. */
function CountSheet({
  count, target, ofText, onClose, onSet,
}: { count: number; target: number; ofText: string; onClose: () => void; onSet: (v: number) => void }) {
  const [draft, setDraft] = useState(ar(count));
  const [confirmZero, setConfirmZero] = useState<number | null>(null); // time the confirm appeared
  const inputRef = useRef<HTMLInputElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  // The confirm replaces the focused form: focus the safe choice; back on the form, the number.
  const shown = useRef(false);
  useEffect(() => {
    if (!shown.current) { shown.current = true; return; }
    if (confirmZero !== null) keepRef.current?.focus();
    else inputRef.current?.focus();
  }, [confirmZero]);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const parsed = parseCount(draft);
  const over = parsed !== null && parsed > target;

  function save(ev?: FormEvent) {
    ev?.preventDefault();
    if (parsed === null) return;
    if (parsed === 0 && count > 0) { askZero(); return; }
    onSet(Math.min(parsed, target));
  }
  function askZero() {
    setConfirmZero(performance.now());
  }
  function confirmReset() {
    if (confirmZero === null || performance.now() - confirmZero < CONFIRM_ARM_MS) return;
    onSet(0);
  }

  return (
    <Sheet label="إدخال العدد" onClose={onClose}>
      {confirmZero === null ? (
        <form onSubmit={save} className="cs">
          <h2>إدخال العدد</h2>
          <p className="lede">اكتب ما أتممته اليوم، بأي أرقام.</p>
          <label className="cs-field">
            <input
              ref={inputRef}
              className="cs-input"
              aria-label="العدد المنجز"
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              value={draft}
              onChange={(e) => setDraft(ar(e.target.value.replace(/[^\d٠-٩۰-۹]/g, '').slice(0, 7)))}
            />
            <span className="cs-of">{ofText}</span>
          </label>
          <p className="cs-hint" aria-live="polite">{over ? `يُحتسب ${ar(target)}، وهو العدد اليومي.` : ' '}</p>
          <button type="submit" className="btn btn-primary btn-block" disabled={parsed === null}>
            حفظ
          </button>
          <div className="cs-more">
            <button type="button" className="text-btn" onClick={() => onSet(target)} disabled={count >= target}>
              إتمام الورد
            </button>
            <button type="button" className="text-btn danger" onClick={askZero} disabled={count === 0}>
              تصفير
            </button>
          </div>
        </form>
      ) : (
        <div className="cs">
          <h2>تصفير العدد؟</h2>
          <p className="lede">يعود عدد اليوم من {ar(count)} إلى ٠. لا يتأثر ما سبق من أيام.</p>
          <div className="cs-confirm">
            <button type="button" className="btn btn-quiet" ref={keepRef} onClick={() => setConfirmZero(null)}>
              إبقاء العدد
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmReset}>
              تأكيد التصفير
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
