/**
 * Home-screen icons: the official horse (public/ponyxG_full.svg) stacked over
 * the scoreboard-LED "pxG" letters (same cells as components/ui/brand-mark.tsx).
 * Run `node scripts/app-icons.mjs` after changing the artwork; it writes
 * public/apple-touch-icon.png, icon-192.png, icon-512.png and icon-maskable-512.png.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

const logo = fs.readFileSync(path.join(PUBLIC, 'ponyxG_full.svg'), 'utf8');
const horse = [...logo.matchAll(/<path fill="#(4FF5F7|198081)" d="([^"]+)"\/>/g)]
    // A thin stroke keeps the neon lines visible at 60pt.
    .map(([, color, d]) => `<path fill="#${color}" stroke="#${color}" stroke-width="${color === '4FF5F7' ? 1.6 : 0}" d="${d}"/>`)
    .join('');
if (!horse) throw new Error('No horse paths found in ponyxG_full.svg');

// [column, row] LED cells.
const CELLS = [
    [0, 0], [1, 0], [0, 1], [2, 1], [0, 2], [2, 2], [0, 3], [1, 3], [0, 4], // p
    [4, 0], [6, 0], [5, 1], [5, 2], [4, 3], [6, 3], // x
    [8, -1], [9, -1], [10, -1], [8, 0], [8, 1], [10, 1], [8, 2], [10, 2], [8, 3], [9, 3], // G
];
const PITCH = 35;
const CELL = 31;
const letters = CELLS.map(([c, r]) => {
    const x = 256 + (c - 5) * PITCH - CELL / 2;
    const y = 312 + r * PITCH - CELL / 2;
    return `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="5" fill="#F5F7FA" stroke="#0F9EA0" stroke-width="3.6"/>`;
}).join('');

/** `scale` shrinks the artwork for maskable icons, whose outer 10% may be cropped. */
const icon = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><radialGradient id="bg"><stop offset="0" stop-color="#0D2229"/><stop offset="1" stop-color="#05070B"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#bg)"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
<g transform="translate(256 154) scale(1.32) translate(-130 -87)">${horse}</g>${letters}</g></svg>`;

for (const [file, size, scale] of [
    ['apple-touch-icon.png', 180, 1],
    ['icon-192.png', 192, 1],
    ['icon-512.png', 512, 1],
    ['icon-maskable-512.png', 512, 0.78],
]) {
    // Opaque: iOS paints transparent pixels black and rounds the corners itself.
    await sharp(Buffer.from(icon(scale))).resize(size, size).removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(PUBLIC, file));
}
