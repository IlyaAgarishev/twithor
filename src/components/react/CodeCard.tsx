import { useRef, useState } from 'react';
import type { ReactNode } from 'react';

type Props = Record<string, unknown> & { children?: ReactNode };

/**
 * Обёртка для `pre` в MDX: тёмная карточка с языком и кнопкой «Копировать».
 */
export default function CodeCard(props: Props) {
  const { children, ...rest } = props;
  const lang = (rest['data-language'] as string) ?? '';
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const text = preRef.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {}
  };

  return (
    <div className="code-card">
      <div className="code-head">
        <span className="code-lang">{lang}</span>
        <button type="button" className="code-copy" onClick={copy}>
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5.5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5v1" />
          </svg>
          <span>{copied ? 'Скопировано' : 'Копировать'}</span>
        </button>
      </div>
      <pre ref={preRef} {...rest}>
        {children}
      </pre>
    </div>
  );
}
