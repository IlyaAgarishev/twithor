// Форматирование чисел для счётчиков (используется и на сервере, и в браузере).

const oneDecimal = (value: number) =>
  (Math.round(value * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 });

/** 606 → «606», 1234 → «1.2K», 12345 → «12K», 1 234 567 → «1.2M». */
export function formatFollowers(count: number): string {
  if (count < 1_000) return String(count);
  if (count < 10_000) return `${oneDecimal(count / 1_000)}K`;
  if (count < 1_000_000) {
    const thousands = Math.round(count / 1_000);
    if (thousands < 1_000) return `${thousands}K`;
  }
  return `${oneDecimal(count / 1_000_000)}M`;
}

/** Правильная форма слова: 1 follower, 2 followers. */
export function followersWord(count: number): string {
  return count === 1 ? 'follower' : 'followers';
}

/** Правильная форма слова: 1 post, 2 posts. */
export function postsWord(count: number): string {
  return count === 1 ? 'post' : 'posts';
}
