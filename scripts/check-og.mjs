/**
 * Охрана OG-картинок (вшита в `build` перед astro build).
 *
 * Для каждого не-draft поста должна существовать карточка
 * `src/assets/og/<lang>/<slug>.{jpg,jpeg,png}` — её делает `npm run og`
 * (или кладёшь руками). Нет карточки — билд падает, чтобы новый пост
 * не уехал на прод с молчаливой дефолтной картинкой.
 * Заодно проверяется дефолт `og/<lang>/default.{jpg,jpeg,png}`.
 *
 * Черновики (draft: true) не проверяются: на прод они не попадают,
 * и og для них не нужен (как в scripts/generate-og.mjs).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const LANG = process.env.PUBLIC_LANG === 'ru' ? 'ru' : 'en';
const POSTS_DIR = path.join('src', 'content', LANG === 'ru' ? 'posts-ru' : 'posts');
const OG_DIR = path.join('src', 'assets', 'og', LANG);
const EXTENSIONS = ['.jpg', '.jpeg', '.png'];

const hasOg = (slug) => EXTENSIONS.some((ext) => existsSync(path.join(OG_DIR, slug + ext)));

const missing = [];

if (!hasOg('default')) missing.push('default (дефолтная карточка сайта)');

for (const file of readdirSync(POSTS_DIR)) {
  if (!file.endsWith('.mdx')) continue;
  const raw = readFileSync(path.join(POSTS_DIR, file), 'utf8');
  // черновик: строка draft: true во frontmatter (грубая проверка достаточна —
  // значение может быть только true или false)
  if (/^draft:\s*true\s*$/m.test(raw)) continue;
  const slug = path.basename(file, '.mdx');
  if (!hasOg(slug)) missing.push(slug);
}

if (missing.length) {
  console.error(`\n  ! Нет og-картинок (${LANG}): ${missing.join(', ')}`);
  console.error(`  ! Ожидались в ${OG_DIR.replace(/\\/g, '/')}/<slug>.jpg`);
  console.error(`  ! Сгенерируй: npm run og${LANG === 'ru' ? ':ru' : ''} (или положи руками)\n`);
  process.exit(1);
}

console.log(`og (${LANG}): карточки на месте — ${POSTS_DIR.replace(/\\/g, '/')}`);
