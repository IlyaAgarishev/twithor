/**
 * Генератор OG-картинок (npm run og). Ручной — НЕ вшит в build/predev.
 *
 * Как работает: поднимает astro dev на отдельном порту, открывает шаблоны
 * /og/ и /og-post/ в headless-Chromium (puppeteer) и скриншотит карточки
 * ровно 1200×630. WYSIWYG: картинка = то, что видно на шаблоне.
 *
 * Что кладёт в src/assets/og/:
 *   default.jpg   — скриншот /og/ (дефолтная карточка сайта);
 *   <slug>.jpg    — скриншот /og-post/ с заголовком поста для каждого
 *                   опубликованного поста. Заголовок: og_img_title из
 *                   frontmatter, иначе title поста.
 *
 * Существующие файлы НЕ перезаписываются (руками сделанное всегда выигрывает).
 * Полная регенерация: npm run og -- --force.
 *
 * Первый запуск качает Chromium (puppeteer сам) — это разово и долго.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { load as yamlLoad } from 'js-yaml';
import puppeteer from 'puppeteer';

const PORT = 4399;
const BASE = `http://localhost:${PORT}`;
const POSTS_DIR = path.join('src', 'content', 'posts');
const OG_DIR = path.join('src', 'assets', 'og');
const FORCE = process.argv.includes('--force');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Frontmatter поста: нарезаем по ограничителям --- и парсим yaml. */
function readPostData(file) {
  const raw = readFileSync(file, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  try {
    return yamlLoad(match[1]);
  } catch (error) {
    console.warn(`  ! не распарсился frontmatter: ${path.basename(file)} (${error.message})`);
    return null;
  }
}

/** Ждём, пока dev-сервер ответит. */
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/og/`);
      if (res.ok) return;
    } catch {
      /* сервер ещё поднимается */
    }
    await sleep(1000);
  }
  throw new Error('astro dev не поднялся за 60 секунд');
}

/** Скриншот карточки .og-card с шаблонной страницы. */
async function shoot(browser, url, outFile) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630 });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 });
  // Ждём шрифты и картинки — иначе скриншот с системным фолбэком
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) =>
        img.complete ? Promise.resolve() : new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        }),
      ),
    );
  });
  const card = await page.$('.og-card');
  if (!card) throw new Error(`не нашли .og-card на ${url}`);
  await card.screenshot({ path: outFile, type: 'jpeg', quality: 92 });
  await page.close();
  console.log(`  + ${outFile}`);
}

async function main() {
  mkdirSync(OG_DIR, { recursive: true });

  // Очередь работы: дефолтная карточка + опубликованные посты
  const jobs = [];
  if (FORCE || !existsSync(path.join(OG_DIR, 'default.jpg'))) {
    jobs.push({ url: `${BASE}/og/`, out: path.join(OG_DIR, 'default.jpg') });
  }

  for (const file of readdirSync(POSTS_DIR)) {
    if (!file.endsWith('.mdx')) continue;
    const data = readPostData(path.join(POSTS_DIR, file));
    if (!data || data.draft) continue; // черновики на прод не попадают — og не нужен
    const slug = path.basename(file, '.mdx');
    const out = path.join(OG_DIR, `${slug}.jpg`);
    if (!FORCE && existsSync(out)) continue;
    const title = data.og_img_title ?? data.title;
    jobs.push({ url: `${BASE}/og-post/?title=${encodeURIComponent(title)}`, out });
  }

  if (!jobs.length) {
    console.log('Нечего генерить: все og-картинки на месте. Полная регенерация — npm run og -- --force');
    return;
  }

  console.log(`Генерю ${jobs.length} og-картинок (порт ${PORT})...`);

  // Свой dev-сервер: шаблоны существуют только в dev
  const server = spawn('npm', ['run', 'dev', '--', '--port', String(PORT), '--strictPort'], {
    shell: true,
    stdio: 'ignore',
  });

  let browser;
  try {
    await waitForServer();
    browser = await puppeteer.launch();
    for (const job of jobs) {
      await shoot(browser, job.url, job.out);
    }
    console.log('Готово.');
  } finally {
    if (browser) await browser.close();
    // Windows: убиваем дерево процессов (npm -> node -> astro)
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { shell: true });
    } else {
      server.kill('SIGTERM');
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
