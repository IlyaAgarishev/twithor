/**
 * Скриншотит каждую карточку из docs/html/ и кладёт PNG в docs/png/.
 * Запуск: node scripts/shot-cards.mjs
 * Файл docs/html/foo.html → docs/png/foo.png (deviceScaleFactor 2).
 */
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';

const HTML_DIR = path.resolve('docs/html');
const PNG_DIR = path.resolve('docs/png');
fs.mkdirSync(PNG_DIR, { recursive: true });

// Без аргументов - все карточки; с аргументами - только перечисленные:
//   node scripts/shot-cards.mjs seo testing machine
const only = process.argv.slice(2);
const files = fs
  .readdirSync(HTML_DIR)
  .filter((f) => f.endsWith('.html'))
  .filter((f) => !only.length || only.includes(f.replace(/\.html$/, '')));

const browser = await puppeteer.launch();
const page = await browser.newPage();
await page.setViewport({ width: 1480, height: 900, deviceScaleFactor: 2 });

for (const file of files) {
  const url = 'file:///' + path.join(HTML_DIR, file).replace(/\\/g, '/');
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluateHandle('document.fonts.ready');

  const rect = await page.evaluate(() => {
    const el = document.querySelector('.card, .poster, .frame');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      x: r.x,
      y: r.y + window.scrollY,
      w: r.width,
      h: r.height,
      styled: cs.borderTopWidth !== '0px',
    };
  });

  if (!rect) {
    console.error(file, '-> no .card/.poster found!');
    process.exit(1);
  }

  // запас под тень (10px вправо/вниз) + рамка фона
  const M = 24;
  const clip = {
    x: Math.max(0, rect.x - M),
    y: Math.max(0, rect.y - M),
    width: rect.w + M * 2 + 12,
    height: rect.h + M * 2 + 12,
  };

  const out = path.join(PNG_DIR, file.replace(/\.html$/, '.png'));
  await page.screenshot({ path: out, clip });
  console.log(
    file.replace('.html', ''),
    rect.styled ? 'styled ✓' : 'UNSTYLED ✗',
    `${Math.round(rect.w)}x${Math.round(rect.h)} css ->`,
    `${Math.round(clip.width * 2)}x${Math.round(clip.height * 2)} px`,
  );
}

await browser.close();
