// Форматирование чисел для счётчиков (используется и на сервере, и в браузере).

const oneDecimal = (value: number) =>
  (Math.round(value * 10) / 10).toLocaleString('ru-RU', { maximumFractionDigits: 1 });

/** 606 → «606», 1234 → «1,2 тыс.», 12345 → «12 тыс.», 1 234 567 → «1,2 млн». */
export function formatFollowers(count: number): string {
  if (count < 1_000) return String(count);
  if (count < 10_000) return `${oneDecimal(count / 1_000)} тыс.`;
  if (count < 1_000_000) {
    const thousands = Math.round(count / 1_000);
    if (thousands < 1_000) return `${thousands} тыс.`;
  }
  return `${oneDecimal(count / 1_000_000)} млн`;
}

/** Правильная форма слова: 1 подписчик, 2 подписчика, 606 подписчиков. */
export function followersWord(count: number): string {
  const last = count % 10;
  const lastTwo = count % 100;
  if (last === 1 && lastTwo !== 11) return 'подписчик';
  if (last >= 2 && last <= 4 && (lastTwo < 10 || lastTwo >= 20)) return 'подписчика';
  return 'подписчиков';
}

/** Правильная форма слова: 1 статья, 2 статьи, 9 статей. */
export function postsWord(count: number): string {
  const last = count % 10;
  const lastTwo = count % 100;
  if (last === 1 && lastTwo !== 11) return 'статья';
  if (last >= 2 && last <= 4 && (lastTwo < 10 || lastTwo >= 20)) return 'статьи';
  return 'статей';
}
