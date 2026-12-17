// Builds every app icon from the approved wordmark (brand/logo). No new symbol is introduced:
// the white wordmark on the approved accent blue (#3A4DA6).
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';

const BLUE = '#3A4DA6';
const MARK = `<g fill="none" stroke="#FFFFFF" stroke-width="16" stroke-linecap="butt" stroke-linejoin="miter"><path d="M206 20 Q238 36 242 70 H190"/><path d="M170 38 V70 H66"/><circle cx="118" cy="86" r="17"/><path d="M72 70 C36 70 34 22 58 22 C82 22 86 58 72 70 Z"/></g><g fill="#FFFFFF"><rect x="40" y="-14" width="16" height="16"/><rect x="62" y="-14" width="16" height="16"/><rect x="144" y="92" width="16" height="16"/><rect x="166" y="92" width="16" height="16"/></g>`;

/** widthRatio: wordmark width as a share of the icon (smaller for maskable safe zone). */
function svg(size, widthRatio) {
  const w = size * widthRatio;
  const h = w * (142 / 244);
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="${BLUE}"/>
<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="18 -22 244 142">${MARK}</svg></svg>`;
}

mkdirSync('public/icons', { recursive: true });
const out = [
  ['icon-192.png', 192, 0.6],
  ['icon-512.png', 512, 0.6],
  ['maskable-512.png', 512, 0.46], // inside the 80% safe circle
  ['maskable-192.png', 192, 0.46],
  ['apple-touch-icon.png', 180, 0.6],
];
for (const [name, size, ratio] of out) {
  await sharp(Buffer.from(svg(size, ratio))).png({ compressionLevel: 9 }).toFile(`public/icons/${name}`);
  console.log('wrote', name);
}
writeFileSync('public/icons/favicon.svg', svg(64, 0.66));
console.log('wrote favicon.svg');
