import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TuneObject } from 'abcjs';
import { useApp } from './state/AppContext';
import { Player, defaultBpm, type PlayerStatus, type PlayOptions } from './audio/Player';
import { ScoreView, type RenderResult } from './components/ScoreView';
import { CodeEditor } from './components/CodeEditor';
import { Transport } from './components/Transport';
import { Library } from './components/Library';
import { ImportDialog } from './components/ImportDialog';
import { HelpDialog } from './components/HelpDialog';
import { OcarinaChart } from './components/OcarinaChart';
import { ExportMenu, type ExportAction } from './components/ExportMenu';
import { Icon } from './components/Icon';
import { useToast } from './components/ui';
import { getInstrument } from './domain/instruments';
import { getHeader, joinTunes, setTitle } from './domain/abc';
import { midiToName, midiOctave } from './domain/noteNames';
import type { NoteNaming } from './domain/types';
import { copyText, downloadAbc, downloadBlob, downloadMidi } from './export/files';

type View = 'edit' | 'practice';

interface BeatInfo {
  beatInMeasure: number;
  beatsPerMeasure: number;
  intro: boolean;
  introBeatsLeft: number;
}

export default function App() {
  const app = useApp();
  const { current, prefs, setPrefs, songs } = app;
  const toast = useToast();

  const [view, setView] = useState<View>(() => (localStorage.getItem('tonada:view') as View) || 'edit');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [ocarinaOpen, setOcarinaOpen] = useState(false);

  const [tune, setTune] = useState<TuneObject | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [beat, setBeat] = useState<BeatInfo | null>(null);
  const [nowMidi, setNowMidi] = useState<number[]>([]);

  const scoreWrapRef = useRef<HTMLDivElement>(null);
  const highlighted = useRef<Element[]>([]);
  const progressRef = useRef(0);

  useEffect(() => localStorage.setItem('tonada:view', view), [view]);

  // ---- theme ----
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      root.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [prefs.theme]);

  // ---- player ----
  const clearHighlight = () => {
    highlighted.current.forEach((el) => el.classList.remove('is-playing'));
    highlighted.current = [];
  };

  const player = useMemo(
    () =>
      new Player({
        onStatus: (s) => {
          setStatus(s);
          if (s === 'idle') setBeat(null);
        },
        onNote: (ev) => {
          clearHighlight();
          if (!ev) {
            setNowMidi([]);
            return;
          }
          ev.elements.forEach((el) => el.classList.add('is-playing'));
          highlighted.current = ev.elements;
          if (ev.midi.length) setNowMidi(ev.midi);
          followScroll(ev.elements[0], scoreWrapRef.current);
        },
        onBeat: (b) => setBeat(b),
        onProgress: (f) => {
          progressRef.current = f;
          setProgress(f);
        },
        onError: (m) => toast(m, 'error'),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => () => player.stop(), [player]);

  const onRender = useCallback(
    (r: RenderResult) => {
      setTune(r.tune);
      setWarnings(r.warnings);
      highlighted.current = [];
    },
    [],
  );

  useEffect(() => player.setTune(tune), [player, tune]);

  // ---- tempo ----
  const originalBpm = tune ? defaultBpm(tune) : 90;
  const bpm = current?.practiceBpm ?? originalBpm;

  const playOptions = useCallback(
    (override?: Partial<PlayOptions>): PlayOptions => ({
      program: getInstrument(prefs.instrumentId).program,
      playMelody: prefs.playMelody,
      metronome: prefs.metronome,
      countIn: prefs.countIn,
      loop: prefs.loop,
      bpm,
      transpose: prefs.transpose,
      ...override,
    }),
    [prefs, bpm],
  );

  // When settings change mid-play, restart from the same spot with new settings.
  const optsKey = JSON.stringify(playOptions());
  const lastOptsKey = useRef(optsKey);
  useEffect(() => {
    if (lastOptsKey.current === optsKey) return;
    lastOptsKey.current = optsKey;
    if (player.getStatus() === 'playing') void player.play(playOptions({ countIn: false }), progressRef.current);
    else if (player.getStatus() === 'paused') player.stop();
  }, [optsKey, player, playOptions]);

  const setBpm = (v: number) => {
    if (!current) return;
    const clamped = Math.max(30, Math.min(300, Math.round(v)));
    void app.updateSong(current.id, { practiceBpm: clamped === originalBpm ? undefined : clamped });
  };

  const playPause = useCallback(() => {
    const s = player.getStatus();
    if (s === 'playing') player.pause();
    else if (s === 'paused') player.resume();
    else if (s === 'idle') void player.play(playOptions());
  }, [player, playOptions]);

  const restart = () => {
    player.stop();
    void player.play(playOptions());
  };

  // Seeking restarts from that spot (no count-in) so audio & cursor stay in sync.
  const seek = (f: number) => void player.play(playOptions({ countIn: false }), f);

  // Stop when switching songs.
  useEffect(() => {
    player.stop();
  }, [current?.id, player]);

  // Space bar = play/pause (unless typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const t = e.target as HTMLElement;
      if (t.closest('.cm-editor, input, textarea, select, button, [contenteditable]')) return;
      e.preventDefault();
      playPause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playPause]);

  // ---- export actions ----
  const title = current?.title ?? 'Tonada';
  const exportActions: ExportAction[] = current
    ? [
        {
          icon: 'file',
          label: 'PDF',
          hint: 'Partitura lista para imprimir',
          run: async () => {
            const { exportPdf } = await import('./export/pdf');
            await exportPdf(current.abc, title, { transpose: prefs.transpose, noteNaming: prefs.noteNaming });
            toast('PDF descargado');
          },
        },
        {
          icon: 'code',
          label: 'Archivo .abc',
          hint: 'Texto para guardar o compartir',
          run: () => downloadAbc(current.abc, title),
        },
        {
          icon: 'copy',
          label: 'Copiar código ABC',
          hint: 'Para pegar en un chat o nota',
          run: async () => {
            (await copyText(current.abc)) && toast('Código copiado');
          },
        },
        {
          icon: 'midi',
          label: 'MIDI',
          hint: `Con ${getInstrument(prefs.instrumentId).name.toLowerCase()} a ${bpm} BPM`,
          run: () => downloadMidi(current.abc, title, getInstrument(prefs.instrumentId).program, bpm, prefs.transpose),
        },
        {
          icon: 'library',
          label: 'Toda mi biblioteca',
          hint: `${songs.length} canciones en un solo .abc`,
          run: () =>
            downloadBlob(
              new Blob([joinTunes(songs.map((s) => s.abc))], { type: 'text/plain;charset=utf-8' }),
              'tonada-biblioteca.abc',
            ),
        },
      ]
    : [];

  if (!app.ready) {
    return (
      <div className="boot">
        <div className="logo-mark logo-mark--lg">♪</div>
      </div>
    );
  }

  const naming = prefs.noteNaming;
  const noteNow = nowMidi.length ? Math.max(...nowMidi) : null;
  const meta = current ? [getHeader(current.abc, 'K') && `Tonalidad ${getHeader(current.abc, 'K')}`, getHeader(current.abc, 'M') && `Compás ${getHeader(current.abc, 'M')}`].filter(Boolean).join(' · ') : '';

  return (
    <div className={`app app--${view}`}>
      <header className="topbar">
        <div className="topbar__left">
          <a className="brand" href="/" onClick={(e) => e.preventDefault()}>
            <span className="logo-mark">♪</span>
            <span className="brand__name">Tonada</span>
          </a>
          <button className="btn btn--ghost" onClick={() => setLibraryOpen(true)}>
            <Icon name="library" /> <span className="hide-sm">Canciones</span>
          </button>
        </div>

        <div className="segmented" role="tablist" aria-label="Modo">
          <button role="tab" aria-selected={view === 'edit'} className={view === 'edit' ? 'is-on' : ''} onClick={() => setView('edit')}>
            <Icon name="code" size={18} /> Escribir
          </button>
          <button role="tab" aria-selected={view === 'practice'} className={view === 'practice' ? 'is-on' : ''} onClick={() => setView('practice')}>
            <Icon name="eye" size={18} /> Practicar
          </button>
        </div>

        <div className="topbar__right">
          <button className="btn btn--ghost" onClick={() => setImportOpen(true)}>
            <Icon name="upload" /> <span className="hide-sm">Importar</span>
          </button>
          <ExportMenu actions={exportActions} />
          <ExportMenu
            icon="help"
            label="Ayuda"
            iconOnly
            actions={[
              { icon: 'code', label: 'Cómo escribir música con código', hint: 'Chuleta de notación ABC', run: () => setHelpOpen(true) },
              { icon: 'note', label: 'Cómo tocar la ocarina', hint: 'Digitaciones de la ocarina de 12 agujeros', run: () => setOcarinaOpen(true) },
            ]}
          />
          <button
            className="icon-btn"
            onClick={() => setPrefs({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' })}
            title="Tema claro / oscuro"
          >
            <Icon name={document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          {app.user && (
            <span className="avatar" style={{ background: app.user.avatarColor }} title={`${app.user.displayName} (local)`}>
              {app.user.displayName.slice(0, 1)}
            </span>
          )}
        </div>
      </header>

      {!current ? (
        <main className="empty-state">
          <div className="logo-mark logo-mark--lg">♪</div>
          <h1>Tu biblioteca está vacía</h1>
          <p className="muted">Creá una canción nueva o importá una desde un chatbot.</p>
          <div className="row">
            <button className="btn btn--primary" onClick={() => void app.createSong()}>
              <Icon name="plus" /> Nueva canción
            </button>
            <button className="btn btn--ghost" onClick={() => setImportOpen(true)}>
              <Icon name="upload" /> Importar
            </button>
          </div>
        </main>
      ) : (
        <main className="workspace">
          {view === 'edit' && (
            <section className="panel editor-panel" aria-label="Código">
              <header className="panel__head">
                <span className="eyebrow">Código ABC</span>
                <button className="link-btn" onClick={() => setHelpOpen(true)}>
                  <Icon name="help" size={16} /> Chuleta
                </button>
              </header>
              <div className="editor-wrap">
                <CodeEditor key={current.id} value={current.abc} onChange={app.updateCurrentAbc} />
              </div>
              {warnings.length > 0 && (
                <div className="warnings" role="status">
                  <strong>Revisá esto:</strong>
                  <ul>
                    {warnings.slice(0, 4).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          <section className="panel score-panel" aria-label="Partitura">
            <header className="score-head">
              <div className="score-head__title">
                <input
                  className="title-input"
                  value={current.title}
                  onChange={(e) => app.updateCurrentAbc(setTitle(current.abc, e.target.value))}
                  aria-label="Título"
                />
                <span className="muted small">{meta}</span>
              </div>
              <div className="score-tools">
                <NamingSwitch value={naming} onChange={(n) => setPrefs({ noteNaming: n })} />
                <div className="stepper" title="Transponer (semitonos)">
                  <button onClick={() => setPrefs({ transpose: prefs.transpose - 1 })} aria-label="Bajar un semitono">−</button>
                  <span>{prefs.transpose > 0 ? `+${prefs.transpose}` : prefs.transpose} st</span>
                  <button onClick={() => setPrefs({ transpose: prefs.transpose + 1 })} aria-label="Subir un semitono">+</button>
                </div>
                <div className="stepper" title="Tamaño de la partitura">
                  <button onClick={() => setPrefs({ scoreZoom: Math.max(0.6, +(prefs.scoreZoom - 0.15).toFixed(2)) })} aria-label="Achicar">
                    <Icon name="zoomOut" size={16} />
                  </button>
                  <span>{Math.round(prefs.scoreZoom * 100)}%</span>
                  <button onClick={() => setPrefs({ scoreZoom: Math.min(2, +(prefs.scoreZoom + 0.15).toFixed(2)) })} aria-label="Agrandar">
                    <Icon name="zoomIn" size={16} />
                  </button>
                </div>
              </div>
            </header>

            {view === 'practice' && (
              <div className="now-strip" aria-live="off">
                <div className={`now-note ${noteNow !== null && status === 'playing' ? 'is-live' : ''}`}>
                  <span className="now-note__label">Ahora</span>
                  <span className="now-note__name">
                    {noteNow !== null ? midiToName(noteNow, naming === 'off' ? 'solfege' : naming) : '—'}
                  </span>
                  {noteNow !== null && <span className="now-note__oct">{midiOctave(noteNow)}</span>}
                </div>
                <BeatDots beat={beat} fallback={tune ? undefined : 4} />
                <p className="now-hint muted">
                  {status === 'idle'
                    ? 'Tocá ▶ o la barra espaciadora. Hacé clic en una nota para empezar desde ahí.'
                    : beat?.intro
                      ? 'Preparate…'
                      : prefs.playMelody
                        ? 'Seguí la melodía'
                        : '¡Tu turno! Tocá vos'}
                </p>
              </div>
            )}

            {beat?.intro && status === 'playing' && (
              <div className="countin">
                <span key={beat.introBeatsLeft}>{beat.introBeatsLeft}</span>
              </div>
            )}
            <div className="score-wrap" ref={scoreWrapRef}>
              <div className="paper">
                <ScoreView
                  abc={current.abc}
                  zoom={prefs.scoreZoom}
                  transpose={prefs.transpose}
                  noteNaming={naming}
                  onRender={onRender}
                  onNoteClick={seek}
                />
              </div>
            </div>
          </section>
        </main>
      )}

      {current && (
        <Transport
          status={status}
          prefs={prefs}
          setPrefs={setPrefs}
          bpm={bpm}
          originalBpm={originalBpm}
          setBpm={setBpm}
          progress={progress}
          onSeek={seek}
          onPlayPause={playPause}
          onRestart={restart}
          onStop={() => player.stop()}
          disabled={!tune}
        />
      )}

      <Library open={libraryOpen} onClose={() => setLibraryOpen(false)} onImport={() => setImportOpen(true)} />
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <OcarinaChart open={ocarinaOpen} onClose={() => setOcarinaOpen(false)} />
    </div>
  );
}

function NamingSwitch({ value, onChange }: { value: NoteNaming; onChange(n: NoteNaming): void }) {
  const opts: { v: NoteNaming; label: string }[] = [
    { v: 'off', label: 'Sin nombres' },
    { v: 'solfege', label: 'Do Re Mi' },
    { v: 'letters', label: 'C D E' },
  ];
  return (
    <div className="mini-seg" role="radiogroup" aria-label="Nombres de notas">
      {opts.map((o) => (
        <button key={o.v} role="radio" aria-checked={value === o.v} className={value === o.v ? 'is-on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function BeatDots({ beat, fallback }: { beat: BeatInfo | null; fallback?: number }) {
  const n = beat?.beatsPerMeasure ?? fallback ?? 4;
  return (
    <div className="beat-dots" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={`beat-dot ${beat && beat.beatInMeasure === i ? (i === 0 ? 'is-accent' : 'is-on') : ''} ${beat?.intro ? 'is-intro' : ''}`}
        />
      ))}
    </div>
  );
}

/** Keep the playing note comfortably visible (vertical auto-scroll). */
function followScroll(el: Element | undefined, container: HTMLElement | null) {
  if (!el || !container) return;
  const line = (el as SVGElement).ownerSVGElement ?? el;
  const r = line.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  const margin = c.height * 0.2;
  if (r.top < c.top + 8 || r.bottom > c.bottom - margin) {
    container.scrollBy({ top: r.top - c.top - c.height * 0.25, behavior: 'smooth' });
  }
}
