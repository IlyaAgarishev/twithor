/**
 * Dev-only админ-API: правка текста статей прямо со страницы поста.
 *
 * Подключается в astro.config.mjs как Vite-плагин с apply: 'serve' —
 * живёт ТОЛЬКО пока крутится `astro dev` (4321 EN / 4322 RU). В prod-сборку
 * не попадает вообще: configureServer не вызывается, роутов не существует.
 *
 * Правит MDX-файлы коллекции спайсингом по строкам (соседний текст файла не
 * переставляется байт-в-байт): EN-сервер — src/content/posts, RU-сервер —
 * src/content/posts-ru (выбор по PUBLIC_LANG, как в astro.config).
 *
 * Безопасность: dev-сервер запущен с --host (виден в локальную сеть), поэтому
 * middleware отвечает только на запросы с 127.0.0.1/::1, остальным — 403.
 *
 * Роуты:
 *   GET  /api/admin/blocks?slug=...  — блоки тела статьи (kind + raw исходник
 *                            + name — «человеческое» имя медиа/анимации для
 *                            кнопки копирования) + meta {title, lead}
 *   POST /api/admin/save   {slug,i,text,expect} — заменить блок i (expect —
 *                            исходник блока на момент GET, защита от гонки)
 *   POST /api/admin/delete {slug,i,expect}      — удалить блок i
 *   POST /api/admin/add    {slug,after,text}    — вставить блок после after (-1 — в начало тела)
 *   POST /api/admin/meta   {slug,field,text,expect} — заменить title или lead
 *                            в frontmatter (field: 'title' | 'lead')
 *   POST /api/admin/draft  {slug,expect}        — переключить draft в frontmatter
 *                            (expect — текущее значение boolean, защита от гонки)
 *   POST /api/admin/trend  {slug,expect}        — переключить trend (блок «В тренде»,
 *                            максимум 3 поста; expect — текущее значение, как у draft)
 *
 * Статья = frontmatter + «пролог» (import/export — не трогаем) + контент-блоки.
 * Блок — кусок исходника между пустыми строками; заголовок и fence-код
 * выделяются в отдельный блок даже без пустой строки вокруг.
 */
import fs from 'node:fs';
import path from 'node:path';

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/i;
const MAX_BODY = 1024 * 1024; // 1 MB на POST-тело хватит с запасом

/** Список «редактируемых» kind — остальное (prolog/hidden) не отдаём клиенту. */
const BINDABLE = new Set(['p', 'list', 'quote', 'hr', 'table', 'code', 'jsx']);
// kind вида 'h2'...'h6' — тоже редактируемые, добавим вручную (проверка по префиксу)

function isBindable(kind) {
  return BINDABLE.has(kind) || /^h[1-6]$/.test(kind);
}

