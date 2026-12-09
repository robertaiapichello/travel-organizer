// Renders the app icons from the SVG sources in scripts/icons/ (npm run build:icons):
// - icon.svg          -> public/icons/icon-<n>x<n>.png ("any" sizes of the manifest);
// - icon-maskable.svg -> public/icons/icon-maskable-<n>x<n>.png (maskable sizes of the
//                        manifest), public/icons/apple-touch-icon.png (180 px),
//                        public/favicon.svg and public/favicon.ico (16, 32, 48 px): the
//                        larger plane stays readable in a 16 px browser tab.
// The sizes come from public/manifest.webmanifest, so the two never drift apart.
// After a change, bump the "?v=" of the icon URLs in public/manifest.webmanifest and
// src/index.html, so browsers and installed PWAs fetch the new files (a unit test checks
// that every icon URL carries the same version).
import { Resvg } from '@resvg/resvg-js';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const SOURCES = 'scripts/icons';
const PUBLIC = 'public';

function renderPng(svgFile, size) {
  const svg = readFileSync(`${SOURCES}/${svgFile}`);
  return new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
}

/** An ICO file holding PNG images (supported by every current browser and OS). */
function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 = 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // no palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

const manifest = JSON.parse(readFileSync(`${PUBLIC}/manifest.webmanifest`, 'utf8'));
const written = [];

for (const icon of manifest.icons) {
  const size = Number(icon.sizes.split('x')[0]);
  const source = icon.purpose === 'maskable' ? 'icon-maskable.svg' : 'icon.svg';
  const file = `${PUBLIC}/${icon.src.split('?')[0]}`;
  writeFileSync(file, renderPng(source, size));
  written.push(file);
}

writeFileSync(`${PUBLIC}/icons/apple-touch-icon.png`, renderPng('icon-maskable.svg', 180));
written.push(`${PUBLIC}/icons/apple-touch-icon.png`);

writeFileSync(
  `${PUBLIC}/favicon.ico`,
  ico([16, 32, 48].map((size) => ({ size, data: renderPng('icon-maskable.svg', size) }))),
);
copyFileSync(`${SOURCES}/icon-maskable.svg`, `${PUBLIC}/favicon.svg`);
written.push(`${PUBLIC}/favicon.ico`, `${PUBLIC}/favicon.svg`);

console.log(`Rendered ${written.length} icon files:\n${written.join('\n')}`);
