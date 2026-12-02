import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';

export interface ExportAction {
  icon: IconName;
  label: string;
  hint: string;
  run(): void | Promise<void>;
}

export function ExportMenu({ actions }: { actions: ExportAction[] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div className="popover-anchor" ref={ref}>
      <button className="btn btn--ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon name="download" /> <span className="hide-sm">Exportar</span>
      </button>
      {open && (
        <div className="popover popover--down popover--right menu">
          {actions.map((a) => (
            <button
              key={a.label}
              className="menu__item"
              disabled={busy !== null}
              onClick={async () => {
                setBusy(a.label);
                try {
                  await a.run();
                } finally {
                  setBusy(null);
                  setOpen(false);
                }
              }}
            >
              <span className="menu__icon">{busy === a.label ? <span className="spinner spinner--dark" /> : <Icon name={a.icon} />}</span>
              <span>
                <strong>{a.label}</strong>
                <span className="muted small">{a.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
