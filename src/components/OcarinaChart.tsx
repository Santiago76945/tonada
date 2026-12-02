import { useState } from 'react';
import * as abcjs from 'abcjs';
import { Modal } from './ui';
import { Icon } from './Icon';
import { OCARINA_NOTES, type Fingering, type HoleId, type HoleState, type OcarinaNote } from '../domain/ocarina';

interface HolePos {
  x: number;
  y: number;
  r: number;
  label: string;
  under?: boolean;
}

/** Schematic top view of a 12-hole ocarina, mouthpiece on the left. */
const HOLES: Record<HoleId, HolePos> = {
  L4: { x: 68, y: 76, r: 7, label: 'Me' },
  L3: { x: 89, y: 59, r: 8.5, label: 'A' },
  L2: { x: 113, y: 49, r: 9.5, label: 'M' },
  L1: { x: 138, y: 46, r: 9.5, label: 'Í' },
  R1: { x: 170, y: 46, r: 9.5, label: 'Í' },
  R2: { x: 195, y: 51, r: 9.5, label: 'M' },
  R3: { x: 217, y: 63, r: 8.5, label: 'A' },
  R4: { x: 233, y: 82, r: 7, label: 'Me' },
  LS: { x: 113, y: 69, r: 4, label: 'sub' },
  RS: { x: 195, y: 71, r: 4, label: 'sub' },
  LT: { x: 122, y: 106, r: 9, label: 'Pulgar izq.', under: true },
  RT: { x: 178, y: 106, r: 9, label: 'Pulgar der.', under: true },
};

function Hole({ id, state, labels }: { id: HoleId; state: HoleState; labels: boolean }) {
  const p = HOLES[id];
  const cls = state === 1 ? 'oc-hole is-closed' : state === 0.5 ? 'oc-hole is-half' : 'oc-hole';
  return (
    <g className={`${cls} ${p.under ? 'is-under' : ''}`}>
      <circle cx={p.x} cy={p.y} r={p.r} className="oc-hole__base" />
      {state === 0.5 && (
        <path className="oc-hole__fill" d={`M${p.x} ${p.y - p.r} A${p.r} ${p.r} 0 0 0 ${p.x} ${p.y + p.r} Z`} />
      )}
      {labels && (
        <text
          x={p.x}
          y={p.under ? p.y + p.r + 12 : id === 'LS' || id === 'RS' ? p.y + p.r + 9 : p.y - p.r - 5}
          className="oc-label"
          textAnchor="middle"
        >
          {p.label}
        </text>
      )}
    </g>
  );
}

export function OcarinaDiagram({ fingering, labels = false, className }: { fingering: Fingering; labels?: boolean; className?: string }) {
  return (
    <svg viewBox={labels ? '0 -10 262 160' : '0 18 262 112'} className={`oc-svg ${className ?? ''}`} role="img" aria-label={describe(fingering)}>
      {/* mouthpiece */}
      <rect x="4" y="82" width="52" height="26" rx="9" className="oc-body" />
      <rect x="10" y="91" width="22" height="6" rx="3" className="oc-windway" />
      {/* body */}
      <path className="oc-body" d="M46 80 C46 42 98 24 154 26 C212 28 252 50 252 82 C252 114 212 132 154 132 C98 132 46 118 46 80 Z" />
      <rect x="138" y="62" width="16" height="9" rx="2" className="oc-voicing" />
      {(Object.keys(HOLES) as HoleId[]).map((id) => (
        <Hole key={id} id={id} state={fingering[id]} labels={labels} />
      ))}
      {labels && (
        <>
          <text x="100" y="6" className="oc-hand" textAnchor="middle">Mano izquierda</text>
          <text x="203" y="6" className="oc-hand" textAnchor="middle">Mano derecha</text>
          <text x="30" y="122" className="oc-label" textAnchor="middle">boquilla</text>
        </>
      )}
    </svg>
  );
}

const FINGER_NAMES: Record<HoleId, string> = {
  L1: 'índice izquierdo', L2: 'medio izquierdo', L3: 'anular izquierdo', L4: 'meñique izquierdo',
  R1: 'índice derecho', R2: 'medio derecho', R3: 'anular derecho', R4: 'meñique derecho',
  LT: 'pulgar izquierdo', RT: 'pulgar derecho', LS: 'subagujero izquierdo', RS: 'subagujero derecho',
};

