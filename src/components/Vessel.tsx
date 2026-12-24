import { Check } from './Icons';

/**
 * The vessel — ديمة's single progress element: a square that fills from the bottom.
 * empty: outline only · started: stronger outline + water (never less than a visible sliver) · full: solid with a check.
 */
export function Vessel({ count, target, size = 22 }: { count: number; target: number; size?: 22 | 16 | 14 }) {
  const cls = size === 22 ? 'vessel' : `vessel s${size}`;
  if (target > 0 && count >= target) {
    return <span className={`${cls} full`} aria-hidden="true">{size === 22 && <Check />}</span>;
  }
  if (count <= 0) return <span className={cls} aria-hidden="true" />;
  const pct = Math.max(18, Math.min(88, Math.round((count / target) * 100)));
  return (
    <span className={`${cls} started`} aria-hidden="true">
      <span className="water" style={{ height: `${pct}%` }} />
    </span>
  );
}
