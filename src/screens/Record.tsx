// السجل — the month in Hijri, then the last thirty days per wird (the former «تأمّل» screen, merged:
// both answered the same question — "am I steady?"). A day is one of three plain states:
// complete (full vessel), started (a band of water), or nothing — never a score of misses.

import { useMemo, useRef, useState } from 'react';
import { ar, kOfNWords, unitAfterTarget } from '../lib/arabic';
import {
  diffDays, fromKey, GREGORIAN_MONTHS, hijri, hijriMonthOf, HIJRI_MONTHS, nextHijriMonth, prevHijriMonth, satColumn,
  WEEK_HEADS, weekdayName, type DayKey, type HijriMonth,
} from '../lib/dates';
import { isDone, reflection, shownCount, summarize, type DaySummary } from '../lib/model';
import { useAppState } from '../lib/useStore';
import { ChevronBack, ChevronForward } from '../components/Icons';
import { Vessel } from '../components/Vessel';

function stateOf(s: DaySummary): 'complete' | 'started' | 'none' | 'future' {
  if (s.status === 'future') return 'future';
  if (s.status === 'complete') return 'complete';
  if (s.status === 'partial') return 'started';
  return 'none';
}

const STATE_WORD = { complete: 'تامّ', started: 'بدأت فيه', none: 'لا سجل', future: '' } as const;

function gregRange(month: HijriMonth): string {
  const a = fromKey(month.days[0]);
  const b = fromKey(month.days[month.days.length - 1]);
  const ma = GREGORIAN_MONTHS[a.getMonth()];
  const mb = GREGORIAN_MONTHS[b.getMonth()];
  if (a.getFullYear() !== b.getFullYear()) return `${ma} ${ar(a.getFullYear())} – ${mb} ${ar(b.getFullYear())}`;
  return ma === mb ? `${ma} ${ar(b.getFullYear())}` : `${ma} – ${mb} ${ar(b.getFullYear())}`;
}

