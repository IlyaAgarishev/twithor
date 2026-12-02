#!/usr/bin/env node
/**
 * Сжатие анимированных картинок (gif / анимированный webp) из src/assets/animated_raw
 * в готовые webp для src/assets/optimized_animated. Статичные картинки скрипт
 * не трогает — их на билде пережимает сам Astro (static_raw → dist).
 *
 * Использование:
 *   npm run img                                — сжать всё новое
 *
 * Дефолты: width 640, quality 75 (размер после сжатия скрипт печатает в лог).
 *
 * Флаги (в npm пишутся после `--`, иначе npm их проглотит):
 *   --width N        — ширина на выходе в px (уже исходника — не растягиваем)
 *   --quality N      — webp-quality 0–100: меньше = легче и грубее
 *   --force          — перегенерить выход, даже если он уже существует
 *   --check          — режим страховки на билде: выход есть → пропуск,
 *                      нет → сжать дефолтами + warning; вручную не вызывается
 *
 * Фильтр по имени: `npm run img -- foo` или `npm run img -- foo.gif` —
 * только этот файл; флаги комбинируются.
 *
 * Примеры:
 *   npm run img -- foo.gif --width 900 --quality 85
 *   npm run img -- foo --width 400 --quality 60 --force
 *
 * В билде (package.json: build) скрипт вызывается с флагом --check — страховка:
 * существующие выходы НЕ трогаются никогда, отсутствующие дожимаются дефолтами
 * с warning в логе. Поэтому качество от билда к билду не деградирует.
 *
 * Гарантия качества: жатя всегда стартует от ОРИГИНАЛА в raw, а не от уже
 * сжатого файла — пережимать можно сколько угодно раз без потерь.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RAW_DIR = 'src/assets/animated_raw';
const OUT_DIR = 'src/assets/optimized_animated';
const DEFAULT_WIDTH = 640;
const DEFAULT_QUALITY = 75;

const args = process.argv.slice(2);
const checkMode = args.includes('--check');
const force = args.includes('--force');
const width = readNumberArg('--width') ?? DEFAULT_WIDTH;
const quality = readNumberArg('--quality') ?? DEFAULT_QUALITY;
// фильтр по имени: «foo» или «foo.gif» — только этот файл из raw
const only = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--width' && args[i - 1] !== '--quality');

function readNumberArg(name) {
  const i = args.indexOf(name);
  if (i === -1) return null;
  const value = Number(args[i + 1]);
  if (!Number.isFinite(value) || value <= 0) {
    console.error(`Ошибка: после ${name} нужно положительное число`);
    process.exit(1);
  }
  return value;
}

function kb(bytes) {
  return `${Math.round(bytes / 1024)}KB`;
}

function listRawFiles() {
  if (!fs.existsSync(RAW_DIR)) return [];
  return fs.readdirSync(RAW_DIR).filter((f) => /\.(gif|webp)$/i.test(f));
}

async function compress(file, { targetWidth, targetQuality }) {
  const src = path.join(RAW_DIR, file);
  const outName = `${path.parse(file).name}.webp`;
  const out = path.join(OUT_DIR, outName);

  // Проверяем, что файл действительно анимированный
  const meta = await sharp(src, { animated: true }).metadata();
  if (!meta.pages || meta.pages <= 1) {
    console.log(`⚠ ${file}: это НЕ анимированный файл (${meta.format}). Просто закинь его в src/assets — Astro сожмёт его на билде сам.`);
    return 'skipped-static';
  }

  const buf = await sharp(src, { animated: true })
    .resize({ width: targetWidth, withoutEnlargement: true })
    .webp({ quality: targetQuality, effort: 5 })
    .toBuffer();

  fs.writeFileSync(out, buf);
  console.log(`✔ ${file} → ${outName}: ${kb(meta.size ?? fs.statSync(src).size)} → ${kb(buf.length)} (${meta.pages} кадр., ${meta.width}x${meta.height}, w=${targetWidth}, q=${targetQuality})`);
  return 'compressed';
}

async function main() {
  const files = listRawFiles();

  if (!files.length) {
    if (checkMode) {
      console.log('compress-animated: src/assets/animated_raw пуст — нечего проверять');
      process.exit(0);
    }
    console.log(`В ${RAW_DIR}/ нет gif/webp. Кинь туда оригинал гифки и запусти скрипт снова.`);
    process.exit(0);
  }

  const targets = only
    ? files.filter((f) => f.toLowerCase().startsWith(only.toLowerCase().replace(/\.(gif|webp)$/i, '')))
    : files;

  if (only && !targets.length) {
    console.error(`Ошибка: в ${RAW_DIR}/ нет файла «${only}». Там есть: ${files.join(', ')}`);
    process.exit(1);
  }

  const missingBefore = targets.filter((f) => !fs.existsSync(path.join(OUT_DIR, `${path.parse(f).name}.webp`)));
  let regenerated = 0;
  let skipped = 0;
  let staticSkipped = 0;

  for (const file of targets) {
    const out = path.join(OUT_DIR, `${path.parse(file).name}.webp`);

    if (fs.existsSync(out) && !force) {
      const note = checkMode ? '' : ' (--force — перегенерить)';
      console.log(`– ${file}: выход уже есть, пропускаю${note}`);
      skipped += 1;
      continue;
    }

    const result = await compress(file, {
      targetWidth: width,
      targetQuality: quality,
    });

    if (result === 'compressed') regenerated += 1;
    else staticSkipped += 1;
  }

  // Warning в билде: выходов не было, сжали по дефолту — намекаем проверить качество
  if (checkMode && missingBefore.length && regenerated > 0) {
    console.log('');
    console.log(`⚠ Внимание: новые файлы (${missingBefore.join(', ')}) сжаты дефолтами (w=${DEFAULT_WIDTH}, q=${DEFAULT_QUALITY}).`);
    console.log('  Если качество не устраивает — перегенерируй точечно:');
    console.log('  npm run img -- <файл> --width N --quality N');
  }

  if (checkMode) {
    console.log(`compress-animated: выходы на месте у ${targets.length - missingBefore.length}/${targets.length}, дожато ${regenerated}, статичных пропущено ${staticSkipped}`);
  } else {
    console.log(`Готово: сжато ${regenerated}, пропущено (выход есть) ${skipped}, статичных ${staticSkipped}`);
  }
}

main().catch((err) => {
  console.error('compress-animated упал:', err.message);
  process.exit(1);
});
