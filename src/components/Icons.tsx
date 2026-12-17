// Approved icons and wordmark (assets/icons, assets/logo). Paths are copied unchanged.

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
        <circle cx="118" cy="86" r="17" />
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

export const PlusIcon = () => (
  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
    <path d="M11 3v16M3 11h16" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

/** chevron-back-rtl: points right (back, in RTL). */
export const ChevronBack = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

/** chevron-forward-rtl: points left (forward, in RTL). */
export const ChevronForward = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

/** The approved chevron, turned to point up or down (used only for reordering on the edit list). */
export const ChevronVertical = ({ dir }: { dir: 'up' | 'down' }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: dir === 'up' ? 'rotate(-90deg)' : 'rotate(90deg)' }}>
    <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

export const UndoIcon = () => (
  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
    <path d="M12 5l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <path d="M16 9H8a4 4 0 0 0 0 8h3" fill="none" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

export const Check12 = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2 6.3l2.7 2.7L10 3.6" fill="none" stroke="#F3F4FA" strokeWidth="1.6" />
  </svg>
);

export const TabTodayIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3.75" y="3.75" width="16.5" height="16.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M7.5 9.5h9M7.5 14.5h6" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const TabRecordIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3.75" y="3.75" width="16.5" height="16.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M9.25 3.75v16.5M14.75 3.75v16.5M3.75 9.25h16.5M3.75 14.75h16.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const TabReflectIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3.75" y="3.75" width="16.5" height="16.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <rect x="3.75" y="12" width="16.5" height="8.25" fill="currentColor" />
  </svg>
);
