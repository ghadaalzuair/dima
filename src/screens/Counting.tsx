import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ar, hundredLabel, parseCount, targetInWords, unitAfterTarget } from '../lib/arabic';
import { successHaptic, tapHaptic } from '../lib/haptics';
import { useAppState, useStoreApi } from '../lib/useStore';
import { ChevronBack, UndoIcon } from '../components/Icons';

interface Props {
  wirdId: string;
  onBack: () => void;
}

/** Ignore a second activation arriving faster than any person can tap (ghost / duplicate events). */
const MIN_TAP_INTERVAL_MS = 45;
const RESET_CONFIRM_MS = 4000;

export function Counting({ wirdId, onBack }: Props) {
  const store = useStoreApi();
  const { today, days } = useAppState();
  const entries = days.get(today)?.entries ?? [];
  const index = entries.findIndex((e) => e.wirdId === wirdId);
  const entry = index >= 0 ? entries[index] : undefined;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [popAt, setPopAt] = useState(-1);
  const [confirmReset, setConfirmReset] = useState(false);
  const lastTap = useRef(-Infinity);
  const inputRef = useRef<HTMLInputElement>(null);

  // Dark status/browser chrome while counting (Android, Safari tab); restored on exit.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const prev = meta?.getAttribute('content');
    meta?.setAttribute('content', '#1D2652');
    return () => { if (prev) meta?.setAttribute('content', prev); };
  }, []);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), RESET_CONFIRM_MS);
    return () => clearTimeout(t);
  }, [confirmReset]);

  // The wird was deleted, or the day rolled over and it is no longer listed.
  useEffect(() => {
    if (!entry && store.get().ready) onBack();
  }, [entry, onBack, store]);

  if (!entry) return <div className="counting" />;

  const { count, target } = entry;
  const done = count >= target;

  // Grid: one cell per unit, up to 100 per page. Above 100, the grid shows the current hundred.
  const lastPage = Math.floor((target - 1) / 100);
  const page = Math.min(Math.floor(count / 100), lastPage);
  const cellsOnPage = Math.min(100, target - page * 100);
  const filled = count - page * 100;
  const cells = Array.from({ length: cellsOnPage }, (_, i) => i);
  const blockA = cells.slice(0, 50);
  const blockB = cells.slice(50);

  const unitWord = unitAfterTarget(entry.unit, target, entry.customUnit);
  const ofText = `من ${ar(target)}${unitWord ? ' ' + unitWord : ''}`;

  function tap() {
    if (editing || done) return;
    const now = performance.now();
    if (now - lastTap.current < MIN_TAP_INTERVAL_MS) return;
    lastTap.current = now;
    const next = store.setCount(wirdId, count + 1);
    setPopAt(next - 1);
    if (next >= target) successHaptic();
    else tapHaptic();
  }

  function undo() {
    if (count <= 0) return;
    store.setCount(wirdId, count - 1);
    setPopAt(-1);
  }

  function startEdit() {
    setDraft(ar(count));
    setConfirmReset(false);
    setEditing(true);
  }

  function save(ev?: FormEvent) {
    ev?.preventDefault();
    const v = parseCount(draft);
    if (v !== null) store.setCount(wirdId, Math.min(v, target));
    setPopAt(-1);
    setEditing(false);
  }

  function reset() {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    store.setCount(wirdId, 0);
    setPopAt(-1);
    setConfirmReset(false);
    setEditing(false);
  }

  function complete() {
    store.setCount(wirdId, target);
    setPopAt(-1);
    setEditing(false);
    successHaptic();
  }

  const cell = (i: number) => {
    const absolute = page * 100 + i;
    let cls = 'sq';
    if (i < filled) cls += ' on';
    else if (i === filled && !done) cls += ' next';
    if (absolute === popAt && i < filled) cls += ' pop';
    return <span key={i} className={cls} />;
  };

  return (
    <div className="counting layer push" role="main">
      <div className="nav">
        <button className="nav-action" onClick={onBack}>
          <ChevronBack />
          اليوم
        </button>
        <span className="pos">
          {ar(index + 1)} من {ar(entries.length)}
        </span>
      </div>

      <div className="c-title">
        <span className="c-eyebrow">
          {entry.name} · {targetInWords(entry.unit, target, entry.customUnit)}
        </span>
        {entry.text && (
          <p className="c-text" lang="ar">
            {entry.text}
          </p>
        )}
      </div>

      {editing ? (
        <form className="c-counter" onSubmit={save}>
          <label className="c-edit">
            <input
              ref={inputRef}
              aria-label="العدد المنجز"
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              value={draft}
              onChange={(e) => setDraft(ar(e.target.value.replace(/[^\d٠-٩۰-۹]/g, '').slice(0, 7)))}
              onFocus={(e) => e.currentTarget.select()}
            />
            <span className="o">{ofText}</span>
          </label>
          <button type="submit" className="save">
            حفظ
          </button>
        </form>
      ) : (
        <div className="c-counter" aria-live="off">
          <div className={done ? 'c-num done' : 'c-num'}>
            <span className="n">{ar(count)}</span>
            <span className="o">{done ? 'تم' : ofText}</span>
          </div>
        </div>
      )}

      <button
        className="c-tap"
        onClick={tap}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === '+') { e.preventDefault(); tap(); }
          if (e.key === 'ArrowDown' || e.key === '-') { e.preventDefault(); undo(); }
        }}
        aria-label={`عُدّ مرّة، ${ar(count)} من ${ar(target)}${done ? '، تم' : ''}`}
        aria-disabled={editing || done}
        tabIndex={editing ? -1 : 0}
      >
        {target > 100 && <span className="c-page" aria-hidden="true">{hundredLabel(page)}</span>}
        <div className="g" aria-hidden="true">{blockA.map(cell)}</div>
        {blockB.length > 0 && <div className="g" aria-hidden="true">{blockB.map(cell)}</div>}
      </button>

      <div className="c-bar">
        {editing ? (
          <>
            <button className="ac" onClick={reset} disabled={count === 0 && !confirmReset}>
              {confirmReset ? 'تأكيد التصفير' : 'تصفير'}
            </button>
            <button className="ac mid" onClick={complete} disabled={done}>
              إتمام
            </button>
            <button className="ac end" onClick={() => { setEditing(false); setConfirmReset(false); }}>
              إلغاء
            </button>
          </>
        ) : (
          <>
            <button className="ac" onClick={undo} disabled={count === 0}>
              <UndoIcon />
              تراجع
            </button>
            <button className="ac end" onClick={startEdit}>
              إدخال العدد
            </button>
          </>
        )}
      </div>
    </div>
  );
}
