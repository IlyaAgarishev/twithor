/**
 * `npm run kill` — убийца зависших dev-серверов.
 *
 * Сценарий: сервер на 4321/4322 поднят, а консоль, в которой он жил, потерялась
 * (закрыл терминал, перезапустил окно, умер фоновый процесс) — порт занят, а
 * `npm run dev` не стартует. Команда находит LISTENING-процессы на наших портах
 * и убивает их деревья (npm -> node -> astro).
 *
 * Порты: 4321 (EN dev), 4322 (RU dev), 4399 (dev-сервер OG-генератора —
 * он тоже иногда переживает свою родительскую команду).
 *
 * Если всё чисто — просто печатает «порты свободны», ничего не ломает.
 */
import { execSync } from 'node:child_process';

const PORTS = [4321, 4322, 4399];
const isWin = process.platform === 'win32';

const netstat = execSync('netstat -ano', { encoding: 'utf8' });

// Строки вида: TCP  0.0.0.0:4321  0.0.0.0:0  LISTENING  12345
const pids = new Set();
for (const line of netstat.split('\n')) {
  const cols = line.trim().split(/\s+/);
  if (cols.length < 5 || cols[3] !== 'LISTENING') continue;
  const port = Number(cols[1].split(':').pop());
  if (PORTS.includes(port) && /^\d+$/.test(cols[4])) pids.add(cols[4]);
}

if (!pids.size) {
  console.log('Порты 4321 / 4322 / 4399 свободны — убивать нечего.');
  process.exit(0);
}

for (const pid of pids) {
  try {
    if (isWin) {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'pipe' });
    } else {
      execSync(`kill -9 ${pid}`, { stdio: 'pipe' });
    }
    console.log(`+ убит процесс ${pid}`);
  } catch {
    console.warn(`! не удалось убить ${pid} — возможно, он уже умер`);
  }
}

console.log(`Готово: освобождено ${pids.size} процесс(ов). Запускай npm run dev.`);
