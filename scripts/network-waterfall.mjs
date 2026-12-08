/**
 * Реальный Network-waterfall страницы: снимает трейс загрузки через CDP
 * и рендерит его в PNG в духе Chrome DevTools (тёмная панель, цвет баров
 * по типу ресурса, отметки DOMContentLoaded / Load).
 *
 * Запуск:
 *   node scripts/network-waterfall.mjs <url> <out.png> [--repeat]
 *   node scripts/network-waterfall.mjs http://localhost:4330/post/why-twithor-is-so-fast/ src/assets/media/network-waterfall.png
 *
 * --repeat — второй заход с тёплым кэшем (дисковый кэш браузера включён,
 * по умолчанию он отключён, чтобы показать первый визит «как есть»).
 *
 * Данные настоящие: время старта/конца каждого запроса и размер на проводе
 * (encodedDataLength) берутся из событий Network.*; картинка — только рендер.
 */
import puppeteer from 'puppeteer';
import path from 'node:path';

const [url, out = 'docs/png/network-waterfall.png', ...flags] = process.argv.slice(2);
if (!url) {
  console.error('usage: node scripts/network-waterfall.mjs <url> [out.png] [--repeat]');
  process.exit(1);
}
const warmCache = flags.includes('--repeat');

const browser = await puppeteer.launch();
const page = await browser.newPage();
await page.setViewport({ width: 1480, height: 900, deviceScaleFactor: 2 });

const cdp = await page.createCDPSession();
await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: !warmCache });

/** requestId → { url, type, start, size, end, priority } */
const reqs = new Map();
let dclTs = null;
let loadTs = null;

cdp.on('Network.requestWillBeSent', (e) => {
  reqs.set(e.requestId, {
    url: e.documentURL && e.documentURL !== e.request.url ? e.request.url : e.request.url,
    type: 'other',
    start: e.timestamp,
    end: null,
    size: 0,
    fromCache: false,
  });
});
cdp.on('Network.responseReceived', (e) => {
  const r = reqs.get(e.requestId);
  if (r) r.type = (e.type ?? 'other').toLowerCase();
});
cdp.on('Network.loadingFinished', (e) => {
  const r = reqs.get(e.requestId);
  if (!r) return;
  r.end = e.timestamp;
  r.size = e.encodedDataLength ?? 0;
});
cdp.on('Network.loadingFailed', (e) => {
  const r = reqs.get(e.requestId);
  if (r && r.end === null) r.end = r.start; // битый запрос — нулевой бар
});

cdp.on('Page.domContentEventFired', (e) => (dclTs = e.timestamp));
cdp.on('Page.loadEventFired', (e) => (loadTs = e.timestamp));

await cdp.send('Page.enable');
// --repeat: первый заход только греет дисковый кэш, снимаем второй
if (warmCache) {
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 });
  reqs.clear();
  dclTs = null;
  loadTs = null;
}
const started = Date.now();
await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 });
await page.evaluateHandle('document.fonts.ready');
await new Promise((r) => setTimeout(r, 1500));
const navTiming = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  return {
    dcl: Math.round(nav.domContentLoadedEventEnd),
    load: Math.round(nav.loadEventEnd),
    transferKb: Math.round(
      performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), 0) / 1024,
    ),
  };
});
console.log(`captured in ${Date.now() - started}ms:`, JSON.stringify(navTiming));
if (process.env.WF_DEBUG) {
  console.table(
    [...reqs.values()]
      .filter((r) => r.end !== null)
      .map((r) => ({ name: r.url.split('/').pop(), type: r.type, bytes: Math.round(r.size) })),
  );
}

// --- подготовка данных ---
const rows = [...reqs.values()]
  .filter((r) => r.end !== null && !r.url.startsWith('data:') && r.size > 0)
  .map((r) => ({ ...r }))
  .sort((a, b) => a.start - b.start);
const t0 = Math.min(...rows.map((r) => r.start));
const rel = (ts) => Math.round((ts - t0) * 1000);
for (const r of rows) {
  r.startMs = rel(r.start);
  r.endMs = r.end ? rel(r.end) : r.startMs;
}
const totalMs = Math.max(...rows.map((r) => r.endMs), rel(loadTs ?? dclTs ?? 0)) || 1;
const totalKb = rows.reduce((s, r) => s + r.size, 0) / 1024;
const short = (u) => {
  try {
    const { pathname, host } = new URL(u);
    const parts = pathname.split('/').filter(Boolean);
    const file = parts.length ? parts[parts.length - 1] : '/';
    // свой хост не показываем — в DevTools имя и так относительное
    const own = host.startsWith('[') || /^(localhost|127\.)/.test(host);
    if (!own) return host + '/' + file;
    return file.length > 34 ? file.slice(0, 32) + '…' : file;
  } catch {
    return u.slice(0, 40);
  }
};

const TYPE_COLOR = {
  document: '#4c8bf5',
  stylesheet: '#3ecf8e',
  script: '#f5a623',
  font: '#a06bff',
  image: '#e65c9c',
  media: '#26c6da',
  fetch: '#8aa2b3',
  other: '#6b7f8e',
};

