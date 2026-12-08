/**
 * Лабораторный замер Web Vitals.
 * Запуск: node scripts/vitals.mjs
 *          VITALS_URL=http://localhost:4321 node scripts/vitals.mjs  (локальный прод-билд)
 *
 * Методология:
 *  - headless Chrome (v158, тот же движок, что и у читателей);
 *  - desktop: 1280x800, без троттлинга;
 *  - mobile: эмуляция Moto G Power (гайдлайн Lighthouse), 4x CPU throttle,
 *    Fast 3G - средний смартфон на мобильном интернете;
 *  - на каждую конфигурацию N прогонов, FCP/LCP/CLS берутся из
 *    PerformanceObserver (buffered), TTFB - из navigation timing;
 *  - в отчёт идёт медиана прогонов.
 */
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';

const TARGET_URL = process.env.VITALS_URL || 'https://twithor.com/';
const RUNS = 3;
// Для удалённого хоста: Chrome с DoH обрывает соединение - пинаем A-запись напрямую
const HOST_RESOLVER = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(TARGET_URL)
  ? []
  : [
      `--host-resolver-rules=MAP ${new URL(TARGET_URL).host} ${await (async () => {
        const dns = await import('node:dns/promises');
        const records = await dns.resolve4(new URL(TARGET_URL).host);
        return records[0];
      })()}`,
    ];

const collect = async (browser, mobile) => {
  const page = await browser.newPage();
  // headless-UA режут на edge: подменяем на обычный Chrome
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36',
  );
  if (mobile) {
    // Lighthouse "Moto G Power" reference device
    await page.emulate({
      userAgent:
        'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36',
      viewport: { width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true },
    });
    const client = await page.createCDPSession();
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8, // Fast 3G
      uploadThroughput: (750 * 1024) / 8,
    });
  }

  // соединение с edge иногда сбрасывается - ретраим навигацию свежей вкладкой
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
      break;
    } catch (err) {
      console.log(`  attempt ${attempt} failed: ${(err && err.message) || err}`.slice(0, 90));
      if (attempt >= 4) throw err;
      await page.close().catch(() => {});
      await new Promise((r) => setTimeout(r, 1500));
      return collect(browser, mobile);
    }
  }
  await page.evaluate(() => {
    window.__v = { paint: [], lcp: [], cls: 0 };
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => window.__v.paint.push({ name: e.name, t: e.startTime })),
    ).observe({ type: 'paint', buffered: true });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        window.__v.lcp.push(e.startTime); // LCP кандидаты, финальный = последний
      }),
    ).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        if (!e.hadRecentInput) window.__v.cls += e.value;
      }),
    ).observe({ type: 'layout-shift', buffered: true });
  });
  // даём странице устаканиться: шрифты, картинки, LCP-кандидаты
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 2500));
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = window.__v.paint.find((e) => e.name === 'first-contentful-paint');
    const lcp = window.__v.lcp.length ? Math.max(...window.__v.lcp) : null;
    return {
      ttfb: Math.round(nav.responseStart - nav.requestStart),
      fcp: fcp ? Math.round(fcp.t) : null,
      lcp: lcp === null ? null : Math.round(lcp),
      cls: Math.round(window.__v.cls * 1000) / 1000,
      transferredKb:
        Math.round(
          performance
            .getEntriesByType('resource')
            .concat([nav])
            .reduce((s, r) => s + (r.transferSize || 0), 0) / 1024,
        ) || null,
    };
  });
};

const median = (nums) => {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

const runSet = async (mobile) => {
  const browser = await puppeteer.launch({ args: HOST_RESOLVER });
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    runs.push(await collect(browser, mobile));
  }
  await browser.close();
  return {
    ttfb: median(runs.map((r) => r.ttfb)),
    fcp: median(runs.map((r) => r.fcp)),
    lcp: median(runs.map((r) => r.lcp)),
    cls: median(runs.map((r) => r.cls)),
    transferredKb: median(runs.map((r) => r.transferredKb)),
    runs,
  };
};

const desktop = await runSet(false);
const mobile = await runSet(true);

const fmt = (v, unit) => (v === null ? 'n/a' : `${v}${unit}`);
console.log('=== DESKTOP (1280x800, no throttle) ===');
console.log(`TTFB ${fmt(desktop.ttfb, 'ms')} | FCP ${fmt(desktop.fcp, 'ms')} | LCP ${fmt(desktop.lcp, 'ms')} | CLS ${fmt(desktop.cls, '')} | transfer ${fmt(desktop.transferredKb, ' KB')}`);
console.log('=== MOBILE (Moto G Power ref, 4x CPU, Fast 3G) ===');
console.log(`TTFB ${fmt(mobile.ttfb, 'ms')} | FCP ${fmt(mobile.fcp, 'ms')} | LCP ${fmt(mobile.lcp, 'ms')} | CLS ${fmt(mobile.cls, '')} | transfer ${fmt(mobile.transferredKb, ' KB')}`);
console.log('--- raw runs ---');
console.log(JSON.stringify({ desktop: desktop.runs, mobile: mobile.runs }, null, 2));

const outPath = path.resolve('docs/vitals-measured.json');
fs.writeFileSync(outPath, JSON.stringify({ measuredAt: new Date().toISOString(), url: TARGET_URL, desktop, mobile }, null, 2));
console.log(`saved -> ${outPath}`);
