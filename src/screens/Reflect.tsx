// تأمّل — not in the approved handoff (open-items.md #1). Built only from approved parts:
// the Record title/subtitle, the DayCell states, SectionHeader and WirdRow geometry.
// Pending the owner's approval.

import { useMemo } from 'react';
import { ar, completeDaysPhrase, kOfNWords } from '../lib/arabic';
import { fromKey, hijriDayMonth, weekdayName } from '../lib/dates';
import { reflection, REFLECTION_DAYS } from '../lib/model';
import { useAppState } from '../lib/useStore';
import { ProgressSquare } from '../components/ProgressSquare';
import { partialFill } from './Record';

export function Reflect() {
  const { today, days, wirds, firstUse } = useAppState();
  const stats = useMemo(() => reflection(days, wirds, today, firstUse), [days, wirds, today, firstUse]);
  const none = stats.tracked - stats.complete - stats.partial;
  const firstUseTime = firstUse ? fromKey(firstUse).getTime() : Infinity;

  return (
    <div className="screen">
      <div className="nav" />
      <div className="scroll">
        <div className="r-title">
          <h1 style={{ lineHeight: '40px' }}>آخر ثلاثين يومًا</h1>
          {stats.tracked > 0 && (
            <span className="sub">
              {completeDaysPhrase(stats.complete)} من {ar(stats.tracked)}
            </span>
          )}
        </div>

        <div className="f-grid" role="list" aria-label={`آخر ${ar(REFLECTION_DAYS)} يومًا`}>
          {stats.window.map((s) => {
            const before = fromKey(s.date).getTime() < firstUseTime;
            const fill = partialFill(s);
            let cls = 'cell';
            if (s.status === 'complete') cls += ' complete';
            if (before) cls += ' future';
            if (s.date === today) cls += ' today';
            const label = `${weekdayName(s.date)} ${hijriDayMonth(s.date)}، ${
              s.n > 0 ? kOfNWords(s.k, s.n) : 'لا يوجد سجل'
            }`;
            return (
              <span key={s.date} role="listitem" className={cls} aria-label={label}>
                {fill && <span className="pf" style={{ height: fill }} />}
              </span>
            );
          })}
        </div>

        {stats.tracked > 0 && (
          <div className="legend" aria-label="الأيام">
            <span>
              <span className="cell complete" aria-hidden="true" />
              تام {ar(stats.complete)}
            </span>
            <span>
              <span className="cell" aria-hidden="true">
                <span className="pf" style={{ height: '50%' }} />
              </span>
              جزئي {ar(stats.partial)}
            </span>
            <span>
              <span className="cell" aria-hidden="true" />
              دون سجل {ar(none)}
            </span>
          </div>
        )}

        {stats.perWird.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <div className="sec">
              <span>الأيام التامة لكل ورد</span>
            </div>
            {stats.perWird.map((w) => (
              <div key={w.wirdId} className="row" aria-label={`${w.name}، ${ar(w.done)} من ${ar(w.tracked)}`}>
                <ProgressSquare size={20} count={w.done} target={Math.max(1, w.tracked)} />
                <div className="tx">
                  <div className="l1">
                    <span className="nm">{w.name}</span>
                    <span className={w.done === 0 ? 'ct zero' : 'ct'}>
                      {ar(w.done)} <span className="of">من {ar(w.tracked)}</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
