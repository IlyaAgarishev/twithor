/**
 * Гард от EPERM при записи контент-стора в dev-режиме.
 *
 * Проблема: `npm run dev` крутит ДВА astro-процесса (EN на 4321 и RU на 4322),
 * и оба читают/пишут общий контент-стор `<root>/.astro/data-store.json`
 * (Astro жёстко зашивает dotAstroDir как root/.astro — см. содержимое
 * src/lib/content.ts). Правка любого MDX видна обоим серверам, оба
 * синкаются, и их rename-ы `*.tmp → data-store.json` дерутся за файл:
 * пока один держит файл открытым, у другого rename падает EPERM (Windows).
 * Простые ретраи не спасают — пока второй сервер синкает 4 коллекции
 * подряд, файл busy дольше любого разумного ретрая.
 *
 * Решение: оборачиваем fs.promises.rename только для путей внутри `.astro/`
 * (это точка записи стора в Astro — mutable-data-store.js). Для них:
 *  1) кросс-процессный лок-файл (create 'wx' — атомарный на Windows),
 *     чтобы серверы не писали одновременно;
 *  2) щедрые ретраи EPERM/EBUSY/EACCES уже под локом;
 *  3) протухший лок (сборщик умер, не отпустил) забирается по таймауту.
 *
 * Патч ставится при загрузке astro.config.mjs — раньше первого синка
 * контента. Живёт только в момент запуска dev/build-процесса, на
 * сгенерированный код сайта и прод не влияет никак. Вне `.astro/` rename
 * проходит насквозь без изменений.
 */
import { promises as fsPromises } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ASTRO_DIR = path.resolve('.astro') + path.sep;
const RETRY_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const RENAME_RETRIES = 25; // × 200ms = до 5 сек под локом
const LOCK_TIMEOUT_MS = 20_000; // ждать чужой лок не дольше 20 сек
const LOCK_STALE_MS = 30_000; // лок старше — считаем протухшим и забираем

const originalRename = fsPromises.rename;
// Повторные вызовы из того же процесса по тому же файлу — без лока (защита
// от вложенного ожидания собственного замка)
const held = new Map();

function toPath(value) {
  try {
    return typeof value === 'string' ? value : fileURLToPath(value);
  } catch {
    return null;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Кросс-процессный лок: атомарное создание файла + протухание по времени. */
async function acquire(lockFile) {
  const start = Date.now();
  for (;;) {
    try {
      const fh = await fsPromises.open(lockFile, 'wx');
      await fh.write(`${process.pid} ${Date.now()}\n`);
      await fh.close();
      return;
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
      if (Date.now() - start > LOCK_TIMEOUT_MS) return; // сдаёмся — пишем без лока
      try {
        const stat = await fsPromises.stat(lockFile);
        if (Date.now() - stat.mtimeMs > LOCK_STALE_MS) {
          await fsPromises.unlink(lockFile).catch(() => {});
          continue;
        }
      } catch {
        /* лок уже удалён — просто повторяем попытку */
      }
      await sleep(25);
    }
  }
}

async function lockedRename(tempFile, dest) {
  const lockFile = `${dest}.lock`;
  await acquire(lockFile);
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        return await originalRename(tempFile, dest);
      } catch (error) {
        if (attempt >= RENAME_RETRIES || !RETRY_CODES.has(error?.code)) throw error;
        await sleep(200);
      }
    }
  } finally {
    await fsPromises.unlink(lockFile).catch(() => {});
  }
}

export function patchContentStoreGuard() {
  if (process.env.VITEST) return; // в тестах vite-стор не пишется параллельно
  fsPromises.rename = function rename(tempFile, filePath, ...rest) {
    const dest = toPath(filePath);
    if (!dest || !dest.startsWith(ASTRO_DIR)) {
      return originalRename(tempFile, filePath, ...rest);
    }
    if (held.has(dest)) {
      // уже держим лок этим же процессом (вложенный вызов) — без замка
      return originalRename(tempFile, dest, ...rest);
    }
    held.set(dest, true);
    return lockedRename(tempFile, dest).finally(() => held.delete(dest));
  };
}
