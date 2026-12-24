// ديمة icon set: 24-unit grid, 1.6 stroke, mitred joins — the same square geometry as the wordmark
// and the vessel. Directional icons are drawn for RTL.

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'miter' as const };

/** The wordmark (constructed letters with square dots) — the original identity, kept. */
export function Wordmark({ className, label = true }: { className?: string; label?: boolean }) {
  return (
    <svg
      className={className}
      viewBox="18 -22 244 142"
      role={label ? 'img' : undefined}
      aria-label={label ? 'ديمة' : undefined}
      aria-hidden={label ? undefined : true}
    >
      <g fill="none" stroke="currentColor" strokeWidth="16" strokeLinecap="butt" strokeLinejoin="miter">
        <path d="M206 20 Q238 36 242 70 H190" />
        <path d="M170 38 V70 H66" />
        <circle cx="118" cy="86" r="16" />
        <path d="M72 70 C36 70 34 22 58 22 C82 22 86 58 72 70 Z" />
      </g>
      <g fill="currentColor">
        <rect x="40" y="-14" width="16" height="16" />
        <rect x="62" y="-14" width="16" height="16" />
        <rect x="144" y="92" width="16" height="16" />
        <rect x="166" y="92" width="16" height="16" />
      </g>
    </svg>
  );
}

/** The mark: two drops falling into a half-filled square (also the app icon). */
export function Mark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="29" y="3" width="6" height="6" fill="currentColor" opacity=".45" />
      <rect x="29" y="13" width="6" height="6" fill="currentColor" opacity=".75" />
      <rect x="16.5" y="26.5" width="31" height="31" fill="none" stroke="currentColor" strokeWidth="3" />
      <rect x="21" y="41" width="22" height="12" fill="currentColor" />
    </svg>
  );
}

export const PlusIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5v15M4.5 12h15" {...S} /></svg>
);

/** Back, in RTL: points right. */
export const ChevronBack = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5l6.5 6.5-6.5 6.5" {...S} /></svg>
);
/** Forward, in RTL: points left. */
export const ChevronForward = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" {...S} /></svg>
);
export const ChevronUp = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 14.5L12 8l6.5 6.5" {...S} /></svg>
);
export const ChevronDown = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 9.5L12 16l6.5-6.5" {...S} /></svg>
);

/** Undo, in RTL: the arrow turns back towards the reading start (right). */
export const UndoIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 5l4 4-4 4" {...S} />
    <path d="M19 9H9.5a4.5 4.5 0 0 0 0 9H13" {...S} />
  </svg>
);

export const EditIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4.5 19.5h4l10-10-4-4-10 10z" {...S} />
    <path d="M12.5 7.5l4 4" {...S} />
  </svg>
);

/** Options: three rules with square stops. */
export const OptionsIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16" {...S} strokeWidth={1.4} />
    <rect x="13" y="5" width="4" height="4" fill="currentColor" />
    <rect x="6" y="10" width="4" height="4" fill="currentColor" />
    <rect x="11" y="15" width="4" height="4" fill="currentColor" />
  </svg>
);

export const Check = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2 6.3l2.7 2.7L10 3.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
  </svg>
);

/** Tab: Today — a vessel with water. */
export const TabTodayIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4.75" y="4.75" width="14.5" height="14.5" {...S} />
    <rect x="7.5" y="12.5" width="9" height="4" fill="currentColor" />
  </svg>
);

/** Tab: Record — a grid of days. */
export const TabRecordIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4" y="4" width="4.5" height="4.5" fill="currentColor" />
    <rect x="9.75" y="4" width="4.5" height="4.5" fill="currentColor" />
    <rect x="15.5" y="4" width="4.5" height="4.5" fill="currentColor" opacity=".45" />
    <rect x="4" y="9.75" width="4.5" height="4.5" fill="currentColor" />
    <rect x="9.75" y="9.75" width="4.5" height="4.5" fill="currentColor" opacity=".45" />
    <rect x="15.5" y="9.75" width="4.5" height="4.5" fill="currentColor" />
    <rect x="4" y="15.5" width="4.5" height="4.5" fill="currentColor" opacity=".45" />
    <rect x="9.75" y="15.5" width="4.5" height="4.5" fill="currentColor" />
  </svg>
);
