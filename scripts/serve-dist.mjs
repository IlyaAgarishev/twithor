/**
 * Мини-сервер раздачи dist/ с ПРОДОВЫМИ заголовками кэширования.
 *
 * Зачем: `astro preview` шлёт Cache-Control: no-cache на всё, а на реальном
 * хостинге статика с хэшем в имени отдаётся с max-age=31536000, immutable —
 * и повторный визит не пере запрашивает ассеты вовсе. Снимать Network-waterfall
 * «второго визита» с preview нельзя: картина будет ложной.
 *
 * Заголовки повторяют то, что делает прод:
 *  - /_astro/* (хэш в имени)  → public, max-age=31536000, immutable
 *  - HTML и всё остальное     → no-cache (браузер сверяет ETag → 304)
 *
 * Запуск: node scripts/serve-dist.mjs [порт]   (по умолчанию 4331)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST = path.resolve('dist');
const PORT = Number(process.argv[2]) || 4331;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

const etag = (abs) => {
  const s = fs.statSync(abs);
  return `"${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}"`;
};

http
  .createServer((req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let abs = path.join(DIST, p);
      // каталог → index.html; несуществующее без расширения → нет 404-фолбэка,
      // waterfall снимаем только по реальным путям
      if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) abs = path.join(abs, 'index.html');
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
        res.writeHead(404).end('not found');
        return;
      }

      const immutable = p.startsWith('/_astro/');
      const headers = {
        'Content-Type': MIME[path.extname(abs).toLowerCase()] ?? 'application/octet-stream',
        ETag: etag(abs),
        'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
      };

      // текстовые форматы сжимаем gzip'ом, как это делает прод/CDN
      const acceptsGzip = (req.headers['accept-encoding'] ?? '').includes('gzip');
      let body = null;
      if (acceptsGzip && /^text\/|application\/(json|xml|manifest)/.test(headers['Content-Type'])) {
        headers['Content-Encoding'] = 'gzip';
        // ETag считаем по несжатому файлу (weak-вариант), прод ведёт себя похожим образом
        headers.ETag = 'W/' + headers.ETag;
        body = zlib.gzipSync(fs.readFileSync(abs));
      }

      // If-None-Match → 304 без тела (как в проде)
      if (req.headers['if-none-match'] === headers.ETag) {
        res.writeHead(304, headers);
        res.end();
        return;
      }
      if (body !== null) {
        headers['Content-Length'] = body.length;
        res.writeHead(200, headers);
        res.end(body);
        return;
      }
      res.writeHead(200, headers);
      fs.createReadStream(abs).pipe(res);
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  })
  .listen(PORT, () => console.log(`dist served with prod cache headers -> http://localhost:${PORT}/`));
