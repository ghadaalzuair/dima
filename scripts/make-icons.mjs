// Builds every icon and iOS launch image from vector sources. Run: npm run icons
//
// Icon «قطرة في المربع»: two square drops falling into a half-filled square vessel, on the night canvas.
// One artwork serves "any", "maskable" and the Apple touch icon: the farthest corner sits 381 units
// from the centre of a 1024 canvas, inside the 409-unit maskable safe circle.
// Launch images repeat the splash's first frame (canvas + wordmark, same place), so launch is seamless.
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const NIGHT = '#0E1328';
const INK = '#EEF0F7';
const RAIN = '#A9BDF2';

const ICON = () => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<rect width="1024" height="1024" fill="${NIGHT}"/>
<rect x="476" y="196" width="72" height="72" fill="${RAIN}" opacity=".5"/>
<rect x="476" y="308" width="72" height="72" fill="${RAIN}" opacity=".82"/>
<rect x="332" y="444" width="360" height="360" fill="none" stroke="${INK}" stroke-width="56" stroke-linejoin="miter"/>
<rect x="384" y="620" width="256" height="132" fill="${RAIN}"/>
</svg>`;

/** Small sizes (favicon): fewer, heavier parts so it stays legible at 16–32 px. */
const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
<rect width="64" height="64" fill="${NIGHT}"/>
<rect x="28" y="7" width="8" height="8" fill="${RAIN}"/>
<rect x="17" y="24" width="30" height="30" fill="none" stroke="${INK}" stroke-width="5"/>
<rect x="21.5" y="39" width="21" height="10.5" fill="${RAIN}"/>
</svg>`;

const WORDMARK = `<g fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="butt" stroke-linejoin="miter"><path d="M206 20 Q238 36 242 70 H190"/><path d="M170 38 V70 H66"/><circle cx="118" cy="86" r="16"/><path d="M72 70 C36 70 34 22 58 22 C82 22 86 58 72 70 Z"/></g><g fill="${RAIN}"><rect x="40" y="-14" width="16" height="16"/><rect x="62" y="-14" width="16" height="16"/><rect x="144" y="92" width="16" height="16"/><rect x="166" y="92" width="16" height="16"/></g>`;

mkdirSync('public/icons', { recursive: true });
const icons = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['maskable-192.png', 192],
  ['maskable-512.png', 512],
  ['apple-touch-icon.png', 180],
];
for (const [name, size] of icons) {
  await sharp(Buffer.from(ICON())).resize(size, size).png({ compressionLevel: 9 }).toFile(`public/icons/${name}`);
  console.log('wrote', name);
}
writeFileSync('public/icons/favicon.svg', FAVICON);
writeFileSync('public/icons/mark.svg', ICON());
console.log('wrote favicon.svg, mark.svg');

// iOS launch images (portrait). CSS width × height @ device pixel ratio.
const DEVICES = [
  [320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3],
  [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3],
];
mkdirSync('public/splash', { recursive: true });
const links = [];
for (const [w, h, r] of DEVICES) {
  const W = w * r;
  const H = h * r;
  // Same place as the HTML splash: wordmark 118 css px wide, centred at (w/2, h/2 − 80).
  const mw = 118 * r;
  const mh = mw * (142 / 244);
  const cx = W / 2;
  const cy = (h / 2 - 80) * r;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${NIGHT}"/><svg x="${cx - mw / 2}" y="${cy - mh / 2}" width="${mw}" height="${mh}" viewBox="18 -22 244 142">${WORDMARK}</svg></svg>`;
  const file = `splash/launch-${W}x${H}.png`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true }).toFile(`public/${file}`);
  links.push(
    `<link rel="apple-touch-startup-image" href="${file}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)">`,
  );
}
const html = readFileSync('index.html', 'utf8').replace(
  /<!--STARTUP-IMAGES-->[\s\S]*?<!--\/STARTUP-IMAGES-->|<!--STARTUP-IMAGES-->/,
  `<!--STARTUP-IMAGES-->\n${links.join('\n')}\n<!--/STARTUP-IMAGES-->`,
);
writeFileSync('index.html', html);
console.log(`wrote ${links.length} launch images and their links in index.html`);
