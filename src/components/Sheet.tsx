import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Bottom sheet. Stays above the on-screen keyboard (visualViewport), closes on the scrim or Escape,
 * keeps focus inside while open and returns it to the opener when closed.
 */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Read through a ref: a new onClose on every render must not re-run the effect (that would
  // steal focus back to the opener and drop the keyboard whenever the store changes).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const onClose = () => closeRef.current();
    const opener = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const vv = window.visualViewport;
    const place = () => {
      if (!el || !vv) return;
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.setProperty('--kb', `${kb}px`);
    };
    place();
    vv?.addEventListener('resize', place);
    vv?.addEventListener('scroll', place);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && el) {
        const f = el.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, [tabindex="0"]');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    // VoiceOver ignores aria-modal: make everything behind the sheet inert while it is open.
    const host = el?.parentElement;
    const behind = host ? [...host.children].filter((c) => c !== el && !c.classList.contains('sheet-scrim') && !c.hasAttribute('inert')) : [];
    behind.forEach((c) => c.setAttribute('inert', ''));
    return () => {
      behind.forEach((c) => c.removeAttribute('inert'));
      vv?.removeEventListener('resize', place);
      vv?.removeEventListener('scroll', place);
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, []);

  return createPortal(
    <>
      <div className="sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </>,
    document.querySelector('.app') ?? document.body,
  );
}
