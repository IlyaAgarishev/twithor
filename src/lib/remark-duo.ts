/**
 * Remark-плагин: шифр `==текст==` -> <b class="duo">текст</b>.
 *
 * Зачем: фирменный акцент статьи (жирный чёрный + двухцветное подчёркивание,
 * CSS: .article-body b.duo) раньше писался JSX-ом прямо в MDX
 * (<b class="duo">…</b>). Это ломало инплейс-редактор: JSX-блоки в исходнике
 * классифицируются как 'jsx', в DOM - как 'any', любое расхождение количества
 * (например, текст, прилипший к </b> без пустой строки) сдвигало сопоставление
 * блоков DOM<->исходник и редактор открывал не тот блок.
 *
 * Шифр `==текст==` - чистый маркдаун: блоки классифицируются честно (p/h2/list),
 * сопоставление 1:1, акцент можно ставить В СЕРЕДИНЕ строки между обычным
 * текстом. В HTML плагин разворачивает его в тот же <b class="duo">.
 *
 * Правила:
 *   - работает в любых текстовых узлах (абзацы, заголовки, списки, таблицы);
 *   - НЕ работает в коде (блочном и инлайновом) - там `==` не трогается;
 *   - внутри ==...== - только чистый текст, маркдаун-разметку внутрь не класть.
 */

interface DuoNode {
  type: string;
  value?: string;
  children?: DuoNode[];
  name?: string;
  attributes?: Array<{ type: string; name: string; value: string }>;
}

const SPLIT_RE = /==([^=\n]+)==/g;

function duoNode(text: string): DuoNode {
  return {
    type: 'mdxJsxTextElement',
    name: 'b',
    attributes: [{ type: 'mdxJsxAttribute', name: 'class', value: 'duo' }],
    children: [{ type: 'text', value: text }],
  };
}

/** Заменяет text-узлы с ==...== на последовательность text/mdxJsxTextElement. */
function processChildren(children: DuoNode[]): DuoNode[] {
  const out: DuoNode[] = [];
  for (const child of children) {
    if (child.type === 'text' && typeof child.value === 'string' && child.value.includes('==')) {
      let last = 0;
      let matched = false;
      const value = child.value;
      SPLIT_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = SPLIT_RE.exec(value)) !== null) {
        matched = true;
        if (m.index > last) out.push({ type: 'text', value: value.slice(last, m.index) });
        out.push(duoNode(m[1]));
        last = m.index + m[0].length;
      }
      if (matched && last < value.length) out.push({ type: 'text', value: value.slice(last) });
      if (!matched) out.push(child); // «====» или несбалансированный «==» - оставить как есть
    } else {
      visit(child);
      out.push(child);
    }
  }
  return out;
}

function visit(node: DuoNode): void {
  if (!Array.isArray(node.children)) return;
  node.children = processChildren(node.children);
}

export default function remarkDuo() {
  return (tree: DuoNode) => visit(tree);
}
