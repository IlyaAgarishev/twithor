/**
 * Стрелка «назад» (.page-back): возвращает на предыдущую страницу сайта,
 * если она есть в истории (реферер с того же origin). Иначе срабатывает
 * дефолтный переход по href (обычно на главную) — например, когда статью
 * открыли сразу по ссылке из закладок или соцсети.
 */
export function initBackLinks(): void {
  const backLinks = document.querySelectorAll<HTMLAnchorElement>('.page-back');
  if (!backLinks.length) return;

  const referrerUrl = document.referrer ? new URL(document.referrer, location.href) : null;
  const cameFromOurSite =
    referrerUrl !== null &&
    referrerUrl.origin === location.origin &&
    // самореференс (перезагрузка страницы) не считается «откуда-то»
    referrerUrl.href !== location.href;

  if (!cameFromOurSite) return;

  backLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      if (history.length <= 1) return; // страховка: назад идти некуда
      event.preventDefault();
      history.back();
    });
  });
}
