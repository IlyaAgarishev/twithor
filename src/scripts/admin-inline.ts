/**
 * DEV-ONLY: инплейс-редактор текста статей (см. scripts/admin-api.mjs).
 *
 * Подключается из post/[slug].astro под import.meta.env.DEV — на проде тег
 * <script> не рендерится, код не бандлится. Возможности:
 *  - клик по блоку статьи (абзац/заголовок/список/код/…) → textarea с raw
 *    markdown → Enter или «Сохранить» пишет файл, dev-сервер подхватывает,
 *    страница перезагружается (Shift+Enter — перенос строки внутри textarea,
 *    Esc — отмена);
 *  - ✕ на hover блока — удалить блок целиком (в т.ч. блок с гифкой/видео —
 *    это обычный <figure>-блок);
 *  - ⧉ на hover медиа-блока (CSS-анимация поста, гифка, картинка) —
 *    скопировать его название в буфер (Pipeline, thor, cover…), чтобы
 *    быстро сослаться на конкретное медиа в переписке;
 *  - заголовок h1 и lead под ним тоже редактируются кликом — правится
 *    frontmatter (title/lead) своего языка;
 *  - админ-панель справа сверху: тоггл draft (черновик/публикация) и тоггл
 *    trend (пост в блоке «В тренде») — оба правят frontmatter через
 *    /api/admin/draft и /api/admin/trend.
 *
 * Блоки DOM сопоставляются с блоками исходника по порядку и типу; что не
 * сопоставилось (MDX-пролог, сноски, неожиданные вложенности) — не
 * редактируется. Гонка с ручной правкой файла отсекается на сервере
 * проверкой expect (исходник блока на момент GET) — при расхождении 409
 * и перезагрузка страницы.
 */

import { copyToClipboard } from './clipboard';

type Block = { i: number; kind: string; raw: string; name?: string | null };

/** Что открывает textarea: raw-текст и что делать по «Сохранить». */
type Editor = { raw: string; save: (text: string) => void };

const API = '/api/admin';
const slug = location.pathname.match(/\/post\/([^/]+)/)?.[1];
const bodyEl = document.querySelector<HTMLElement>('.article-body');

// Маркировка «вEditor» нужна, чтобы клики внутри открытого редактора не
// переоткрывали его же.
const EDITING = 'admin-editing';

if (bodyEl && slug) {
  init().catch(() => showBar('Admin API недоступен'));
}

async function init(): Promise<void> {
  const res = await fetch(`${API}/blocks?slug=${encodeURIComponent(slug!)}`);
  if (!res.ok) {
    showBar('Admin API недоступен');
    return;
  }
  const {
    blocks,
    meta,
  }: { blocks: Block[]; meta: { title: string | null; lead: string | null; draft?: boolean; trend?: boolean } } = await res.json();
  bind(bodyEl!, blocks);
  // title/lead — только на странице поста, этот скрипт больше нигде не живёт
  const titleEl = document.querySelector<HTMLElement>('.article-title');
  const leadEl = document.querySelector<HTMLElement>('.article-lead');
  if (meta.title && titleEl) attachMeta(titleEl, 'title', meta.title);
  if (meta.lead && leadEl) attachMeta(leadEl, 'lead', meta.lead);
  addBar(meta.draft, meta.trend);
  addStyles();
}

/** kind DOM-элемента — в терминах kind'ов исходника. */
function domKind(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (/^h[1-6]$/.test(tag)) return tag;
  if (tag === 'ul' || tag === 'ol') return 'list';
  if (tag === 'blockquote') return 'quote';
  if (tag === 'hr') return 'hr';
  if (tag === 'table') return 'table';
  if (tag === 'pre' || (tag === 'div' && el.querySelector('pre'))) return 'code';
  if (tag === 'p') return 'p';
  return 'any'; // figure, секция сносок и прочее — только для jsx-блоков
}

/** jsx-блок можно/bind'ится к любому не-текстовому DOM-контейнеру. */
function matches(src: string, dom: string): boolean {
  if (src === 'jsx') return dom === 'any';
  if (dom === 'any') return false;
  return src === dom;
}

/**
 * Последовательное сопоставление: каждый DOM-ребёнок ищет «свой» блок
 * исходника вперёд (запас 2 блока — на скрытые сноски между абзацами).
 * Что не нашло пары — остаётся без редактирования.
 */
function bind(root: HTMLElement, blocks: Block[]): void {
  const kids = Array.from(root.children);
  let si = 0;
  const TOLERANCE = 2;

  for (const el of kids) {
    const dom = domKind(el);
    let bound: Block | null = null;
    let passed = 0;
    for (let j = si; j < blocks.length && passed <= TOLERANCE; j++) {
      const b = blocks[j];
      if (!b.raw) continue; // prolog/hidden — мимо
      if (matches(b.kind, dom)) {
        bound = b;
        si = j + 1;
        break;
      }
      passed++;
    }
    if (bound) attach(el as HTMLElement, bound);
  }
}

