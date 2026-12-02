import type { NoteNaming } from './types';

const SHARP_LETTERS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_LETTERS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const SHARP_SOLFEGE = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const FLAT_SOLFEGE = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

export function midiToName(midi: number, naming: NoteNaming, preferFlats = false): string {
  const pc = ((midi % 12) + 12) % 12;
  if (naming === 'letters') return (preferFlats ? FLAT_LETTERS : SHARP_LETTERS)[pc];
  return (preferFlats ? FLAT_SOLFEGE : SHARP_SOLFEGE)[pc];
}

export function midiOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}
