// Tactile feedback where the platform allows it, so a wird can be counted with eyes closed.
// Android/Chrome: Vibration API. iOS has no Vibration API; since iOS 18, toggling a native
// <input type="checkbox" switch> plays the system tick, so a hidden one is used.
// Every call must happen inside the user's gesture (iOS ignores ticks fired later from a timer),
// which is why the iOS patterns are a single tick and never a timed sequence.

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
const isIOS =
  typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let enabled = true;
export function setHapticsEnabled(on: boolean): void {
  enabled = on;
}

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

function play(pattern: number | number[]): void {
  if (!enabled) return;
  try {
    if (canVibrate) navigator.vibrate(pattern);
    else if (isIOS) iosTick();
  } catch { /* feedback must never break counting */ }
}

export type Beat = 'tap' | 'milestone' | 'complete' | 'refuse';

/**
 * tap       — every count
 * milestone — each tenth (or each 33rd for tasbih targets such as 33 / 99)
 * complete  — the target is reached
 * refuse    — a tap after completion: nothing was counted
 */
export function beat(kind: Beat): void {
  if (kind === 'tap') play(20); // shorter pulses are below what many Android motors render
  else if (kind === 'milestone') play(28);
  else if (kind === 'complete') play([18, 60, 34]);
  else play([8, 40, 8]);
}

/** Where a firmer tick falls: every 33 for targets made of 33s (33, 99 …), otherwise every 10. */
export function milestoneStep(target: number): number {
  return target % 33 === 0 && target % 10 !== 0 ? 33 : 10;
}
