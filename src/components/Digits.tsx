import { ar } from '../lib/arabic';

/** A live number set in fixed-width digit cells, so it never shifts as it changes. */
export function Digits({ value, className }: { value: number; className?: string }) {
  const s = ar(value);
  return (
    <span className={className ? `digits ${className}` : 'digits'} aria-hidden="true">
      {[...s].map((ch, i) => (
        <span key={i}>{ch}</span>
      ))}
    </span>
  );
}
