import type { PlayerStatus } from '../audio/Player';
import type { Preferences } from '../domain/types';
import { Icon } from './Icon';
import { InstrumentPicker } from './InstrumentPicker';
import { ToggleChip } from './ui';

interface Props {
  status: PlayerStatus;
  prefs: Preferences;
  setPrefs(p: Partial<Preferences>): void;
  bpm: number;
  originalBpm: number;
  setBpm(bpm: number): void;
  progress: number;
  onSeek(fraction: number): void;
  onPlayPause(): void;
  onRestart(): void;
  onStop(): void;
  disabled: boolean;
  compact?: boolean;
}

const TEMPO_PRESETS = [0.5, 0.75, 1];

export function Transport(p: Props) {
  const { prefs, setPrefs, status } = p;
  const playing = status === 'playing';
  const loading = status === 'loading';
  const pct = Math.round((p.bpm / p.originalBpm) * 100);
  const modeLabel = prefs.playMelody
    ? prefs.metronome
      ? 'Melodía + metrónomo'
      : 'Solo melodía'
    : prefs.metronome
      ? 'Solo metrónomo · tocás vos'
      : 'Sin sonido · solo sigue la partitura';

  return (
    <section className={`transport ${p.compact ? 'transport--compact' : ''}`} aria-label="Reproductor">
      <div
        className="progress"
        role="slider"
        aria-label="Progreso"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p.progress * 100)}
        tabIndex={0}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          p.onSeek(Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)));
        }}
      >
        <div className="progress__fill" style={{ width: `${p.progress * 100}%` }} />
      </div>

      <div className="transport__row">
        <div className="transport__main">
          <button className="icon-btn icon-btn--soft" onClick={p.onRestart} disabled={p.disabled} title="Volver al inicio">
            <Icon name="restart" />
          </button>
          <button
            className={`play-btn ${playing ? 'is-playing' : ''} ${loading ? 'is-loading' : ''}`}
            onClick={p.onPlayPause}
            disabled={p.disabled}
            aria-label={playing ? 'Pausar' : 'Reproducir'}
            title="Reproducir / pausar (barra espaciadora)"
          >
            {loading ? <span className="spinner" /> : <Icon name={playing ? 'pause' : 'play'} size={30} />}
          </button>
          <button
            className="icon-btn icon-btn--soft"
            onClick={p.onStop}
            disabled={p.disabled || status === 'idle'}
            title="Detener"
          >
            <Icon name="stop" />
          </button>
        </div>

        <div className="tempo">
          <div className="tempo__top">
            <button className="round-btn" onClick={() => p.setBpm(p.bpm - 5)} aria-label="Más lento">
              <Icon name="minus" size={18} />
            </button>
            <div className="tempo__value">
              <strong>{p.bpm}</strong>
              <span>BPM</span>
            </div>
            <button className="round-btn" onClick={() => p.setBpm(p.bpm + 5)} aria-label="Más rápido">
              <Icon name="plus" size={18} />
            </button>
          </div>
          {!p.compact && (
            <input
              className="slider"
              type="range"
              min={30}
              max={Math.max(200, p.originalBpm * 1.5)}
              value={p.bpm}
              onChange={(e) => p.setBpm(Number(e.target.value))}
              aria-label="Tempo"
            />
          )}
          <div className="tempo__presets">
            {TEMPO_PRESETS.map((f) => {
              const v = Math.round(p.originalBpm * f);
              return (
                <button key={f} className={`mini-pill ${v === p.bpm ? 'is-on' : ''}`} onClick={() => p.setBpm(v)}>
                  {f === 1 ? 'Original' : `${Math.round(f * 100)}%`}
                </button>
              );
            })}
            {![50, 75, 100].includes(pct) && <span className="muted small">{pct}%</span>}
          </div>
        </div>

        <div className="transport__modes">
          <div className="modes__chips">
            <ToggleChip
              on={prefs.playMelody}
              onClick={() => setPrefs({ playMelody: !prefs.playMelody })}
              icon="note"
              label="Melodía"
              title="Escuchar la melodía"
            />
            <ToggleChip
              on={prefs.metronome}
              onClick={() => setPrefs({ metronome: !prefs.metronome })}
              icon="metronome"
              label="Metrónomo"
              tone="sun"
              title="Tic-tac en cada tiempo"
            />
            <ToggleChip
              on={prefs.countIn}
              onClick={() => setPrefs({ countIn: !prefs.countIn })}
              icon="sparkle"
              label="Cuenta"
              tone="mint"
              title="Un compás de cuenta antes de empezar"
            />
            <ToggleChip
              on={prefs.loop}
              onClick={() => setPrefs({ loop: !prefs.loop })}
              icon="loop"
              label="Repetir"
              tone="coral"
              title="Volver a empezar al terminar"
            />
          </div>
          <div className="modes__sub">
            {prefs.playMelody ? (
              <InstrumentPicker value={prefs.instrumentId} onChange={(id) => setPrefs({ instrumentId: id })} />
            ) : null}
            <span className="mode-label">{modeLabel}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
