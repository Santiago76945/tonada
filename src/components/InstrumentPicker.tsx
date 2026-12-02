import { useEffect, useRef, useState } from 'react';
import { INSTRUMENTS, getInstrument } from '../domain/instruments';
import { Icon } from './Icon';

export function InstrumentPicker({ value, onChange, disabled }: { value: string; onChange(id: string): void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = getInstrument(value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="popover-anchor" ref={ref}>
      <button
        className="instrument-btn"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Cambiar instrumento"
      >
        <span className="instrument-btn__emoji">{current.emoji}</span>
        <span className="instrument-btn__name">{current.name}</span>
        <Icon name="chevron" size={16} />
      </button>
      {open && (
        <div className="popover popover--up instrument-grid" role="listbox">
          <p className="popover__title">¿Con qué instrumento querés escucharla?</p>
          <div className="instrument-grid__items">
            {INSTRUMENTS.map((i) => (
              <button
                key={i.id}
                role="option"
                aria-selected={i.id === value}
                className={`instrument-card ${i.id === value ? 'is-active' : ''}`}
                onClick={() => {
                  onChange(i.id);
                  setOpen(false);
                }}
              >
                <span className="instrument-card__emoji">{i.emoji}</span>
                <span>{i.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
