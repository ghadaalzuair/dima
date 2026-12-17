// Subtle tactile feedback where the platform allows it.
// Android/Chrome: Vibration API. iOS Safari has no Vibration API; since iOS 18, toggling a
// native <input type="checkbox" switch> plays the system haptic, so we use a hidden one.
// Both only work inside a user gesture, which is where these are called.

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
const isIOS =
  typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let iosLabel: HTMLLabelElement | null = null;

function iosTick(): void {
  if (!iosLabel) {
    iosLabel = document.createElement('label');
    iosLabel.setAttribute('aria-hidden', 'true');
    iosLabel.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-10px;top:-10px';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    iosLabel.appendChild(input);
    document.body.appendChild(iosLabel);
  }
  iosLabel.click();
}

export function tapHaptic(): void {
  try {
    if (canVibrate) navigator.vibrate(8);
    else if (isIOS) iosTick();
  } catch { /* never let feedback break counting */ }
}

export function successHaptic(): void {
  try {
    if (canVibrate) navigator.vibrate([14, 70, 22]);
    else if (isIOS) { iosTick(); setTimeout(iosTick, 110); }
  } catch { /* ignore */ }
}
