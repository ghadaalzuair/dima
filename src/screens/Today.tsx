import { ar, unitAfterTarget } from '../lib/arabic';
import { gregorianLong, hijriDayMonth, weekdayName } from '../lib/dates';
import { isDone, type DayEntry } from '../lib/model';
import { useAppState } from '../lib/useStore';
import { PlusIcon, Wordmark } from '../components/Icons';
import { ProgressSquare } from '../components/ProgressSquare';

interface Props {
  onCount: (wirdId: string) => void;
  onAdd: () => void;
  onEdit: () => void;
}

function countOf(e: DayEntry): string {
  const unit = unitAfterTarget(e.unit, e.target, e.customUnit);
  return `من ${ar(e.target)}${unit ? ' ' + unit : ''}`;
}

export function Today({ onCount, onAdd, onEdit }: Props) {
  const { today, days, ready } = useAppState();
  const entries = days.get(today)?.entries ?? [];
  const remaining = entries.filter((e) => !isDone(e));
  const done = entries.filter(isDone);

  return (
    <div className="screen">
      <div className="nav">
        <Wordmark className="wm" />
        <button className="icon-btn" aria-label="ورد جديد" onClick={onAdd}>
          <PlusIcon />
        </button>
      </div>

      <div className="scroll">
        <div className="date-block">
          <div className="col">
            <span className="wd">{weekdayName(today)}</span>
            <h1>{hijriDayMonth(today)}</h1>
            <span className="greg">{gregorianLong(today)}</span>
          </div>
          {entries.length > 0 && (
            <div className="prog" role="img" aria-label={`تم ${ar(done.length)} من ${ar(entries.length)}`}>
              <div className="squares" aria-hidden="true">
                {entries.map((e) => (
                  <ProgressSquare key={e.wirdId} size={12} count={e.count} target={e.target} />
                ))}
              </div>
              <span className="kn" aria-hidden="true">
                {ar(done.length)} من {ar(entries.length)}
              </span>
            </div>
          )}
        </div>

        {ready && entries.length === 0 && (
          <div style={{ marginTop: 24 }}>
            <button className="empty-add" onClick={onAdd}>
              أضف وردك الأول
            </button>
          </div>
        )}

        {entries.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <div className="sec">
              <span>المتبقي</span>
              <button className="txt-btn" onClick={onEdit}>
                تعديل
              </button>
            </div>
            {remaining.map((e) => (
              <button
                key={e.wirdId}
                className="row"
                onClick={() => onCount(e.wirdId)}
                aria-label={`${e.name}، ${ar(e.count)} ${countOf(e)}${e.meta ? '، ' + e.meta : ''}`}
              >
                <ProgressSquare size={20} count={e.count} target={e.target} />
                <div className="tx">
                  <div className="l1">
                    <span className="nm">{e.name}</span>
                    <span className={e.count === 0 ? 'ct zero' : 'ct'}>
                      {ar(e.count)} <span className="of">{countOf(e)}</span>
                    </span>
                  </div>
                  {e.meta && <span className="mt">{e.meta}</span>}
                </div>
              </button>
            ))}
          </div>
        )}

        {done.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div className="sec">
              <span>تم</span>
            </div>
            {done.map((e) => (
              <button
                key={e.wirdId}
                className="row done"
                onClick={() => onCount(e.wirdId)}
                aria-label={`${e.name}، تم`}
              >
                <ProgressSquare size={20} count={e.count} target={e.target} />
                <div className="tx">
                  <span className="nm">{e.name}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