/** Клик по элементу открывает редактор; кнопки и ctrl+клик по ссылке — мимо. */
function wireEditClick(el: HTMLElement, editor: Editor): void {
  el.addEventListener('click', (event) => {
    if (el.classList.contains(EDITING)) return;
    const target = event.target as HTMLElement;
    // кнопки внутри блока (копировать код и т.п.) редактор не открывают
    if (target.closest('button')) return;
    // ctrl/cmd + клик по ссылке — оставить ссылке работать
    if (target.closest('a') && (event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    openEditor(el, editor);
  });
}

function attach(el: HTMLElement, block: Block): void {
  el.classList.add('admin-block');

  // ⧉ — скопировать название медиа/анимации (Pipeline, thor, cover…)
  if (block.name) {
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'admin-copy';
    copy.textContent = '⧉';
    copy.title = `Скопировать название: ${block.name}`;
    copy.dataset.name = block.name;
    copy.addEventListener('click', async (event) => {
      event.stopPropagation();
      if (await copyToClipboard(block.name!)) {
        // короткий флеш подтверждения вместо тоста
        copy.textContent = '✓';
        copy.classList.add('is-done');
        setTimeout(() => {
          copy.textContent = '⧉';
          copy.classList.remove('is-done');
        }, 1200);
      }
    });
    el.appendChild(copy);
  }

  // ✕ — удалить блок целиком (в том числе анимации/картинки: <figure> —
  // обычный jsx-блок и удаляется тем же способом)
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'admin-del';
  del.textContent = '✕';
  del.title = 'Удалить блок';
  del.addEventListener('click', async (event) => {
    event.stopPropagation();
    if (!confirm('Удалить этот блок?')) return;
    await post('delete', { slug, i: block.i, expect: block.raw });
  });
  el.appendChild(del);

  wireEditClick(el, {
    raw: block.raw,
    save: (text) => post('save', { slug, i: block.i, text, expect: block.raw }),
  });
}

/** Заголовок и lead — правка frontmatter, без кнопки удаления. */
function attachMeta(el: HTMLElement, field: 'title' | 'lead', value: string): void {
  el.classList.add('admin-block');
  el.title = field === 'title' ? 'Клик — редактировать заголовок' : 'Клик — редактировать lead';
  wireEditClick(el, {
    raw: value,
    save: (text) => post('meta', { slug, field, text, expect: value }),
  });
}

function openEditor(el: HTMLElement, editor: Editor): void {
  const original = el.innerHTML;
  el.classList.add(EDITING);
  el.innerHTML = '';

  const ta = document.createElement('textarea');
  ta.value = editor.raw;
  ta.placeholder = 'Markdown…';
  const grow = () => {
    ta.style.height = 'auto';
    ta.style.height = `${Math.max(140, ta.scrollHeight)}px`;
  };
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') cancel.click();
    // Enter — сохранить; Shift+Enter — перенос строки внутри textarea
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      save.click();
    }
  });

  const row = document.createElement('div');
  row.className = 'admin-editor-row';
  const save = mkBtn('Сохранить', 'admin-btn admin-btn-save');
  const cancel = mkBtn('Отмена', 'admin-btn admin-btn-cancel');
  row.append(save, cancel);

  const form = document.createElement('div');
  form.className = 'admin-editor';
  form.append(ta, row);
  el.appendChild(form);

  save.addEventListener('click', () => editor.save(ta.value));
  cancel.addEventListener('click', () => {
    el.innerHTML = original;
    el.classList.remove(EDITING);
  });

  grow();
  ta.focus();
}

async function post(route: string, payload: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${API}/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    // Файл переписан — dev-сервер сам подхватит; перезагрузка гарантирует
    // свежее сопоставление блоков.
    location.reload();
    return;
  }
  const { error } = (await res.json().catch(() => ({}))) as { error?: string };
  alert(error ?? 'Не удалось сохранить');
  if (res.status === 409) location.reload(); // файл менялся мимо нас — нужен свежий GET
}

function mkBtn(label: string, className: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = label;
  return btn;
}

