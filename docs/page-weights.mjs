// Разовый расчёт: вес каждой страницы dist (HTML gz + JS gz по графу импортов)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const gz = (buf) => zlib.gzipSync(buf).length;
const astroDir = path.resolve('dist/_astro');

function pageJs(htmlFile) {
  const html = fs.readFileSync(htmlFile);
  const src = html.toString('utf8');
  const entries = [...src.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((m) => path.basename(m[1]));
  const seen = new Set();
  let raw = 0;
  let g = 0;
  const queue = [...entries];
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    const f = path.join(astroDir, name);
    if (!fs.existsSync(f)) continue;
    seen.add(name);
    const buf = fs.readFileSync(f);
    raw += buf.length;
    g += gz(buf);
    for (const m of buf.toString('utf8').matchAll(/(?:from|import)\s*"(?:\/_astro\/)?([^"]+\.js)"/g))
      queue.push(path.basename(m[1]));
  }
  return { files: seen.size, raw, gz: g, htmlGz: gz(html), htmlRaw: html.length };
}

const pages = [];
const walk = (dir) => {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f === 'index.html') pages.push(p);
  }
};
walk('dist');
walk('dist/post');

const rows = pages
  .map((p) => ({ p: p.replace(/^dist/, '').replace(/[\\/]index\.html$/, '/') || '/', ...pageJs(p) }))
  .sort((a, b) => a.htmlGz + a.gz - (b.htmlGz + b.gz));

for (const r of rows) {
  console.log(
    `${r.p.padEnd(22)} HTML ${((r.htmlRaw / 1024).toFixed(1)).padStart(6)} raw / ${((r.htmlGz / 1024).toFixed(1)).padStart(5)} gz  |  JS ${r.files.toString().padStart(2)} файлов ${((r.raw / 1024).toFixed(1)).padStart(5)} raw / ${((r.gz / 1024).toFixed(1)).padStart(4)} gz  |  html+js gz = ${(((r.htmlGz + r.gz) / 1024).toFixed(1)).padStart(5)} KB`,
  );
}
