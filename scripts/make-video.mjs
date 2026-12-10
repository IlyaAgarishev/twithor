#!/usr/bin/env node
/**
 * Конвертация анимированного файла из src/assets/media в видео для
 * src/assets/video: <имя>.mp4 + <имя>_poster.webp (кадр для мгновенной
 * отрисовки, пока видео качается).
 *
 * Зачем: анимированный webp/gif жмёт каждый кадр отдельно, а H.264
 * жмёт межкадрово — то же видео в разы легче (me_but: 567KB webp → 108KB mp4).
 * Браузер проигрывает <video autoplay muted loop playsinline> как обычную гифку.
 *
 * Использование:
 *   npm run video -- me_but            # по имени файла из src/assets/media
 *   npm run video -- me_but --crf 24   # качество mp4 (меньше = лучше/тяжелее)
 *   npm run video -- cat_fighting --crop 480:270
 *   #                                  # центр-кроп каждого кадра в W:H (16:9/21:9 -
 *   #                                  # широкий исходник для сниппета ленты, см.
 *   #                                  # docs/DESIGN.md: квадратный исходник в
 *   #                                  # узкой мобильной карточке даёт квадрат)
 *   #                                  # постер кропается так же - пропорции
 *   #                                  # видео и постера обязаны совпадать
 *
 * ffmpeg нужен в PATH (проверен: gif читает сам, анимированный webp — нет,
 * поэтому раскадровку делает sharp, видео кодирует ffmpeg).
 *
 * Дальше в статье (см. src/content/posts/etalon.mdx):
 *   import meButVideo from '../../assets/video/me_but.mp4';
 *   import meButPoster from '../../assets/video/me_but_poster.webp';
 *   <AnimatedVideo src={meButVideo} poster={meButPoster} ... />
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';

const MEDIA_DIR = 'src/assets/media';
const VIDEO_DIR = 'src/assets/video';

const args = process.argv.slice(2);
const crf = (() => {
  const i = args.indexOf('--crf');
  if (i === -1) return 26;
  const v = Number(args[i + 1]);
  if (!Number.isFinite(v) || v <= 0) throw new Error('после --crf нужно положительное число');
  return v;
})();
// Центр-кроп кадров в широкий формат: --crop 480:270 (или 480x270).
// Нужен, когда исходник квадратный, а в сниппет ленты нужен широкий баннер
// (рекомендация ~21:9 / 490×211) - иначе на мобильной карточке бокс квадратный.
const crop = (() => {
  const i = args.indexOf('--crop');
  if (i === -1) return null;
  const raw = args[i + 1];
  const m = String(raw ?? '').match(/^(\d+)[:x](\d+)$/i);
  if (!m) throw new Error('после --crop нужно W:H или WxH, например 480:270');
  const w = Number(m[1]);
  const h = Number(m[2]);
  if (!w || !h) throw new Error('размеры кропа должны быть положительными числами');
  return { w, h };
})();
// Имя без расширения: «me_but» или «me_but.gif»
const nameArg = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--crf');
if (!nameArg) {
  console.error('Использование: npm run video -- <имя из src/assets/media> [--crf N]');
  process.exit(1);
}

const kb = (b) => `${Math.round(b / 1024)}KB`;
const base = nameArg.replace(/\.(gif|webp)$/i, '');
const rawFile = fs.readdirSync(MEDIA_DIR).find((f) => path.parse(f).name === base);
if (!rawFile) {
  console.error(`В ${MEDIA_DIR}/ нет файла «${base}» (.gif/.webp)`);
  process.exit(1);
}
const src = path.join(MEDIA_DIR, rawFile);

const ffmpeg = spawnSync('ffmpeg', ['-version'], { shell: true });
if (ffmpeg.status !== 0) {
  console.error('ffmpeg не найден в PATH. Установи его и повтори.');
  process.exit(1);
}

// --- 1. Метаданные: кадры, размер одного кадра, средний fps ---
const meta = await sharp(src, { animated: true }).metadata();
const pages = meta.pages ?? 1;
if (pages <= 1) {
  console.error(`${rawFile} не анимированный (${meta.format}) — видео не нужно, просто ссылаись на файл из media/`);
  process.exit(1);
}
const frameH = Math.round(meta.height / pages);
const delays = meta.delay?.length ? meta.delay : [100];
const avgDelay = delays.reduce((a, b) => a + b, 0) / delays.length; // мс на кадр
const fps = Math.min(30, Math.max(5, Math.round(1000 / avgDelay)));

console.log(
  `${rawFile}: ${pages} кадр., ${meta.width}x${frameH}, ~${fps} fps` +
    (crop ? ` -> кроп ${crop.w}x${crop.h} (центр)` : ''),
);

// --- 2. Раскадровка: каждая страница → png (ffmpeg анимированный webp не читает) ---
const framesDir = path.join('node_modules', '.cache', 'make-video', base);
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });
for (let i = 0; i < pages; i++) {
  const out = path.join(framesDir, `f${String(i).padStart(4, '0')}.png`);
  let frame = sharp(src, { page: i });
  if (crop) frame = frame.resize(crop.w, crop.h, { fit: 'cover', position: 'centre' });
  await frame.png().toFile(out);
}
console.log(`Раскадровка: ${pages} png → ${framesDir}`);

// --- 3. Кодирование mp4 (H.264): faststart = moov-атом в начале,
//        видео начинает играть с первого байта ---
fs.mkdirSync(VIDEO_DIR, { recursive: true });
const framePattern = path.join(framesDir, 'f%04d.png');
const res = spawnSync(
  'ffmpeg',
  ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(fps), '-i', framePattern,
   '-c:v', 'libx264', '-crf', String(crf), '-preset', 'medium', '-pix_fmt', 'yuv420p',
   '-movflags', '+faststart', '-an', path.join(VIDEO_DIR, `${base}.mp4`)],
  { shell: true, stdio: 'inherit' },
);
if (res.status !== 0) throw new Error('ffmpeg упал при кодировании mp4');
console.log(`mp4: ${base}.mp4 — ${kb(fs.statSync(path.join(VIDEO_DIR, `${base}.mp4`)).size)}`);

// --- 4. Постер: первый кадр → webp (7–15KB, рисуется мгновенно) ---
const posterFile = path.join(VIDEO_DIR, `${base}_poster.webp`);
let poster = sharp(src, { page: 0 });
if (crop) poster = poster.resize(crop.w, crop.h, { fit: 'cover', position: 'centre' });
await poster.webp({ quality: 85 }).toFile(posterFile);
console.log(`Постер: ${base}_poster.webp — ${kb(fs.statSync(posterFile).size)}`);

// Временные png больше не нужны
fs.rmSync(framesDir, { recursive: true, force: true });
console.log('Готово. Подключай через компонент AnimatedVideo.astro.');
