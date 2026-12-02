/** General MIDI programs (0-based) served by the free FluidR3 soundfont that abcjs uses. */
export interface Instrument {
  id: string;
  name: string;
  emoji: string;
  program: number;
}

export const INSTRUMENTS: Instrument[] = [
  { id: 'ocarina', name: 'Ocarina', emoji: '🪈', program: 79 },
  { id: 'piano', name: 'Piano', emoji: '🎹', program: 0 },
  { id: 'flute', name: 'Flauta', emoji: '🎶', program: 73 },
  { id: 'recorder', name: 'Flauta dulce', emoji: '🎵', program: 74 },
  { id: 'panflute', name: 'Flauta de pan', emoji: '🌬️', program: 75 },
  { id: 'whistle', name: 'Silbido', emoji: '😗', program: 78 },
  { id: 'musicbox', name: 'Caja musical', emoji: '🎁', program: 10 },
  { id: 'marimba', name: 'Marimba', emoji: '🥢', program: 12 },
  { id: 'guitar', name: 'Guitarra', emoji: '🎸', program: 24 },
  { id: 'violin', name: 'Violín', emoji: '🎻', program: 40 },
  { id: 'clarinet', name: 'Clarinete', emoji: '🎷', program: 71 },
  { id: 'harmonica', name: 'Armónica', emoji: '🎼', program: 22 },
];

export function getInstrument(id: string): Instrument {
  return INSTRUMENTS.find((i) => i.id === id) ?? INSTRUMENTS[0];
}