const fmtMs = (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`);
const fmtSize = (v) => (v >= 1024 ? `${(v / 1024).toFixed(1)} KB` : `${Math.round(v)} B`);

const mark = (ts, label, color) => {
  if (ts === null) return '';
  const left = (rel(ts) / totalMs) * 100;
  // у правого края подпись разворачиваем влево, чтобы не резалась панелью
  const shift = left > 92 ? 'translateX(-100%)' : 'translateX(-50%)';
  return `<div class="mark" style="left:${left}%" title="${label}">
    <em style="background:${color}"></em><span style="transform:${shift}">${label}</span></div>`;
};

const body = rows
  .map((r) => {
    const left = (r.startMs / totalMs) * 100;
    const width = Math.max(0.35, ((r.endMs - r.startMs) / totalMs) * 100);
    const color = TYPE_COLOR[r.type] ?? TYPE_COLOR.other;
    return `<div class="row">
      <div class="name" title="${r.url}">${short(r.url)}</div>
      <div class="type"><span class="dot" style="background:${color}"></span>${r.type}</div>
      <div class="size">${fmtSize(r.size)}</div>
      <div class="bar-area"><div class="bar" style="left:${left}%;width:${width}%;background:${color}"></div></div>
      <div class="time">${fmtMs(r.endMs - r.startMs)}</div>
    </div>`;
  })
  .join('\n');

const fontUrl =
  'file:///' +
  path
    .resolve('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2')
    .replace(/\\/g, '/');

const html = `<!doctype html><meta charset="utf8"><style>
  @font-face {
    font-family: 'JBMono';
    src: local('JetBrains Mono'), url('${fontUrl}') format('woff2');
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #1a1f26; font: 12px/1.4 'JBMono', ui-monospace, Consolas, monospace; }
  .panel { width: 1280px; background: #21262d; border-radius: 10px; overflow: hidden;
           border: 1px solid #30363d; box-shadow: 0 10px 40px rgb(0 0 0 / 45%); }
  .head { display: flex; align-items: center; gap: 10px; padding: 10px 14px;
          background: #1a1f26; border-bottom: 1px solid #30363d; color: #adbac7; }
  .head .title { font-weight: 700; font-size: 12px; letter-spacing: .4px; }
  .head .url { color: #5c6b78; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 46%; }
  .totals { margin-left: auto; color: #3ecf8e; white-space: nowrap; }
  .row, .grid.head-row { display: grid; grid-template-columns: 310px 100px 84px 1fr 74px; }
  .grid.head-row { border-bottom: 1px solid #30363d; color: #5c6b78; font-size: 10px;
                   text-transform: uppercase; letter-spacing: .6px; }
  .grid.head-row > div, .row > div { padding: 6px 10px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .row { border-bottom: 1px solid #262b31; color: #c5d1de; }
  .row:nth-child(odd) { background: #1e232a; }
  .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 6px; }
  .bar-area { position: relative; height: 16px; }
  .bar { position: absolute; top: 3px; height: 10px; border-radius: 2px; min-width: 3px; }
  .timeline { position: relative; height: 26px; border-top: 1px solid #30363d; background: #1a1f26; }
  .timeline .tick { position: absolute; top: 4px; font-size: 9px; color: #5c6b78; transform: translateX(-50%); }
  .timeline .tickline { position: absolute; top: 18px; height: 6px; width: 1px; background: #30363d; }
  .mark { position: absolute; top: 0; bottom: 0; border-left: 1px dashed #f5a623; }
  .mark em { position: absolute; top: 3px; left: -2px; width: 3px; height: 3px; }
  .mark span { position: absolute; top: 3px; left: 4px; font-size: 9px; color: #f5a623; white-space: nowrap; }
  .marks { position: absolute; inset: 0; }
</style>
<div class="panel">
  <div class="head">
    <span class="title">NETWORK</span>
    <span class="url">${url.replace(/\/$/, '')}</span>
    <span class="totals">${rows.length} requests · ${fmtSize(totalKb * 1024)} transferred · DCL ${fmtMs(navTiming.dcl)} · Load ${fmtMs(navTiming.load)}</span>
  </div>
  <div class="grid head-row"><div>Name</div><div>Type</div><div>Size</div><div>Waterfall</div><div>Time</div></div>
  <div class="grid">${body}</div>
  <div class="timeline">
    ${Array.from({ length: 6 }, (_, i) => {
      const frac = i / 5;
      const left = frac * 100;
      const t = totalMs * frac;
      return `<div class="tick" style="left:${left}%">${fmtMs(t)}</div><div class="tickline" style="left:${left}%"></div>`;
    }).join('')}
    <div class="marks">
      ${mark(dclTs, 'DCL', '#f5a623')}
      ${mark(loadTs, 'Load', '#3ecf8e')}
    </div>
  </div>
</div>`;

import fs from 'node:fs';
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const htmlPath = out.replace(/\.\w+$/, '.html');
fs.writeFileSync(htmlPath, html);

// скриншот панели → PNG (как в shot-cards: file:// + elementHandle)
const shot = await browser.newPage();
await shot.setViewport({ width: 1320, height: 260 + rows.length * 28, deviceScaleFactor: 2 });
await shot.goto('file:///' + path.resolve(htmlPath).replace(/\\/g, '/'), { waitUntil: 'networkidle0' });
const panel = await shot.$('.panel');
await panel.screenshot({ path: out });
console.log(`saved -> ${out} (${rows.length} requests, ${fmtSize(totalKb * 1024)})`);
await browser.close();
