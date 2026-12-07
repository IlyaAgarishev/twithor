/**
 * Quality gate: client JS не должен расти незаметно.
 * Суммирует все чанки в dist/_astro/*.js (raw + gzip) и валит билд,
 * если суммарный gzip перевалил за бюджет. Бюджет задаётся переменной
 * JS_GZIP_BUDGET_KB (по умолчанию 8 KB - сейчас сайт использует ~6.6 KB).
 *
 * Запуск: npm run size-budget (после npm run build).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BUDGET_KB = Number(process.env.JS_GZIP_BUDGET_KB ?? 8);

const jsDir = path.resolve('dist/_astro');
if (!fs.existsSync(jsDir)) {
  console.error('size-budget: dist/_astro not found - run "npm run build" first');
  process.exit(1);
}

const files = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js'));
const rows = files.map((file) => {
  const raw = fs.readFileSync(path.join(jsDir, file));
  return { file, raw: raw.length, gz: zlib.gzipSync(raw).length };
});

const totalRaw = rows.reduce((sum, r) => sum + r.raw, 0);
const totalGz = rows.reduce((sum, r) => sum + r.gz, 0);

for (const r of rows.sort((a, b) => b.gz - a.gz)) {
  console.log(
    `${(r.gz / 1024).toFixed(2).padStart(7)} KB gz  ${(r.raw / 1024).toFixed(2).padStart(7)} KB raw  ${r.file}`,
  );
}
console.log(
  `TOTAL JS: ${(totalRaw / 1024).toFixed(1)} KB raw / ${(totalGz / 1024).toFixed(1)} KB gz`,
);

if (totalGz > BUDGET_KB * 1024) {
  console.error(
    `SIZE BUDGET EXCEEDED: ${(totalGz / 1024).toFixed(2)} KB gzipped > ${BUDGET_KB} KB budget. ` +
      'If the growth is intentional, raise JS_GZIP_BUDGET_KB explicitly.',
  );
  process.exit(1);
}
console.log(`Budget OK: <= ${BUDGET_KB} KB gzipped client JS`);
