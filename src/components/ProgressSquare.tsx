import { Check12 } from './Icons';

/** The square is the unit of progress (components.md). Sizes 20, 14, 12. */
export function ProgressSquare({ size, count, target }: { size: 20 | 14 | 12; count: number; target: number }) {
  const sizeClass = size === 20 ? '' : ` s${size}`;
  if (target > 0 && count >= target) {
    return <span className={`mk full${sizeClass}`} aria-hidden="true">{size === 20 && <Check12 />}</span>;
  }
  if (count <= 0) return <span className={`mk empty${sizeClass}`} aria-hidden="true" />;
  const pct = Math.max(4, Math.min(96, Math.round((count / target) * 100)));
  return (
    <span className={`mk${sizeClass}`} aria-hidden="true">
      <span className="fl" style={{ height: `${pct}%` }} />
    </span>
  );
}
