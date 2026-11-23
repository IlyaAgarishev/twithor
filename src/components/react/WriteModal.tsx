import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const EMAIL = 'ilyagarishev@gmail.com';

interface Props {
  /** primary — пилюля на странице автора, compose — кнопка в сайдбаре на главной */
  variant?: 'primary' | 'compose';
}

export default function WriteModal({ variant = 'primary' }: Props) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const openModal = () => {
    setSent(false);
    setOpen(true);
  };

  const trigger =
    variant === 'compose' ? (
      <button type="button" className="compose" onClick={openModal}>
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
        </svg>
        <span className="compose-text">Написать автору</span>
      </button>
    ) : (
      <button type="button" className="btn-primary" onClick={openModal}>
        Написать автору
      </button>
    );

  const modal =
    open &&
    createPortal(
      <div className="modal">
        <label className="modal-overlay" onClick={() => setOpen(false)} aria-label="Закрыть окно" />
        <div className="modal-dialog" role="dialog" aria-modal="true" aria-label="Написать автору">
          <label
            className="modal-close"
            onClick={() => setOpen(false)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setOpen(false)}
            aria-label="Закрыть окно"
          >
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 6 12 12" />
              <path d="m18 6-12 12" />
            </svg>
          </label>

          <form
            className="modal-form"
            action={`mailto:${EMAIL}`}
            method="post"
            encType="text/plain"
            onSubmit={() => setSent(true)}
          >
            <input
              className="compose-input compose-email"
              type="email"
              name="email"
              placeholder="Email"
              autoComplete="email"
              required
            />
            <textarea
              className="compose-input compose-message"
              name="message"
              placeholder="Расскажите, о чём хотите написать…"
              required
            />
            {sent && (
              <p className="compose-note">Открыл почтовый клиент — письмо осталось только отправить.</p>
            )}
            <footer className="modal-foot">
              <p className="modal-alt">
                Мой email: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              </p>
              <button className="btn-primary modal-submit" type="submit" aria-label="Отправить">
                <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </footer>
          </form>
        </div>
      </div>,
      document.body
    );

  return (
    <>
      {trigger}
      {modal}
    </>
  );
}
