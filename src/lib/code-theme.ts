/**
 * Фирменная тема подсветки кода Twithor (вместо github-dark-default).
 * Палитра бренда: фон #000000, текст белый, акценты #F59336 (оранжевый)
 * и #A72131 (красный).
 *
 * Один источник для двух потребителей:
 *   - MDX-код-блоки статей: astro.config.mjs → markdown.shikiConfig.theme;
 *   - сниппеты кода в ленте: src/lib/feed.ts → highlightSnippet.
 *
 * #000000 в рантайме подменяется на transparent (colorReplacements):
 * фон красит сама .code-card в global.css (как раньше было с #0d1117).
 * Скоупы — стандартные TextMate-имена Shiki; подпись каждой группы —
 * что именно она красит в реальном коде.
 */
import type { ThemeRegistration } from 'shiki';

export const codeTheme: ThemeRegistration = {
  name: 'twithor-dark',
  type: 'dark',
  colors: {
    'editor.background': '#000000',
    'editor.foreground': '#ffffff',
  },
  settings: [
    // база: обычный текст, переменные, операторы, пунктуация
    { scope: ['source', 'variable', 'variable.other', 'punctuation', 'operator'], settings: { foreground: '#ffffff' } },

    // комментарии: приглушённый белый с курсивом (тот же белый, но на заднем плане)
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#ffffff99', fontStyle: 'italic' } },

    // ключевые слова, теги (HTML/JSX), декларации — оранжевый
    {
      scope: ['keyword', 'storage', 'storage.modifier', 'entity.name.tag', 'meta.tag', 'markup.heading'],
      settings: { foreground: '#F59336' },
    },

    // строки, числа, константы, escape-последовательности — красный
    {
      scope: ['string', 'string.quoted', 'constant.numeric', 'constant.language', 'constant.character.escape'],
      settings: { foreground: '#A72131' },
    },

    // атрибуты, типы, классы — красный
    {
      scope: ['entity.other.attribute-name', 'support.type', 'entity.name.type', 'support.class', 'support.constant'],
      settings: { foreground: '#A72131' },
    },

    // имена функций — оранжевый жирный
    {
      scope: ['entity.name.function', 'support.function', 'variable.function', 'meta.function-call'],
      settings: { foreground: '#F59336', fontStyle: 'bold' },
    },

    // жирный/курсив в маркдауне — наследуют цвет, меняется только начертание
    { scope: ['markup.bold'], settings: { fontStyle: 'bold' } },
    { scope: ['markup.italic'], settings: { fontStyle: 'italic' } },
  ],
};
