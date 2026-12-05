/**
 * Копирование в буфер обмена.
 * navigator.clipboard есть только в защищённом контексте (https / localhost) —
 * на телефоне через http://192.168... его нет, поэтому фолбэк через
 * скрытый textarea + execCommand (работает в Safari и старых браузерах).
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // падаем вниз к фолбэку
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  textarea.remove();
  return ok;
}

/**
 * Обратная связь после копирования: подпись кнопки меняется на
 * «скопировано», через delay возвращается прежняя (и дергается onDone —
 * например, закрыть поповер). Повторный клик раньше времени перезапускает
 * таймер: двойное копирование не мигает и не сбрасывает подпись вразнобой.
 */
const flashTimers = new WeakMap<HTMLElement, number>();

export function flashLabel(
  label: HTMLElement,
  copied: string,
  restore: string,
  delayMs = 1200,
  onDone?: () => void,
): void {
  const pending = flashTimers.get(label);
  if (pending !== undefined) window.clearTimeout(pending);

  label.textContent = copied;
  flashTimers.set(
    label,
    window.setTimeout(() => {
      label.textContent = restore;
      flashTimers.delete(label);
      onDone?.();
    }, delayMs),
  );
}
