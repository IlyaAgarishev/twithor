/**
 * Общие поведения оверлеев: поповеры, бургер-меню, модалка email.
 * Открытие у каждого своё (свои классы/hidden), а закрытие по Esc, клику
 * мимо и скроллу — одно и то же, поэтому живёт здесь, а не копируется
 * в каждом компоненте (раньше эта логика была размножена в 4 файлах).
 *
 * Не охвачено: lightbox фото автора (src/pages/author.astro). У него
 * «клик мимо» — это не «клик вне элемента», а «клик не по фото и не по
 * кнопкам», плюс собственный гвард от клика сразу после свайпа. Свои
 * обработчики там остаются.
 */

/** Блокировка скролла страницы под открытым оверлеем (модалка). */
export function lockBodyScroll(): void {
  document.body.style.overflow = 'hidden';
}

export function unlockBodyScroll(): void {
  document.body.style.overflow = '';
}

interface CloseSignals {
  isopen: () => boolean;
  close: () => void;
  /** Клики внутри этих элементов «мимо» не считаются */
  interactive: Element | Element[];
  /**
   * Селектор кликов, которые «мимо» не считаются, хотя и вне interactive.
   * Нужен, когда триггер открытия слушает сам document: его клик всплывает
   * в общий обработчик и закрыл бы только что открытый оверлей
   * (модалка email: клик по [data-write-open] открывает и тут же «закрыл бы»).
   */
  ignoreClicks?: string;
  /** Закрывать по скроллу (поповеры и меню; модалкам не нужно) */
  closeOnScroll?: boolean;
  /** Куда вернуть фокус после закрытия по Esc */
  restoreFocus?: () => Element | null;
}

const isInside = (interactive: Element | Element[], target: EventTarget | null): boolean => {
  if (!(target instanceof Element)) return false;
  return (Array.isArray(interactive) ? interactive : [interactive]).some((el) =>
    el.contains(target),
  );
};

/**
 * Вешает закрывашки (Esc, клик мимо, скролл). Слушатели живут до выгрузки
 * страницы, поэтому возвращаемого значения нет — оверлеи на сайте
 * статичны и не демонтируются.
 */
export function initOverlayClose({
  isopen,
  close,
  interactive,
  ignoreClicks,
  closeOnScroll = false,
  restoreFocus,
}: CloseSignals): void {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isopen()) {
      close();
      if (restoreFocus) restoreFocus()?.focus?.();
    }
  });

  document.addEventListener('click', (event) => {
    if (!isopen() || isInside(interactive, event.target)) return;
    if (ignoreClicks && event.target instanceof Element && event.target.closest(ignoreClicks)) return;
    close();
  });

  if (closeOnScroll) {
    document.addEventListener(
      'scroll',
      () => {
        if (isopen()) close();
      },
      { passive: true },
    );
  }
}