function describe(fg: Fingering): string {
  const closed = (Object.keys(fg) as HoleId[]).filter((k) => fg[k] === 1).map((k) => FINGER_NAMES[k]);
  const half = (Object.keys(fg) as HoleId[]).filter((k) => fg[k] === 0.5).map((k) => FINGER_NAMES[k]);
  if (!closed.length && !half.length) return 'Todos los agujeros destapados';
  return `Tapados: ${closed.join(', ') || 'ninguno'}${half.length ? `. A medias: ${half.join(', ')}` : ''}`;
}

let audioReady = false;
function playNote(midi: number) {
  try {
    if (!audioReady) {
      abcjs.synth.registerAudioContext();
      audioReady = true;
    }
    const ctx = abcjs.synth.activeAudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    void abcjs.synth.playEvent(
      [{ pitch: midi, volume: 105, start: 0, duration: 1.2, instrument: 79, gap: 0 }],
      undefined,
      1000,
    );
  } catch {
    /* audio is a nice-to-have here */
  }
}

const GROUPS: { register: OcarinaNote['register']; title: string; hint: string }[] = [
  { register: 'low', title: 'Octava principal', hint: 'Desde Do (todo tapado) vas destapando de a un dedo: primero la mano derecha, después la izquierda.' },
  { register: 'high', title: 'Notas agudas', hint: 'Desde Do agudo se levantan los pulgares. El meñique izquierdo ayuda a sostener la ocarina. Soplá un poco más fuerte.' },
  { register: 'sub', title: 'Notas graves (subagujeros)', hint: 'Por debajo del Do: además de todo tapado, cubrí los agujeritos chicos deslizando los dedos medios.' },
];

export function OcarinaChart({ open, onClose }: { open: boolean; onClose(): void }) {
  const [sharps, setSharps] = useState(false);
  const [legendFor, setLegendFor] = useState<OcarinaNote>(OCARINA_NOTES.find((n) => n.id === 'C5')!);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Digitaciones de ocarina"
      subtitle="Ocarina de 12 agujeros en Do (Alto C) · vista de frente, con la boquilla a la izquierda"
      wide
    >
      <div className="oc-legend">
        <div className="oc-legend__diagram">
          <OcarinaDiagram fingering={legendFor.fingering} labels />
          <p className="oc-legend__now">
            <strong>{legendFor.name}</strong> <span className="muted">· {legendFor.tip}</span>
          </p>
        </div>
        <div className="oc-legend__keys">
          <p className="eyebrow">Cómo leer el dibujo</p>
          <ul>
            <li><span className="oc-key is-closed" /> Tapado con el dedo</li>
            <li><span className="oc-key" /> Destapado</li>
            <li><span className="oc-key is-half" /> Tapado a medias</li>
            <li><span className="oc-key is-under" /> Agujero de abajo (pulgares)</li>
          </ul>
          <p className="muted small">
            <strong>Í</strong> índice · <strong>M</strong> medio · <strong>A</strong> anular · <strong>Me</strong> meñique ·{' '}
            <strong>sub</strong> subagujero chiquito
          </p>
          <label className="oc-switch">
            <input type="checkbox" checked={sharps} onChange={(e) => setSharps(e.target.checked)} />
            <span>Mostrar sostenidos y bemoles</span>
          </label>
        </div>
      </div>

      {GROUPS.map((g) => {
        const notes = OCARINA_NOTES.filter((n) => n.register === g.register && (sharps || !n.accidental));
        return (
          <section key={g.register} className="oc-group">
            <header>
              <h3>{g.title}</h3>
              <p className="muted small">{g.hint}</p>
            </header>
            <div className="oc-grid">
              {notes.map((n) => (
                <button
                  key={n.id}
                  className={`oc-card ${n.accidental ? 'is-accidental' : ''} ${legendFor.id === n.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setLegendFor(n);
                    playNote(n.midi);
                  }}
                  title={`${n.name}: ${n.tip ?? ''} (clic para escuchar)`}
                >
                  <span className="oc-card__head">
                    <strong>{n.name}</strong>
                    <span className="oc-card__abc">{n.letter} · <code>{n.abc}</code></span>
                  </span>
                  <OcarinaDiagram fingering={n.fingering} />
                  <span className="oc-card__play">
                    <Icon name="play" size={12} /> Escuchar
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}

      <p className="muted small oc-foot">
        Digitación del sistema de 12 agujeros más común (Taiwán/Asia). Algunas ocarinas, por ejemplo las de sistema japonés o
        italiano, ubican distinto los subagujeros o tocan diferente Mi y Fa agudos: si algo no te suena afinado, revisá la tabla
        que vino con tu ocarina. El código <code>c</code> es cómo se escribe esa nota en Tonada.
      </p>
    </Modal>
  );
}
