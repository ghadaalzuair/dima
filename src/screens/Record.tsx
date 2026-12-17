import { useMemo, useRef, useState } from 'react';
import { ar, completeDaysPhrase, kOfNWords, unitAfterTarget } from '../lib/arabic';
import {
  diffDays, hijri, hijriMonthOf, HIJRI_MONTHS, nextHijriMonth, prevHijriMonth, satColumn,
  WEEK_HEADS, weekdayName, type DayKey, type HijriMonth,
} from '../lib/dates';
import { isDone, summarize, type DaySummary } from '../lib/model';
import { useAppState } from '../lib/useStore';
import { ChevronBack, ChevronForward } from '../components/Icons';
import { ProgressSquare } from '../components/ProgressSquare';

function cellClass(s: DaySummary, isToday: boolean, isSel: boolean): string {
  let c = 'cell';
  if (s.status === 'future') c += ' future';
  if (s.status === 'complete') c += ' complete';
  if (isToday) c += ' today';
  else if (isSel) c += ' sel';
  return c;
}

/** Bottom fill for a partial day: k/n of the height (a thin sliver when counting started but nothing is complete). */
export function partialFill(s: DaySummary): string | null {
  if (s.status !== 'partial') return null;
  if (s.k === 0) return '4px';
  return `${Math.round((s.k / s.n) * 100)}%`;
}

export function Record() {
  const { today, days, firstUse } = useAppState();
  const [month, setMonth] = useState<HijriMonth>(() => hijriMonthOf(today));
  const [selected, setSelected] = useState<DayKey>(today);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const first = month.days[0];
  const last = month.days[month.days.length - 1];
  const canNext = diffDays(today, last) > 0;
  const earliest = firstUse ?? today;
  const canPrev = diffDays(first, earliest) > 0;

  const summaries = useMemo(
    () => month.days.map((d) => summarize(d, days.get(d), today)),
    [month, days, today],
  );
  const since = diffDays(first, earliest) >= 0 ? first : earliest;
  const elapsed = summaries.filter((s) => s.status !== 'future' && diffDays(s.date, since) >= 0);
  const completeCount = elapsed.filter((s) => s.status === 'complete').length;

  function go(dir: -1 | 1) {
    if (dir === -1 && !canPrev) return;
    if (dir === 1 && !canNext) return;
    const m = dir === -1 ? prevHijriMonth(month) : nextHijriMonth(month);
    setMonth(m);
    const lastDay = m.days[m.days.length - 1];
    setSelected(m.days.includes(today) ? today : diffDays(lastDay, today) < 0 ? lastDay : m.days[0]);
  }

  const sel = summarize(selected, days.get(selected), today);
  const selRecord = days.get(selected);
  const selEntries = selRecord?.entries ?? [];
  const h = hijri(selected);
  const blanks = satColumn(first);

  return (
    <div className="screen">
      <div className="nav" style={{ justifyContent: 'flex-end', padding: '0 8px' }}>
        <button className="icon-btn" aria-label="الشهر السابق" onClick={() => go(-1)} disabled={!canPrev}>
          <ChevronBack />
        </button>
        <button className="icon-btn" aria-label="الشهر التالي" onClick={() => go(1)} disabled={!canNext}>
          <ChevronForward />
        </button>
      </div>

      <div className="scroll">
        <div className="r-title">
          <h1 style={{ lineHeight: '40px' }}>
            {HIJRI_MONTHS[month.m - 1]} <span className="yr">{ar(month.y)}</span>
          </h1>
          {elapsed.length > 0 && (
            <span className="sub">
              {completeDaysPhrase(completeCount)} من {ar(elapsed.length)}
            </span>
          )}
        </div>

        <div
          className="r-grid-wrap"
          onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={(e) => {
            const s = swipe.current;
            swipe.current = null;
            if (!s) return;
            const dx = e.clientX - s.x;
            const dy = e.clientY - s.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? -1 : 1);
          }}
        >
          <div className="cal heads" aria-hidden="true">
            {WEEK_HEADS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="cal" role="grid" aria-label={`${HIJRI_MONTHS[month.m - 1]} ${ar(month.y)}`}>
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} className="cell blank" aria-hidden="true" />
            ))}
            {summaries.map((s) => {
              const isToday = s.date === today;
              const fill = partialFill(s);
              const hd = hijri(s.date).d;
              const label =
                `${weekdayName(s.date)} ${ar(hd)} ${HIJRI_MONTHS[month.m - 1]}` +
                (s.status === 'future' ? '' : s.n > 0 ? `، ${kOfNWords(s.k, s.n)}` : '، لا يوجد سجل');
              return (
                <button
                  key={s.date}
                  className={cellClass(s, isToday, s.date === selected)}
                  disabled={s.status === 'future'}
                  aria-label={label}
                  aria-pressed={s.date === selected}
                  onClick={() => setSelected(s.date)}
                >
                  {fill && <span className="pf" style={{ height: fill }} />}
                  <span className="num">{ar(hd)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="detail">
          <div className="hd">
            <span className="t">
              {weekdayName(selected)} {ar(h.d)}
              {selected === today ? ' — اليوم' : ''}
            </span>
            <span className="c">{sel.n > 0 ? kOfNWords(sel.k, sel.n) : ''}</span>
          </div>
          {selEntries.length === 0 ? (
            <div className="none">لا يوجد سجل لهذا اليوم</div>
          ) : (
            <div className="list">
              {selEntries.map((e) => {
                const unit = unitAfterTarget(e.unit, e.target, e.customUnit);
                return (
                  <div key={e.wirdId} className={isDone(e) ? 'wd-item done' : 'wd-item'}>
                    <ProgressSquare size={14} count={e.count} target={e.target} />
                    <span>
                      <span className="nmx">{e.name}</span>
                      <span className="q">
                        {ar(e.count)} من {ar(e.target)}
                        {unit ? ' ' + unit : ''}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
