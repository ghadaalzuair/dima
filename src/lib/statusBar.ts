/**
 * iOS 26+ paints the area behind the clock itself, with a colour taken from a fixed element at the top edge. It looks
 * again only when such an element is added or removed, never when a colour changes, and lets a full-screen box keep
 * the old colour. So after a theme change a thin strip in the page's own colour is added for a moment: invisible on
 * the page, but it makes iOS look again.
 */
export function refreshStatusBar(): void {
  const strip = document.createElement('div');
  strip.className = 'status-strip';
  strip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(strip);
  setTimeout(() => strip.remove(), 300);
}
