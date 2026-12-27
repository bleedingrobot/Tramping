// Draws everything on the treasure map onto one picture, public/art/treasure.webp, and writes down where each drawing is in src/data/treasure.json.
//   npm i --no-save playwright && node scripts/art/treasure/draw.mjs     (needs Chromium)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DEFS, land } from './land.mjs';
import { rose } from './rose.mjs';
import { sea } from './sea.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../../', import.meta.url), WIDE = 2048;
const MANY = { mountain: 10, snowy: 5, volcano: 2, hill: 5, trees: 8, tussock: 3, sheep: 3, waves: 4 };
const boxes = {}, parts = [];
let x = 0, y = 0;
function put(kind, w, h, inside, view = `0 0 ${w} ${h}`) {
  if (x + w > WIDE) { x = 0; y += h; }
  parts.push(`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${view}">${inside}</svg>`);
  (boxes[kind] ??= []).push([x, y, w, h]);
  x += w;
}
for (const [kind, n] of Object.entries(MANY)) for (let i = 0; i < n; i++) put(kind, 256, 192, land[kind](i));
x = 0; y += 192;
for (const kind of ['monster', 'whale', 'ship']) for (const d of sea[kind]) put(kind, 384, 288, d());
x = 0; y += 288;
put('rose', 512, 512, rose());
if (y + 512 > WIDE) throw new Error('The picture is full');

const font = readFileSync(new URL('node_modules/@fontsource/fondamento/files/fondamento-latin-400-normal.woff2', root)).toString('base64');
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: WIDE, height: WIDE } });
await page.setContent(`<style>@font-face{font-family:Fondamento;src:url(data:font/woff2;base64,${font})}body{margin:0}</style><svg id="all" xmlns="http://www.w3.org/2000/svg" width="${WIDE}" height="${WIDE}">${DEFS}${parts.join('')}</svg>`);
await page.evaluate(() => document.fonts.load('20px Fondamento'));
const png = await page.screenshot({ omitBackground: true });
const webp = await page.evaluate(async (b64) => {
  const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), c = document.createElement('canvas');
  c.width = c.height = img.width; c.getContext('2d').drawImage(img, 0, 0);
  return c.toDataURL('image/webp', 0.9).split(',')[1];
}, png.toString('base64'));
await browser.close();
writeFileSync(new URL('public/art/treasure.webp', root), Buffer.from(webp, 'base64'));
writeFileSync(new URL('src/data/treasure.json', root), `${JSON.stringify({ size: WIDE, boxes })}\n`);
