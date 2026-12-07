#!/usr/bin/env node
/**
 * Страховка медиа (вшита в `build` перед astro build).
 *
 * Единственное правило: анимированный файл в src/assets/media тяжелее
 * порога должен иметь видео-пару в src/assets/video/<имя>.mp4.
 * Анимированный webp/gif жмёт каждый кадр отдельно — без конвертации
 * в видео тяжёлая гифка уедет к читателю целиком (бывало: 2.6MB).
 *
 * Нет пары — warning в лог, билд НЕ падает: тяжёлую гифку иногда
 * оставляют осознанно (мелкая плоская анимация и т.п.).
 *
 * Статичные картинки (jpg/png/webp) не проверяются — их на билде жмёт
 * сам Astro (<Image>: webp + srcset), сырыми они в dist не попадают.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const MEDIA_DIR = 'src/assets/media';
const VIDEO_DIR = 'src/assets/video';
const WARN_KB = 200;

const files = fs.existsSync(MEDIA_DIR) ? fs.readdirSync(MEDIA_DIR) : [];
const warnings = [];

for (const file of files) {
  if (!/\.(gif|webp)$/i.test(file)) continue;
  const bytes = fs.statSync(path.join(MEDIA_DIR, file)).size;
  if (bytes <= WARN_KB * 1024) continue;

  // Тяжёлый файл: анимированный ли он вообще?
  const meta = await sharp(path.join(MEDIA_DIR, file), { animated: true }).metadata();
  if (!meta.pages || meta.pages <= 1) continue;

  const hasVideo = fs.existsSync(path.join(VIDEO_DIR, `${path.parse(file).name}.mp4`));
  if (!hasVideo) {
    warnings.push(`${file} (${Math.round(bytes / 1024)}KB, ${meta.pages} кадр.)`);
  }
}

if (warnings.length) {
  console.warn('');
  for (const w of warnings) {
    console.warn(`  ⚠ В media/ лежит тяжёлая анимация без видео-пары: ${w}`);
    console.warn('    Гифка уедет к читателю целиком. Конвертируй: npm run video -- <имя>');
  }
  console.warn('');
} else {
  console.log('media: тяжёлых анимаций без видео-пары нет');
}