/** Запрос строго с локальной машины — dev-сервер торчит в сеть через --host. */
function isLocal(req) {
  const addr = req.socket?.remoteAddress ?? '';
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function send(res, code, data) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > MAX_BODY) reject(new Error('Слишком большое тело запроса'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

/**
 * kind блока по его исходнику (первая непустая строка решает).
 * prolog — import/export в начале файла, hidden — сноски-определения
 * (в DOM их нет: рендер собирает их в отдельный блок внизу статьи).
 */
function classify(raw) {
  const first = (raw.split('\n').find((l) => l.trim() !== '') ?? '').trimStart();
  if (/^(import|export)\s/.test(first)) return 'prolog';
  const heading = first.match(/^(#{1,6})\s/);
  if (heading) return `h${heading[1].length}`;
  if (first.startsWith('<')) return 'jsx';
  if (/^(```|~~~)/.test(first)) return 'code';
  if (/^(-|\*|\+)\s/.test(first) || /^\d+\.\s/.test(first)) return 'list';
  if (first.startsWith('>')) return 'quote';
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(first)) return 'hr';
  if (first.startsWith('|')) return 'table';
  if (first.startsWith('[^')) return 'hidden';
  return 'p';
}

/**
 * Резка тела статьи на блоки: пустая строка = граница, заголовок и открывающий
 * fence тоже начинают новый блок. Внутри fence пустые строки не режут блок.
 * Возвращает [{start, end, raw, kind}] — индексы строк (end не включён).
 */
function splitBlocks(lines) {
  const blocks = [];
  const isBlank = (s) => s.trim() === '';
  const isHeading = (s) => /^#{1,6}\s/.test(s);
  const isFence = (s) => /^\s*(```|~~~)/.test(s);

  let start = null;
  let fence = false;
  for (let i = 0; i <= lines.length; i++) {
    const line = i < lines.length ? lines[i] : null;
    if (start === null) {
      if (line !== null && !isBlank(line)) {
        start = i;
        if (isFence(line)) fence = true; // блок начинается сразу с fence
      }
      continue;
    }
    // Маркер fence (открывающий/закрывающий) всегда принадлежит текущему
    // блоку и сам по себе блок не заканчивает.
    if (line !== null && isFence(line)) {
      fence = !fence;
      continue;
    }
    if (line === null || isBlank(line)) {
      if (fence) continue; // пустая строка внутри кода — часть блока
      blocks.push({ start, end: i });
      start = null;
      continue;
    }
    if (!fence && isHeading(line) && i > start) {
      blocks.push({ start, end: i });
      start = i;
    }
  }
  if (start !== null) blocks.push({ start, end: lines.length });
  return blocks.map((b) => ({
    start: b.start,
    end: b.end,
    raw: lines.slice(b.start, b.end).join('\n'),
    kind: classify(lines.slice(b.start, b.end).join('\n')),
  }));
}

/**
 * Файл → { lines, bodyStart, blocks }.
 * Frontmatter (первая пара ---) пропускается; блоки считаются от первой
 * строки после него. Индексы блоков — абсолютные по всему файлу.
 */
function parsePost(file) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n').map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l));
  let bodyStart = 0;
  if (lines[0]?.trim() === '---') {
    bodyStart = 1;
    while (bodyStart < lines.length && lines[bodyStart].trim() !== '---') bodyStart++;
    if (bodyStart < lines.length) bodyStart++; // сама закрывающая ---
  }
  const blocks = splitBlocks(lines.slice(bodyStart)).map((b) => ({
    ...b,
    start: b.start + bodyStart,
    end: b.end + bodyStart,
  }));
  return { lines, bodyStart, blocks };
}

function writeBack(file, lines) {
  fs.writeFileSync(file, lines.join('\n'), 'utf8');
}

/** Путь к MDX поста. Слаг строго из белого списка символов — без path traversal. */
function postFile(root, slug) {
  if (!SLUG_RE.test(slug ?? '')) return null;
  const dir = process.env.PUBLIC_LANG === 'ru' ? 'src/content/posts-ru' : 'src/content/posts';
  const file = path.join(root, dir, `${slug}.mdx`);
  return fs.existsSync(file) ? file : null;
}

/**
 * Однострочное значение frontmatter в двойных кавычках (YAML-эскейпы).
 * Переносы строк запрещаем — title/lead однострочные по своей природе.
 */
function quoteYaml(value) {
  return '"' + String(value).replace(/\s*\r?\n\s*/g, ' ').replace(/(["\\])/g, '\\$1') + '"';
}

/** Обратное к quoteYaml: снять кавычки у значения из frontmatter. */
function unquoteYaml(raw) {
  const value = raw.trim();
  if (value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/\\(["\\])/g, '$1');
  }
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  return value;
}

/**
 * Строка top-level поля frontmatter (title/lead): идёт с начала строки без
 * отступа — вложенные ключи (snippet и т.п.) отфильтровываются якорем ^.
 */
function findMetaLine(lines, field) {
  if (lines[0]?.trim() !== '---') return null;
  const re = new RegExp(`^${field}:\\s*(.*)$`);
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') return null; // конец frontmatter — поля нет
    const match = lines[i].match(re);
    if (match) return { index: i, value: unquoteYaml(match[1]) };
  }
  return null;
}

/** Текущее значение boolean-поля frontmatter (draft): строки нет = false. */
function findBoolMeta(lines, field) {
  return findMetaLine(lines, field)?.value === 'true';
}

/**
 * Записать boolean-поле frontmatter (draft): есть строка — заменить её,
 * нет — добавить после category (или в самый конец frontmatter).
 */
function setBoolMeta(lines, field, value) {
  const line = findMetaLine(lines, field);
  if (line) {
    lines[line.index] = `${field}: ${value}`;
    return;
  }
  let closing = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      closing = i;
      break;
    }
  }
  if (closing < 0) return; // frontmatter нет — нечего и писать
  const category = lines.slice(1, closing).findIndex((l) => /^category:/.test(l));
  lines.splice(category >= 0 ? category + 2 : closing, 0, `${field}: ${value}`);
}

/** Словарь импортов MDX: имя переменной → путь импорта. */
function collectImports(lines) {
  const imports = new Map();
  for (const line of lines) {
    const m = line.match(/^import\s+(\w+)\s+from\s+['"](.+?)['"]/);
    if (m) imports.set(m[1], m[2]);
  }
  return imports;
}

/** Имя файла из пути импорта без расширения: '.../thor.mp4' → 'thor'. */
function importStem(importPath) {
  const file = importPath.split('/').pop() ?? '';
  return file.replace(/\.\w+$/, '') || null;
}

/**
 * «Человеческое» имя медиа-блока для кнопки «скопировать название».
 * Приоритет: компонент анимации из anims/<slug>/ (имя файла компонента:
 * Pipeline, Weight…) → ассет из импорта (src={thorVideo} → thor) → прямой
 * путь (src="/media/cover.webp" → cover) → внешний url (последний сегмент).
 * Считается только для jsx-блоков: в code-блоках примеры с src= в тексте —
 * там имена были бы ложными.
 */
function blockName(raw, imports) {
  const tag = raw.match(/<([A-Z]\w*)/)?.[1];
  const tagPath = tag ? imports.get(tag) : undefined;
  if (tag && tagPath?.includes('components/anims/')) {
    return importStem(tagPath);
  }
  const assetVar = raw.match(/(?:src|poster)=\{(\w+)\}/)?.[1];
  if (assetVar && imports.has(assetVar)) {
    return importStem(imports.get(assetVar));
  }
  const direct = raw.match(/(?:src|poster)=["']([^"']+)["']/)?.[1];
  if (direct) {
    if (/^https?:/.test(direct)) return direct.split('/').pop() || null;
    return importStem(direct);
  }
  return null;
}

export function adminApi() {
  return {
    name: 'twithor-admin-api',
    apply: 'serve', // только dev-сервер, в build/preview плагин не попадает
    configureServer(server) {
      // vitest тоже поднимает vite в serve-режиме — там API не нужен
      if (process.env.VITEST) return;

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (!url.pathname.startsWith('/api/admin/')) return next();
        if (!isLocal(req)) return send(res, 403, { error: 'Admin API отвечает только на localhost' });
        if (process.env.VITEST) return next();

        try {
          // --- GET: список блоков + meta (title/lead) из frontmatter ---
          if (req.method === 'GET' && url.pathname === '/api/admin/blocks') {
            const file = postFile(server.config.root, url.searchParams.get('slug') ?? '');
            if (!file) return send(res, 404, { error: 'Пост не найден' });
            const { lines, blocks } = parsePost(file);
            const imports = collectImports(lines);
            const out = blocks.map((b, i) => ({
              i,
              kind: b.kind,
              // prolog/hidden клиенту не нужны — raw не отдаём
              raw: isBindable(b.kind) ? b.raw : '',
              // имя для кнопки «скопировать название» — только у медиа-блоков
              name: b.kind === 'jsx' ? blockName(b.raw, imports) : null,
            }));
            const meta = {};
            for (const field of ['title', 'lead']) {
              const line = findMetaLine(lines, field);
              meta[field] = line ? line.value : null;
            }
            // текущие draft/trend — для подписей кнопок-переключателей в админ-баре
            meta.draft = findBoolMeta(lines, 'draft');
            meta.trend = findBoolMeta(lines, 'trend');
            return send(res, 200, { blocks: out, meta });
          }

          // --- POST-роуты ---
          if (req.method === 'POST') {
            const body = JSON.parse((await readBody(req)) || '{}');
            const file = postFile(server.config.root, body.slug);
            if (!file) return send(res, 404, { error: 'Пост не найден' });
            const { lines, bodyStart, blocks } = parsePost(file);

            const write = () => writeBack(file, lines);

            if (url.pathname === '/api/admin/save') {
              const blk = blocks[body.i];
              if (!blk) return send(res, 404, { error: 'Блок не найден' });
              if (blk.raw !== body.expect) {
                return send(res, 409, { error: 'Файл изменился с момента загрузки — обновляю страницу' });
              }
              const insert = String(body.text ?? '').split('\n');
              while (insert.length && insert[insert.length - 1].trim() === '') insert.pop();
              if (insert.length === 0) {
                // «Сохранить» пустоту = удалить блок (с одной соседней пустой строкой)
                deleteBlock(lines, blk);
              } else {
                lines.splice(blk.start, blk.end - blk.start, ...insert);
              }
              write();
              return send(res, 200, { ok: true });
            }

            if (url.pathname === '/api/admin/delete') {
              const blk = blocks[body.i];
              if (!blk) return send(res, 404, { error: 'Блок не найден' });
              if (blk.raw !== body.expect) {
                return send(res, 409, { error: 'Файл изменился с момента загрузки — обновляю страницу' });
              }
              deleteBlock(lines, blk);
              write();
              return send(res, 200, { ok: true });
            }

            if (url.pathname === '/api/admin/add') {
              const insert = String(body.text ?? '').split('\n');
              while (insert.length && insert[insert.length - 1].trim() === '') insert.pop();
              if (insert.length === 0) return send(res, 400, { error: 'Пустой блок' });
              // after === -1 → в начало тела; иначе сразу после блока after
              let pos = bodyStart;
              if (body.after >= 0) {
                const blk = blocks[body.after];
                if (!blk) return send(res, 404, { error: 'Блок не найден' });
                pos = blk.end;
                if (lines[pos]?.trim() === '') pos++; // не плодим двойные пустые строки
              }
              lines.splice(pos, 0, '', ...insert);
              write();
              return send(res, 200, { ok: true });
            }

            if (url.pathname === '/api/admin/meta') {
              // title/lead правятся только эти два поля — остальное вручную в файле
              const field = body.field === 'title' || body.field === 'lead' ? body.field : null;
              if (!field) return send(res, 400, { error: 'field должен быть title или lead' });
              const line = findMetaLine(lines, field);
              if (!line) return send(res, 404, { error: `Поля ${field} нет в frontmatter` });
              if (line.value !== body.expect) {
                return send(res, 409, { error: 'Файл изменился с момента загрузки — обновляю страницу' });
              }
              lines[line.index] = `${field}: ${quoteYaml(String(body.text ?? ''))}`;
              write();
              return send(res, 200, { ok: true });
            }

            if (url.pathname === '/api/admin/draft') {
              const current = findBoolMeta(lines, 'draft');
              if (current !== Boolean(body.expect)) {
                return send(res, 409, { error: 'Файл изменился с момента загрузки — обновляю страницу' });
              }
              setBoolMeta(lines, 'draft', !current);
              write();
              return send(res, 200, { ok: true, draft: !current });
            }

            if (url.pathname === '/api/admin/trend') {
              const current = findBoolMeta(lines, 'trend');
              if (current !== Boolean(body.expect)) {
                return send(res, 409, { error: 'Файл изменился с момента загрузки — обновляю страницу' });
              }
              setBoolMeta(lines, 'trend', !current);
              write();
              return send(res, 200, { ok: true, trend: !current });
            }
          }

          return send(res, 404, { error: 'Нет такого роута' });
        } catch (error) {
          return send(res, 500, { error: String(error) });
        }
      });
    },
  };
}

/** Удаление блока + одной соседней пустой строки (чтобы дырки не копились). */
function deleteBlock(lines, blk) {
  let start = blk.start;
  let count = blk.end - blk.start;
  if (lines[blk.end]?.trim() === '') {
    count++;
  } else if (start > 0 && lines[start - 1]?.trim() === '') {
    start--;
    count++;
  }
  lines.splice(start, count);
}