export function Record() {
  const { today, days, wirds, firstUse } = useAppState();
  const [month, setMonth] = useState<HijriMonth>(() => hijriMonthOf(today));
  const [selected, setSelected] = useState<DayKey>(today);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const first = month.days[0];
  const last = month.days[month.days.length - 1];
  const canNext = diffDays(today, last) > 0;
  const earliest = firstUse ?? today;
  const canPrev = diffDays(first, earliest) > 0;

  const summaries = useMemo(() => month.days.map((d) => summarize(d, days.get(d), today)), [month, days, today]);
  const since = diffDays(first, earliest) >= 0 ? first : earliest;
  const elapsed = summaries.filter((s) => s.status !== 'future' && diffDays(s.date, since) >= 0);
  const tally = { complete: 0, started: 0, none: 0 };
  for (const s of elapsed) tally[stateOf(s) as 'complete' | 'started' | 'none']++;

  const stats = useMemo(() => reflection(days, wirds, today, firstUse), [days, wirds, today, firstUse]);

  function go(dir: -1 | 1) {
    if (dir === -1 && !canPrev) return;
    if (dir === 1 && !canNext) return;
    const m = dir === -1 ? prevHijriMonth(month) : nextHijriMonth(month);
    setMonth(m);
    const lastDay = m.days[m.days.length - 1];
    setSelected(m.days.includes(today) ? today : diffDays(lastDay, today) < 0 ? lastDay : m.days[0]);
  }

  const sel = summarize(selected, days.get(selected), today);
  const selEntries = days.get(selected)?.entries ?? [];
  const blanks = satColumn(first);

  return (
    <div className="screen record">
      <div className="scroll">
        <div className="r-head">
          <div>
            <h1>
              {HIJRI_MONTHS[month.m - 1]} <span className="yr">{ar(month.y)}</span>
            </h1>
            <span className="sub">{gregRange(month)}</span>
          </div>
          <div className="r-arrows">
            <button className="icon-btn" aria-label="الشهر السابق" onClick={() => go(-1)} disabled={!canPrev}>
              <ChevronBack />
            </button>
            <button className="icon-btn" aria-label="الشهر التالي" onClick={() => go(1)} disabled={!canNext}>
              <ChevronForward />
            </button>
          </div>
        </div>

        <div
          className="r-cal-wrap"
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
            {WEEK_HEADS.map((w) => <span key={w}>{w}</span>)}
          </div>
          <ul className="cal" aria-label={`${HIJRI_MONTHS[month.m - 1]} ${ar(month.y)}`}>
            {Array.from({ length: blanks }, (_, i) => <li key={`b${i}`} className="day blank" aria-hidden="true" />)}
            {summaries.map((s) => {
              const st = stateOf(s);
              const isToday = s.date === today;
              const hd = hijri(s.date).d;
              const label = `${weekdayName(s.date)} ${ar(hd)} ${HIJRI_MONTHS[month.m - 1]}${isToday ? '، اليوم' : ''}${
                st === 'future' ? '' : s.n > 0 ? `، ${kOfNWords(s.k, s.n)}` : '، لا يوجد سجل'
              }`;
              let cls = `day ${st}`;
              if (isToday) cls += ' today';
              if (s.date === selected) cls += ' sel';
              return (
                <li key={s.date}>
                  <button
                    className={cls}
                    disabled={st === 'future'}
                    aria-label={label}
                    aria-pressed={s.date === selected}
                    onClick={() => setSelected(s.date)}
                  >
                    {st === 'started' && <span className="mist" />}
                    <span className="num">{ar(hd)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {elapsed.length > 0 && (
            <div className="legend">
              <span><span className="day complete key" aria-hidden="true" />تامّ {ar(tally.complete)}</span>
              <span><span className="day started key" aria-hidden="true"><span className="mist" /></span>بدأت فيه {ar(tally.started)}</span>
              <span><span className="day none key" aria-hidden="true" />لا سجل {ar(tally.none)}</span>
            </div>
          )}
        </div>

        <section className="r-detail" aria-live="polite">
          <div className="hd">
            <h2>
              {weekdayName(selected)} {ar(hijri(selected).d)} {HIJRI_MONTHS[hijri(selected).m - 1]}
              {selected === today ? '، اليوم' : ''}
            </h2>
            <span className="c">{sel.n > 0 ? STATE_WORD[stateOf(sel)] : ''}</span>
          </div>
          {selEntries.length === 0 ? (
            <p className="none">لا يوجد سجل لهذا اليوم.</p>
          ) : (
            <ul className="list">
              {selEntries.map((e) => {
                const unit = unitAfterTarget(e.unit, e.target, e.customUnit);
                const c = shownCount(e);
                return (
                  <li key={e.wirdId} className={isDone(e) ? 'item done' : 'item'}>
                    <Vessel size={16} count={c} target={e.target} />
                    <span className="nmx">{e.name}</span>
                    <span className="q">{ar(c)} من {ar(e.target)}{unit ? ' ' + unit : ''}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {stats.perWird.length > 0 && stats.tracked > 0 && (
          <section className="r-steady">
            <h2>آخر ثلاثين يومًا</h2>
            <p className="sub">
              أيام تامّة: {ar(stats.complete)} من {ar(stats.tracked)}
            </p>
            <ul className="strip" aria-hidden="true">
              {stats.window.map((s) => {
                const before = diffDays(s.date, firstUse ?? today) < 0;
                const st = before ? 'future' : stateOf(s);
                return <li key={s.date} className={`day ${st}${s.date === today ? ' today' : ''}`}>{st === 'started' && <span className="mist" />}</li>;
              })}
            </ul>
            <ul className="per">
              {stats.perWird.map((w) => (
                <li key={w.wirdId}>
                  <span className="nmx">{w.name}</span>
                  <span className="bar" aria-hidden="true"><span style={{ width: `${w.tracked ? (w.done / w.tracked) * 100 : 0}%` }} /></span>
                  <span className="q">{ar(w.done)} من {ar(w.tracked)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
