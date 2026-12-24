// Counting — the heart of ديمة. The dhikr is the focus; the count serves it.
// The whole middle of the screen counts (thumb-reachable, eyes-closed). A count lands on finger-down
// for an immediate response; the scrollable text area (very long recitations) counts on release
// instead, so scrolling never counts. A row of ten vessels shows the rhythm in tens for any target.

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react';
import { ar, parseCount, targetInWords, unitAfterTarget } from '../lib/arabic';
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

/** Ten vessels (or one per count for targets up to 10); each holds an equal share of the target. */
export function segments(target: number): { start: number; end: number }[] {
  const n = Math.max(1, Math.min(10, target));
  return Array.from({ length: n }, (_, i) => ({
    start: Math.floor((i * target) / n),
    end: Math.floor(((i + 1) * target) / n),
  }));
}

function dhikrSize(text: string): 'l' | 'm' | 's' {
  const n = text.replace(/[ً-ٰٟ]/g, '').length; // count letters, not vowel marks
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
  const pointerCounted = useRef(-Infinity);

  useWakeLock();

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
      setAnnounce('تمّ هذا الورد، ولم يُحتسب شيء.');
      return;
    }
    const next = store.increment(wirdId, 1);
    setDrop((d) => d + 1);
    if (next >= e.target) {
      beat('complete');
      setAnnounce(`تمّ. ${e.name}`);
    } else if (next % milestoneStep(e.target) === 0) {
      beat('milestone');
    } else {
      beat('tap');
    }
  }, [editing, store, wirdId]);

  if (!entry) return <div className="counting layer" />;

  const unitWord = unitAfterTarget(entry.unit, target, entry.customUnit);
  const ofText = `من ${ar(target)}${unitWord ? ' ' + unitWord : ''}`;
  const segs = segments(target);
  const activeSeg = done ? -1 : segs.findIndex((s) => count < s.end);
  const nextWird = entries
    .slice(index + 1)
    .concat(entries.slice(0, index))
    .find((e) => !isDone(e));

  function undo() {
    if (store.increment(wirdId, -1) !== count) setAnnounce('');
  }

  function onPointerDown(e: RPointerEvent) {
    if (e.button !== 0) return;
    const textEl = (e.target as HTMLElement).closest('.c-text');
    if (textEl && textEl.scrollHeight > textEl.clientHeight + 2) return; // counted on click (not a scroll)
    pointerCounted.current = performance.now();
    tap();
  }
  function onClick() {
    if (performance.now() - pointerCounted.current < 1000) return; // already counted on finger-down
    tap();
  }

  return (
    <div className={done ? 'counting layer push is-done' : 'counting layer push'} role="main">
      <div className="nav">
        <button className="nav-back" onClick={onBack}>
          <ChevronBack />
          اليوم
        </button>
        <span className="c-pos">
          {ar(index + 1)} من {ar(entries.length)}
        </span>
      </div>

      <div
        className="c-zone"
        role="button"
        tabIndex={0}
        aria-label={`عُدّ مرّة، ${ar(count)} ${ofText}${done ? '، تمّ' : ''}`}
        aria-disabled={done}
        onPointerDown={onPointerDown}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp' || e.key === '+') { e.preventDefault(); tap(); }
          if (e.key === 'ArrowDown' || e.key === '-') { e.preventDefault(); undo(); }
        }}
      >
        <div className="c-head">
          <span className="c-eyebrow">
            {entry.name}، {targetInWords(entry.unit, target, entry.customUnit)}
          </span>
        </div>

        <div className="c-text-wrap">
          {entry.text ? (
            <p className={`c-text ${dhikrSize(entry.text)}`} lang="ar">
              {entry.text}
            </p>
          ) : (
            <p className="c-text c-name-only">{entry.name}</p>
          )}
        </div>

        <div className="c-stage" aria-hidden="true">
          <div className="c-num">
            {done ? <span className="c-done-word">تمّ</span> : <Digits value={count} className="c-n" />}
            <span className="c-of">{done ? `${ar(target)} ${ofText}` : ofText}</span>
          </div>
          <div className={segs.length < 10 ? 'c-row few' : 'c-row'} style={{ ['--n' as string]: segs.length }}>
            {segs.map((s, i) => {
              const size = s.end - s.start;
              const filled = Math.max(0, Math.min(size, count - s.start));
              const full = filled >= size;
              let cls = 'c-cell';
              if (full) cls += ' full';
              else if (i === activeSeg) cls += ' active';
              return (
                <span key={i} className={cls}>
                  {!full && filled > 0 && <span className="water" style={{ height: `${(filled / size) * 100}%` }} />}
                  {i === activeSeg && drop > 0 && <span key={drop} className="drop" />}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {done && (
        <div className="c-complete">
          {nextWird ? (
            <button className="btn btn-primary btn-block" onClick={() => onNext(nextWird.wirdId)}>
              التالي: {nextWird.name}
              <ChevronForward />
            </button>
          ) : (
            <button className="btn btn-primary btn-block" onClick={onBack}>
              أتممت أورادك اليوم
            </button>
          )}
        </div>
      )}

      <div className="c-bar">
        <button className="c-act" onClick={undo} disabled={count === 0}>
          <UndoIcon />
          تراجع
        </button>
        <button className="c-act end" onClick={() => setEditing(true)}>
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
            setAnnounce(v === 0 ? 'صُفّر العدد.' : v >= target ? `تمّ. ${entry.name}` : `العدد ${ar(v)}`);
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
            <button type="button" className="btn btn-quiet" onClick={() => setConfirmZero(null)}>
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
