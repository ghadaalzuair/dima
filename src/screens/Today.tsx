import { ar, remainingPhrase, stripMarks, unitAfterTarget } from '../lib/arabic';
import { gregorianLong, hijriDayMonth, weekdayName } from '../lib/dates';
import { isDone, shownCount, type DayEntry } from '../lib/model';
import { useAppState } from '../lib/useStore';
import { OptionsIcon, PlusIcon, Wordmark } from '../components/Icons';
import { Vessel } from '../components/Vessel';

interface Props {
  onCount: (wirdId: string) => void;
  onAdd: () => void;
  onEdit: () => void;
  onOptions: () => void;
}

function ofText(e: DayEntry): string {
  const unit = unitAfterTarget(e.unit, e.target, e.customUnit);
  return `من ${ar(e.target)}${unit ? ' ' + unit : ''}`;
}

export function Today({ onCount, onAdd, onEdit, onOptions }: Props) {
  const { today, days, ready } = useAppState();
  const entries = days.get(today)?.entries ?? [];
  const remaining = entries.filter((e) => !isDone(e));
  const done = entries.filter(isDone);
  const status =
    entries.length === 0 ? '' : remaining.length === 0 ? 'أتممت أورادك اليوم' : remainingPhrase(remaining.length);

  return (
    <div className="screen today">
      <div className="scroll">
        <header className="t-head">
          <button className="icon-btn t-opts" aria-label="الخيارات" onClick={onOptions}>
            <OptionsIcon />
          </button>
          <span className="t-kicker">
            {weekdayName(today)}، {gregorianLong(today)}
          </span>
          <h1>{hijriDayMonth(today)}</h1>
          {status && <p className="t-status">{status}</p>}
        </header>

        {ready && entries.length === 0 && (
          <div className="t-empty">
            <span className="t-empty-mark"><Wordmark className="t-empty-wm" /></span>
            <h2>ابدأ وردك</h2>
            <p>أضف ذكرًا أو وردًا تداوم عليه كل يوم.</p>
            <p>بياناتك تبقى على جهازك وحدك.</p>
            <button className="btn btn-primary" onClick={onAdd}>
              أضف وردك الأول
            </button>
          </div>
        )}

        {remaining.length > 0 && (
          <section className="t-list" aria-label="المتبقي">
            {remaining.map((e) => {
              const c = shownCount(e);
              return (
                <button
                  key={e.wirdId}
                  className="t-row"
                  onClick={() => onCount(e.wirdId)}
                  aria-label={`${e.name}، ${ar(c)} ${ofText(e)}${e.meta ? '، ' + e.meta : ''}`}
                >
                  <Vessel count={c} target={e.target} />
                  <span className="t-tx">
                    <span className="t-nm">{stripMarks(e.name)}</span>
                    {e.meta && <span className="t-mt">{e.meta}</span>}
                  </span>
                  <span className={c === 0 ? 't-ct zero' : 't-ct'}>
                    {ar(c)} <span className="t-of">{ofText(e)}</span>
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {done.length > 0 && (
          <section className="t-list t-done" aria-label="تمّ">
            <h2 className="t-sec">تمّ</h2>
            {done.map((e) => (
              <button key={e.wirdId} className="t-row done" onClick={() => onCount(e.wirdId)} aria-label={`${e.name}، تمّ`}>
                <Vessel count={e.target} target={e.target} />
                <span className="t-tx">
                  <span className="t-nm">{stripMarks(e.name)}</span>
                </span>
              </button>
            ))}
          </section>
        )}

        {entries.length > 0 && (
          <div className="t-actions">
            <button className="text-btn" onClick={onAdd}>
              <PlusIcon />
              ورد جديد
            </button>
            <button className="text-btn muted" onClick={onEdit}>
              ترتيب وتعديل
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