/** Панель справа сверху: статус, тоггл draft и тоггл trend. */
function addBar(draft?: boolean, trend?: boolean, note?: string): void {
  const bar = document.createElement('div');
  bar.className = 'admin-bar';

  const title = document.createElement('span');
  title.textContent = note ?? `Admin · ${slug}`;
  bar.appendChild(title);

  // Тоггл draft: черновик не виден на проде (isPublished), в dev — виден всем.
  // Кнопка появляется только когда API отдал текущее значение.
  if (typeof draft === 'boolean') {
    const draftBtn = mkBtn('', 'admin-bar-btn');
    const setLabel = (on: boolean) => {
      draftBtn.textContent = on ? 'черновик: вкл' : 'черновик: выкл';
      draftBtn.classList.toggle('admin-bar-btn-draft', on);
    };
    setLabel(draft);
    draftBtn.addEventListener('click', () => post('draft', { slug, expect: draft }));
    bar.appendChild(draftBtn);
  }

  // Тоггл trend: пост попадает в блок «В тренде» (pickTrends берёт максимум 3).
  if (typeof trend === 'boolean') {
    const trendBtn = mkBtn('', 'admin-bar-btn');
    const setLabel = (on: boolean) => {
      trendBtn.textContent = on ? 'тренд: вкл' : 'тренд: выкл';
      trendBtn.classList.toggle('admin-bar-btn-trend', on);
    };
    setLabel(trend);
    trendBtn.addEventListener('click', () => post('trend', { slug, expect: trend }));
    bar.appendChild(trendBtn);
  }

  document.body.appendChild(bar);
}

function showBar(note: string): void {
  addStyles();
  addBar(undefined, undefined, note);
}

function addStyles(): void {
  if (document.getElementById('admin-inline-styles')) return;
  const style = document.createElement('style');
  style.id = 'admin-inline-styles';
  style.textContent = `
    .admin-block { position: relative; cursor: text; border-radius: 8px; }
    /* Кнопки ✕/⧉ висят наполовину за границей блока; у бокс-обёрток анимаций
       (anims/shared/Box.astro) overflow: hidden — в обычном режиме он режет
       внутренний контент по дизайну, но в админ-режиме он же срезал бы наши
       кнопки. Выключаем только на редактируемом блоке, только в dev. */
    .admin-block { overflow: visible !important; }
    .admin-block:hover { outline: 2px dashed #1d9bf0; outline-offset: 6px; }
    .admin-block.${EDITING} { outline: 2px solid #1d9bf0; outline-offset: 8px; cursor: default; }
    .admin-del {
      position: absolute; top: -10px; right: -10px; display: none;
      width: 22px; height: 22px; padding: 0; border: none; border-radius: 50%;
      background: #f4212e; color: #fff; font-size: 12px; line-height: 1;
      cursor: pointer; align-items: center; justify-content: center;
      z-index: 10;
    }
    .admin-block:hover > .admin-del { display: flex; }
    /* ⧉ — в другом углу от ✕ (flex-start), чтобы не промахнуться по удалению */
    .admin-copy {
      position: absolute; top: -10px; left: -10px; display: none;
      height: 22px; padding: 0 8px; border: none; border-radius: 11px;
      background: #0f1419; color: #fff; font-size: 12px; line-height: 1;
      cursor: pointer; align-items: center; justify-content: center;
      z-index: 10;
    }
    .admin-block:hover > .admin-copy { display: flex; }
    .admin-copy.is-done { background: #00ba7c; }
    .admin-editor { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; }
    .admin-editor textarea {
      width: 100%; min-height: 140px; padding: 10px;
      font: 14px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      border: 1px solid #1d9bf0; border-radius: 8px;
      background: #fff; color: #111; resize: vertical;
    }
    .admin-editor-row { display: flex; gap: 8px; }
    .admin-btn {
      padding: 6px 14px; border: none; border-radius: 999px;
      font-weight: 600; font-size: 13px; cursor: pointer;
    }
    .admin-btn-save { background: #1d9bf0; color: #fff; }
    .admin-btn-save:hover { background: #1a8cd8; }
    .admin-btn-cancel { background: #e7e7e7; color: #111; }
    .admin-btn-cancel:hover { background: #dcdcdc; }
    .admin-bar {
      position: fixed; top: 12px; right: 12px; z-index: 9999;
      display: flex; gap: 6px; align-items: center;
      padding: 6px 8px 6px 12px; border-radius: 999px;
      background: #0f1419; color: #fff;
      font: 12px/1 system-ui, sans-serif;
      box-shadow: 0 4px 16px rgb(0 0 0 / 25%);
    }
    .admin-bar-btn {
      padding: 5px 10px; border: none; border-radius: 999px;
      background: #1d9bf0; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .admin-bar-btn:hover { background: #1a8cd8; }
    /* черновик активен — предупреждающий цвет: на проде пост скрыт */
    .admin-bar-btn-draft { background: #ff7a00; }
    .admin-bar-btn-draft:hover { background: #e06d00; }
    /* тренд активен — зелёный: пост в блоке «В тренде» */
    .admin-bar-btn-trend { background: #00ba7c; }
    .admin-bar-btn-trend:hover { background: #00a06b; }
  `;
  document.head.appendChild(style);
}
