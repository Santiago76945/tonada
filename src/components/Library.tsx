import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { getHeader } from '../domain/abc';
import { TEMPLATES } from '../domain/templates';
import { Icon } from './Icon';

export function Library({ open, onClose, onImport }: { open: boolean; onClose(): void; onImport(): void }) {
  const { songs, current, selectSong, createSong, deleteSong, duplicateSong, updateSong } = useApp();
  const [q, setQ] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s ? songs.filter((x) => x.title.toLowerCase().includes(s)) : songs;
    return [...list].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
  }, [songs, q]);

  const missingTemplates = TEMPLATES.filter((t) => !songs.some((s) => s.title === t.title));

  return (
    <>
      <div className={`drawer-backdrop ${open ? 'is-open' : ''}`} onClick={onClose} />
      <aside className={`drawer ${open ? 'is-open' : ''}`} aria-hidden={!open} aria-label="Mis canciones">
        <header className="drawer__head">
          <h2>Mis canciones</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" />
          </button>
        </header>

        <div className="drawer__actions">
          <button
            className="btn btn--primary btn--block"
            onClick={async () => {
              await createSong();
              onClose();
            }}
          >
            <Icon name="plus" /> Nueva canción
          </button>
          <button
            className="btn btn--ghost btn--block"
            onClick={() => {
              onImport();
              onClose();
            }}
          >
            <Icon name="upload" /> Importar
          </button>
        </div>

        <label className="search">
          <Icon name="search" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar canción…" />
        </label>

        <ul className="song-list">
          {filtered.map((s) => {
            const meta = [getHeader(s.abc, 'K'), getHeader(s.abc, 'M')].filter(Boolean).join(' · ');
            const active = s.id === current?.id;
            return (
              <li key={s.id} className={`song-item ${active ? 'is-active' : ''}`}>
                <button
                  className="song-item__main"
                  onClick={() => {
                    selectSong(s.id);
                    onClose();
                  }}
                >
                  <span className="song-item__icon">♪</span>
                  <span className="song-item__text">
                    <strong>{s.title}</strong>
                    <span className="muted small">{meta || 'ABC'}</span>
                  </span>
                </button>
                <div className="song-item__tools">
                  <button
                    className={`icon-btn icon-btn--sm ${s.favorite ? 'is-fav' : ''}`}
                    title="Favorita"
                    onClick={() => updateSong(s.id, { favorite: !s.favorite })}
                  >
                    <Icon name="star" size={16} filled={!!s.favorite} />
                  </button>
                  <button className="icon-btn icon-btn--sm" title="Duplicar" onClick={() => duplicateSong(s.id)}>
                    <Icon name="copy" size={16} />
                  </button>
                  {confirmId === s.id ? (
                    <button
                      className="btn btn--danger btn--xs"
                      onClick={() => {
                        void deleteSong(s.id);
                        setConfirmId(null);
                      }}
                    >
                      ¿Borrar?
                    </button>
                  ) : (
                    <button className="icon-btn icon-btn--sm" title="Borrar" onClick={() => setConfirmId(s.id)}>
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {filtered.length === 0 && <li className="muted empty">No hay canciones que coincidan.</li>}
        </ul>

        {missingTemplates.length > 0 && (
          <div className="templates">
            <p className="eyebrow">Canciones de ejemplo</p>
            {missingTemplates.map((t) => (
              <button
                key={t.title}
                className="template-pill"
                onClick={async () => {
                  await createSong(t.abc);
                  onClose();
                }}
              >
                + {t.title}
              </button>
            ))}
          </div>
        )}
      </aside>
    </>
  );
}
