import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import type { User } from '../domain/types';
import { Icon } from './Icon';

function Avatar({ user, size = 36 }: { user: User; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (user.photoURL && !broken) {
    return (
      <img
        className="avatar avatar--img"
        src={user.photoURL}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <span className="avatar" style={{ background: user.avatarColor, width: size, height: size }}>
      {user.displayName.slice(0, 1).toUpperCase()}
    </span>
  );
}

const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5Z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44Z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5Z" />
  </svg>
);

/** Topbar account control: "Entrar" for guests, avatar + menu when signed in. */
export function AccountMenu() {
  const { user, canSignIn, authBusy, signIn, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!user) return null;
  const guest = user.provider === 'local';

  if (guest && canSignIn) {
    return (
      <button
        className="btn btn--ghost account-signin"
        onClick={() => void signIn()}
        disabled={authBusy}
        title="Entrá con Google para guardar tus canciones en la nube y verlas en cualquier dispositivo"
      >
        {authBusy ? <span className="spinner spinner--dark" /> : <GoogleG />}
        <span className="hide-sm">Entrar</span>
      </button>
    );
  }

  return (
    <div className="popover-anchor" ref={ref}>
      <button
        className="account-btn"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={guest ? `${user.displayName} (invitado)` : user.displayName}
      >
        <Avatar user={user} />
        {authBusy && <span className="account-btn__busy spinner spinner--dark" />}
      </button>
      {open && (
        <div className="popover popover--down popover--right menu account-menu">
          <div className="account-menu__head">
            <Avatar user={user} size={44} />
            <div>
              <strong>{user.displayName}</strong>
              {user.email && <span className="muted small">{user.email}</span>}
            </div>
          </div>
          <p className="account-menu__note small">
            {guest ? (
              <>Tus canciones se guardan solo en este navegador.</>
            ) : (
              <>
                <Icon name="check" size={16} /> Tus canciones se guardan en tu cuenta y las ves en cualquier dispositivo.
              </>
            )}
          </p>
          {!guest && (
            <button
              className="menu__item"
              onClick={() => {
                setOpen(false);
                void signOut();
              }}
            >
              <span className="menu__icon">
                <Icon name="user" />
              </span>
              <span>
                <strong>Cerrar sesión</strong>
                <span className="muted small">Volvés al modo invitado de este navegador</span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
