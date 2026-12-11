// «Гифки» из видео (<video autoplay muted loop>) замирают после возврата
// на страницу из bfcache: браузер восстанавливает снимок страницы без
// перезагрузки, атрибут autoplay второй раз не срабатывает, и все видео
// стоят на паузе (воспроизводится на переходе статья -> назад на главную).
// По pageshow с event.persisted перезапускаем все видео на странице.
export function initVideoResume(): void {
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;

    document.querySelectorAll<HTMLVideoElement>('video').forEach((video) => {
      if (video.paused) void video.play().catch(() => {
        // autoplay без звука отклоняется редко (жёсткая экономия трафика
        // на мобилках) - тогда остаётся постер-кадр, это не страшно.
      });
    });
  });
}
