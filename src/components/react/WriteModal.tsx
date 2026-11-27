import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { copyToClipboard } from '../../scripts/clipboard';

const EMAIL = 'ilyagarishev@gmail.com'; // «Мой email» в модалке

interface Props {
  /** primary — пилюля на странице автора, compose — кнопка в сайдбаре, header — иконка в мобильной шапке */
  variant?: 'primary' | 'compose' | 'header';
}

export default function WriteModal({ variant = 'primary' }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [flash, setFlash] = useState(false);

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
    setCopied(false);
    setOpen(true);
  };

  const copyEmail = async () => {
    // копируем через общий хелпер: он прячет textarea, иначе Safari
    // скроллит страницу к ней и интерфейс прыгает
    await copyToClipboard(EMAIL);
    setCopied(true);
    setFlash(true);
    setTimeout(() => setFlash(false), 1700);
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
    ) : variant === 'header' ? (
      <button type="button" className="header-mail" onClick={openModal} aria-label="Написать автору">
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
        </svg>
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
        <div className="modal-dialog" role="dialog" aria-modal="true" aria-label="Email автора">
          <div className="modal-email">
            <div className="modal-email-row">
              <p className="modal-alt">
                Почта: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              </p>
              <span className="modal-copy-wrap">
                <button
                  className={`modal-copy${copied ? ' is-copied' : ''}`}
                  type="button"
                  onClick={copyEmail}
                  disabled={copied}
                  aria-label="Скопировать email"
                >
                  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="9" y="9" width="11" height="11" rx="2" />
                    <path d="M5.5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5v1" />
                  </svg>
                </button>
                {flash && (
                  <span className="copy-flash" aria-hidden="true">
                    Email скопирован
                  </span>
                )}
              </span>
            </div>
          </div>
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
