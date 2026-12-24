// Every colour pair the design relies on, read from the real tokens.css (no copy of the values here).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

function token(name: string): string {
  const m = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`token --${name} not found`);
  const v = m[1].trim();
  const ref = v.match(/^var\(--([\w-]+)\)$/);
  return ref ? token(ref[1]) : v;
}
function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(token(a)), lum(token(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('WCAG contrast of the design tokens', () => {
  const text: [string, string][] = [
    ['fg', 'bg'], ['fg-muted', 'bg'], ['fg-subtle', 'bg'], ['accent', 'bg'], ['danger', 'bg'],
    ['on-accent', 'accent'], ['fg', 'surface'], ['fg-subtle', 'surface'], ['fg-subtle', 'bg-deep'],
  ];
  it.each(text)('text %s on %s ≥ 4.5:1', (f, b) => expect(ratio(f, b)).toBeGreaterThanOrEqual(4.5));
  const graphics: [string, string][] = [
    ['vessel-empty', 'bg'], ['vessel-edge', 'bg'], ['vessel-water', 'bg'], ['vessel-mist', 'bg'], ['focus', 'bg'],
  ];
  it.each(graphics)('state graphic %s on %s ≥ 3:1', (f, b) => expect(ratio(f, b)).toBeGreaterThanOrEqual(3));
});

describe('WCAG contrast of the light theme', () => {
  const block = css.slice(css.indexOf(":root[data-theme='light'] {"), css.indexOf(':root[data-theme=\'light\'] .counting'));
  const light = (name: string): string => {
    const m = block.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6});`));
    if (!m) throw new Error(`light token --${name} not found`);
    return m[1];
  };
  const r = (a: string, b: string) => {
    const [x, y] = [lum(light(a)), lum(light(b))].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const text: [string, string][] = [
    ['fg', 'bg'], ['fg-muted', 'bg'], ['fg-subtle', 'bg'], ['accent', 'bg'], ['danger', 'bg'],
    ['on-accent', 'accent'], ['fg', 'surface'], ['fg-subtle', 'surface'], ['fg-subtle', 'bg-deep'],
  ];
  it.each(text)('text %s on %s ≥ 4.5:1', (f, b) => expect(r(f, b)).toBeGreaterThanOrEqual(4.5));
  const graphics: [string, string][] = [
    ['vessel-empty', 'bg'], ['vessel-edge', 'bg'], ['vessel-water', 'bg'], ['vessel-mist', 'bg'], ['focus', 'bg'],
  ];
  it.each(graphics)('state graphic %s on %s ≥ 3:1', (f, b) => expect(r(f, b)).toBeGreaterThanOrEqual(3));
});
