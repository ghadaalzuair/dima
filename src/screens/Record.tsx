// السجل — the month in Hijri, then the last thirty days per wird (the former «تأمّل» screen, merged:
// both answered the same question — "am I steady?"). A day is one of three plain states:
// complete (full vessel), started (a band of water), or nothing — never a score of misses.

import { useMemo, useRef, useState } from 'react';
import { ar, completeDaysPhrase, daysPhrase, kOfNWords, unitAfterTarget } from '../lib/arabic';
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

  /** A tap on a bar opens that day: its month in the calendar, and its detail. */
  const detailRef = useRef<HTMLElement>(null);
  function pickDay(d: DayKey) {
    const m = hijriMonthOf(d);
    if (m.y !== month.y || m.m !== month.m) setMonth(m);
    setSelected(d);
    detailRef.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
            <div className="legend" aria-hidden="true">
              <span><span className="day complete key" />تامّ</span>
              <span><span className="day started key"><span className="mist" /></span>بدأت فيه</span>
              <span><span className="day none key" />لا سجل</span>
            </div>
          )}
        </div>

        <section className="r-detail" aria-live="polite" ref={detailRef}>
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
          <section className="r-steady" aria-labelledby="r-steady-h">
            <h2 id="r-steady-h">آخر ثلاثين يومًا</h2>
            <p className="r-lead">
              <strong>{completeDaysPhrase(stats.complete)}</strong>
              {stats.complete > 0 ? ` من ${daysPhrase(stats.tracked)}` : ''}
            </p>
            <p className="sub">ارتفاع العمود: ما أتممته من أورادك في ذلك اليوم. العمود الممتلئ: أتممتها كلها.</p>
            <div className="chart">
              <span className="chart-top" aria-hidden="true">كلها</span>
              <ol className="bars">
                {stats.window.map((d, i) => {
                  const before = diffDays(d.date, firstUse ?? today) < 0;
                  const share = d.n > 0 ? d.k / d.n : 0;
                  const label = `${weekdayName(d.date)} ${ar(hijri(d.date).d)} ${HIJRI_MONTHS[hijri(d.date).m - 1]}، ${
                    d.n > 0 ? kOfNWords(d.k, d.n) : 'لا يوجد سجل'
                  }`;
                  const tick = i === stats.window.length - 1 ? 'اليوم' : (stats.window.length - 1 - i) % 7 === 0 ? ar(hijri(d.date).d) : '';
                  return (
                    <li key={d.date} className={d.date === selected ? 'sel' : undefined}>
                      {before ? (
                        <span className="bar-hit" aria-hidden="true" />
                      ) : (
                        <button className="bar-hit" aria-label={label} aria-pressed={d.date === selected} onClick={() => pickDay(d.date)}>
                          {d.n > 0 && d.k > 0 ? (
                            <span className={share >= 1 ? 'bar full' : 'bar'} style={{ height: `${Math.max(8, share * 100)}%` }} />
                          ) : (
                            <span className="bar none" />
                          )}
                        </button>
                      )}
                      <span className="tick" aria-hidden="true">{tick}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
            <ul className="per" aria-label="كل ورد">
              {stats.perWird.map((w) => (
                <li key={w.wirdId}>
                  <span className="nmx">{w.name}</span>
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
