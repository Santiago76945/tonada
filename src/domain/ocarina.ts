/**
 * 12-hole Alto C ocarina fingerings (most common Asian / Taiwanese layout).
 * 1 = covered, 0 = open, 0.5 = half-covered.
 *
 * Holes:
 *  - L1..L4  left index, middle, ring, pinky (top)
 *  - R1..R4  right index, middle, ring, pinky (top)
 *  - LT, RT  left / right thumb (underneath)
 *  - LS, RS  small sub-holes next to the left / right middle finger
 *            (covered by sliding the middle finger down so its pad covers both)
 */
export type HoleId = 'L1' | 'L2' | 'L3' | 'L4' | 'R1' | 'R2' | 'R3' | 'R4' | 'LT' | 'RT' | 'LS' | 'RS';
export type HoleState = 0 | 0.5 | 1;
export type Fingering = Record<HoleId, HoleState>;

export interface OcarinaNote {
  id: string;
  /** Spanish name, e.g. "Do agudo". */
  name: string;
  letter: string;
  /** How you write it in Tonada (ABC), low C of the ocarina = "C". */
  abc: string;
  /** Sounding pitch of an Alto C ocarina (low C = C5). */
  midi: number;
  accidental: boolean;
  register: 'sub' | 'low' | 'high';
  fingering: Fingering;
  tip?: string;
}

const ALL_MAIN: Fingering = {
  L1: 1, L2: 1, L3: 1, L4: 1, R1: 1, R2: 1, R3: 1, R4: 1, LT: 1, RT: 1, LS: 0, RS: 0,
};
const f = (patch: Partial<Fingering>): Fingering => ({ ...ALL_MAIN, ...patch });
/** Left pinky + both thumbs; everything else open (starting point of the high register). */
const HIGH_BASE: Fingering = {
  L1: 0, L2: 0, L3: 0, L4: 1, R1: 0, R2: 0, R3: 0, R4: 0, LT: 1, RT: 1, LS: 0, RS: 0,
};
const h = (patch: Partial<Fingering>): Fingering => ({ ...HIGH_BASE, ...patch });
const RIGHT_OPEN = { R1: 0, R2: 0, R3: 0, R4: 0 } as const;

export const OCARINA_NOTES: OcarinaNote[] = [
  { id: 'A3', name: 'La grave', letter: 'A', abc: 'A,', midi: 69, accidental: false, register: 'sub',
    fingering: f({ LS: 1, RS: 1 }), tip: 'Todo tapado y además los dos subagujeros: deslizá los dedos medios hacia abajo.' },
  { id: 'B3', name: 'Si grave', letter: 'B', abc: 'B,', midi: 71, accidental: false, register: 'sub',
    fingering: f({ RS: 1 }), tip: 'Todo tapado + el subagujero derecho (dedo medio derecho).' },
  { id: 'C4', name: 'Do', letter: 'C', abc: 'C', midi: 72, accidental: false, register: 'low',
    fingering: f({}), tip: 'Los 10 agujeros principales tapados. Soplá suave.' },
  { id: 'C#4', name: 'Do♯', letter: 'C♯', abc: '^C', midi: 73, accidental: true, register: 'low',
    fingering: f({ R4: 0.5 }), tip: 'Como Do, pero destapá la mitad del agujero del meñique derecho.' },
  { id: 'D4', name: 'Re', letter: 'D', abc: 'D', midi: 74, accidental: false, register: 'low',
    fingering: f({ R4: 0 }), tip: 'Levantá el meñique derecho.' },
  { id: 'D#4', name: 'Re♯', letter: 'D♯', abc: '^D', midi: 75, accidental: true, register: 'low',
    fingering: f({ R3: 0 }), tip: 'Levantá el anular derecho y dejá el meñique tapado.' },
  { id: 'E4', name: 'Mi', letter: 'E', abc: 'E', midi: 76, accidental: false, register: 'low',
    fingering: f({ R3: 0, R4: 0 }), tip: 'Levantá anular y meñique derechos.' },
  { id: 'F4', name: 'Fa', letter: 'F', abc: 'F', midi: 77, accidental: false, register: 'low',
    fingering: f({ R2: 0, R3: 0, R4: 0 }), tip: 'De la mano derecha solo queda el índice.' },
  { id: 'F#4', name: 'Fa♯', letter: 'F♯', abc: '^F', midi: 78, accidental: true, register: 'low',
    fingering: f({ R1: 0, R3: 0, R4: 0 }), tip: 'De la mano derecha solo queda el dedo medio.' },
  { id: 'G4', name: 'Sol', letter: 'G', abc: 'G', midi: 79, accidental: false, register: 'low',
    fingering: f(RIGHT_OPEN), tip: 'Mano derecha arriba (solo el pulgar derecho sigue tapando).' },
  { id: 'G#4', name: 'Sol♯', letter: 'G♯', abc: '^G', midi: 80, accidental: true, register: 'low',
    fingering: f({ ...RIGHT_OPEN, L3: 0, R3: 1 }), tip: 'Como La, pero con el anular derecho tapado.' },
  { id: 'A4', name: 'La', letter: 'A', abc: 'A', midi: 81, accidental: false, register: 'low',
    fingering: f({ ...RIGHT_OPEN, L3: 0 }), tip: 'Desde Sol, levantá el anular izquierdo.' },
  { id: 'A#4', name: 'Si♭', letter: 'B♭', abc: '_B', midi: 82, accidental: true, register: 'low',
    fingering: f({ ...RIGHT_OPEN, L2: 0, L3: 0, R3: 1 }), tip: 'Como Si, pero con el anular derecho tapado.' },
  { id: 'B4', name: 'Si', letter: 'B', abc: 'B', midi: 83, accidental: false, register: 'low',
    fingering: f({ ...RIGHT_OPEN, L2: 0, L3: 0 }), tip: 'Quedan el índice y el meñique izquierdos + los dos pulgares.' },
  { id: 'C5', name: 'Do agudo', letter: 'C', abc: 'c', midi: 84, accidental: false, register: 'high',
    fingering: h({}), tip: 'Desde Si, levantá el índice izquierdo: solo meñique izquierdo + los dos pulgares. Soplá un poco más fuerte.' },
  { id: 'C#5', name: 'Do♯ agudo', letter: 'C♯', abc: '^c', midi: 85, accidental: true, register: 'high',
    fingering: h({ LT: 0, R3: 1 }), tip: 'Pulgar izquierdo arriba; tapá el anular derecho.' },
  { id: 'D5', name: 'Re agudo', letter: 'D', abc: 'd', midi: 86, accidental: false, register: 'high',
    fingering: h({ LT: 0 }), tip: 'Levantá el pulgar izquierdo: quedan meñique izquierdo + pulgar derecho.' },
  { id: 'D#5', name: 'Re♯ agudo', letter: 'D♯', abc: '^d', midi: 87, accidental: true, register: 'high',
    fingering: h({ LT: 0, RT: 0, L2: 1 }), tip: 'Ambos pulgares arriba; medio y meñique izquierdos tapados.' },
  { id: 'E5', name: 'Mi agudo', letter: 'E', abc: 'e', midi: 88, accidental: false, register: 'high',
    fingering: h({ LT: 0, RT: 0 }), tip: 'Ambos pulgares arriba: solo el meñique izquierdo tapa. Sostené la ocarina con el resto de la mano.' },
  { id: 'F5', name: 'Fa agudo', letter: 'F', abc: 'f', midi: 89, accidental: false, register: 'high',
    fingering: h({ LT: 0, RT: 0, L4: 0 }), tip: 'Todo destapado. Es la nota más aguda.' },
];
