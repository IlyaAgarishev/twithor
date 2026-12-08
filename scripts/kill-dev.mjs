/**
 * `npm run kill` - убийца зависших dev-серверов.
 *
 * Сценарий: сервер на 4321/4322 поднят, а консоль, в которой он жил, потерялась
 * (закрыл терминал, перезапустил окно, умер фоновый процесс) - порт занят, а
 * `npm run dev` не стартует.
 *
 * Два прохода, потому что одного мало:
 *  1. Порт-килл: LISTENING-процессы на 4321/4322/4399 (npm -> node -> astro,
 *     деревом через taskkill /T).
 *  2. Свип по командной строке: воркеры тулчейна проекта, которые портов
 *     НЕ слушают (content-sync, vite worker, esbuild service) - они переживают
 *     родителя и держат хэндлы .astro, отчего параллельный `npm run dev`
 *     падает с EPERM на rename. Матчим строго наш проект: в командной строке
 *     должен быть путь twithor И наш тулчейн (astro/vite/esbuild/cross-env) -
 *     чужие node-процессы не трогаем.
 *
 * ВАЖНО: kill вызывается один раз - из `npm run dev` ДО старта concurrently
 * (см. package.json). Внутри dev:en/dev:ru его нет: свип, запущенный из
 * параллельной ветки, убил бы тулчейн соседа (и собственного предка).
 * `concurrently` в матч-лист не входит сознательно - это предки kill'а.
 *
 * Если всё чисто - просто печатает «порты свободны», ничего не ломает.
 */
import { execSync } from 'node:child_process';

const PORTS = [4321, 4322, 4399];
const isWin = process.platform === 'win32';

const pids = new Set();

// ---------- 1. порт-килл ----------
const netstat = execSync('netstat -ano', { encoding: 'utf8' });
// Строки вида: TCP  0.0.0.0:4321  0.0.0.0:0  LISTENING  12345
for (const line of netstat.split('\n')) {
  const cols = line.trim().split(/\s+/);
  if (cols.length < 5 || cols[3] !== 'LISTENING') continue;
  const port = Number(cols[1].split(':').pop());
  if (PORTS.includes(port) && /^\d+$/.test(cols[4])) pids.add(cols[4]);
}

// ---------- 2. свип по командной строке (только Windows) ----------
if (isWin) {
  const raw = execSync(
    // PID|CommandLine для node/npm/esbuild-процессов; в JS-шаблоне ${...} нет -
    // всё через $_ и конкатенацию, чтобы не потерять литеральные доллары
    'powershell -NoProfile -Command "Get-CimInstance Win32_Process | ' +
      "Where-Object { $_.Name -match 'node|npm|esbuild' } | " +
      'ForEach-Object { Write-Output ($_.ProcessId.ToString() + \'|\' + $_.CommandLine) }"',
    { encoding: 'utf8' },
  );

  for (const line of raw.split('\n')) {
    const sep = line.indexOf('|');
    if (sep < 1) continue;
    const pid = line.slice(0, sep).trim();
    const cmd = line.slice(sep + 1);
    if (!/^\d+$/.test(pid) || Number(pid) === process.pid) continue;
    if (!cmd) continue;
    // строго наш проект: путь twithor и наш тулчейн
    if (!/twithor/i.test(cmd)) continue;
    if (!/node_modules[\\/]astro|node_modules[\\/]vite|@esbuild|esbuild\.exe|cross-env|astro(\.js)?"?\s+dev/i.test(cmd)) continue;
    pids.add(pid);
  }
}

if (!pids.size) {
  console.log('Порты 4321 / 4322 / 4399 свободны - убивать нечего.');
  process.exit(0);
}

let killed = 0;
for (const pid of pids) {
  try {
    if (isWin) {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'pipe' });
    } else {
      execSync(`kill -9 ${pid}`, { stdio: 'pipe' });
    }
    killed++;
    console.log(`+ убит процесс ${pid}`);
  } catch {
    console.warn(`! не удалось убить ${pid} - возможно, он уже умер`);
  }
}

// ---------- контрольная проверка ----------
const after = execSync('netstat -ano', { encoding: 'utf8' });
const stillListening = after
  .split('\n')
  .some((line) => {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 5 || cols[3] !== 'LISTENING') return false;
    return PORTS.includes(Number(cols[1].split(':').pop()));
  });

if (stillListening) {
  console.warn('! кто-то держит порт и после убийства - смотри netstat -ano вручную');
} else {
  console.log(`Готово: убито ${killed}, порты 4321 / 4322 / 4399 свободны. Запускай npm run dev.`);
}
