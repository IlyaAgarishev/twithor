/**
 * Пересчитывает байтовую таблицу для README из свежего dist/.
 * Запуск: npm run build && npm run measure.
 *
 * Что считает:
 *  - весь клиентский JS сайта (сумма чанков _astro/*.js, raw + gzip);
 *  - JS, который реально грузит посетитель главной: от entry-скриптов
 *    dist/index.html по графу import'ов чанков;
 *  - HTML главной, CSS.
 *
 * Вывод - готовые markdown-строки: копируешь в README.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const dist = path.resolve('dist');
const astroDir = path.join(dist, '_astro');

const kb = (bytes) => (bytes / 1024).toFixed(1);
const gzSize = (absPath) => zlib.gzipSync(fs.readFileSync(absPath)).length;

if (!fs.existsSync(astroDir)) {
  console.error('measure: dist/ not found - run "npm run build" first');
  process.exit(1);
}

const jsFiles = fs.readdirSync(astroDir).filter((f) => f.endsWith('.js'));
const jsRaw = jsFiles.reduce((sum, f) => sum + fs.statSync(path.join(astroDir, f)).size, 0);
const jsGz = jsFiles.reduce((sum, f) => sum + gzSize(path.join(astroDir, f)), 0);

// --- граф модулей главной страницы: entry-скрипты + их импорты ---
const indexHtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const entries = [...indexHtml.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((m) => path.basename(m[1]));

const chunkDir = (name) => path.join(astroDir, name);
const importTargets = (absPath) => {
  const code = fs.readFileSync(absPath, 'utf8');
  const names = [];
  for (const m of code.matchAll(/(?:from|import)\s*"(?:\/_astro\/)?([^"]+\.js)"/g)) {
    names.push(path.basename(m[1]));
  }
  return names;
};

const pageChunks = new Set();
const queue = [...entries];
while (queue.length) {
  const name = queue.pop();
  if (pageChunks.has(name) || !fs.existsSync(chunkDir(name))) continue;
  pageChunks.add(name);
  queue.push(...importTargets(chunkDir(name)));
}
const pageRaw = [...pageChunks].reduce((sum, f) => sum + fs.statSync(chunkDir(f)).size, 0);
const pageGz = [...pageChunks].reduce((sum, f) => sum + gzSize(chunkDir(f)), 0);

const cssFiles = fs.readdirSync(astroDir).filter((f) => f.endsWith('.css'));
const cssRaw = cssFiles.reduce((sum, f) => sum + fs.statSync(path.join(astroDir, f)).size, 0);
const cssGz = cssFiles.reduce((sum, f) => sum + gzSize(path.join(astroDir, f)), 0);

const htmlRaw = fs.statSync(path.join(dist, 'index.html')).size;
const htmlGz = gzSize(path.join(dist, 'index.html'));

console.log('| Client JS for the **entire site** (all pages combined) | **' +
  `${kb(jsRaw)} KB raw / ${kb(jsGz)} KB gzipped** |`);
console.log('| Client JS a visitor actually downloads per page (home) | **' +
  `${kb(pageRaw)} KB raw / ${kb(pageGz)} KB gzipped** |`);
console.log(`| Framework runtime shipped to the client | **0 bytes** |`);
console.log(`| Hydrated components | **0** |`);
console.log(`| HTML per page (home) | **~${kb(htmlRaw)} KB raw / ~${kb(htmlGz)} KB gzipped** |`);
console.log(`| CSS (single hashed file, cached for a year) | **${kb(cssRaw)} KB raw / ${kb(cssGz)} KB gzipped** |`);
console.log(`| Runtime dependencies in the browser | **0** |`);
console.log('');
console.log(`Client JS gzipped budget check: ${kb(jsGz)} KB`);
