/**
 * Helpers around ABC notation text (https://abcnotation.com/wiki/abc:standard:v2.1).
 * ABC is plain text, so it is ideal to paste from / to chatbots.
 */

const HEADER_RE = /^[A-Za-z]:/;

/** Get the T: title of a tune (first one). */
export function getTitle(abc: string): string {
  const m = abc.match(/^T:\s*(.+)$/m);
  return m ? m[1].trim() : 'Sin título';
}

/** Replace (or insert) the first T: line. */
export function setTitle(abc: string, title: string): string {
  if (/^T:.*$/m.test(abc)) return abc.replace(/^T:.*$/m, `T:${title}`);
  if (/^X:.*$/m.test(abc)) return abc.replace(/^(X:.*)$/m, `$1\nT:${title}`);
  return `X:1\nT:${title}\n${abc}`;
}

/** Read the Q: tempo as beats per minute, if present. */
export function getHeader(abc: string, field: string): string | undefined {
  const m = abc.match(new RegExp(`^${field}:\\s*(.+)$`, 'm'));
  return m ? m[1].trim() : undefined;
}

/**
 * Extract one or more ABC tunes from arbitrary pasted text
 * (e.g. a chatbot answer with prose and ``` code fences around it).
 */
export function extractTunes(raw: string): string[] {
  let text = raw.replace(/\r\n?/g, '\n');

  // Prefer content inside code fences if there are any containing a K: line.
  const fences = [...text.matchAll(/```[a-zA-Z]*\n([\s\S]*?)```/g)].map((m) => m[1]);
  const abcFences = fences.filter((f) => /^K:/m.test(f));
  if (abcFences.length > 0) text = abcFences.join('\n\n');

  const lines = text.split('\n');
  const tunes: string[] = [];
  let current: string[] | null = null;

  const flush = () => {
    if (current && current.some((l) => /^K:/.test(l))) {
      tunes.push(trimTune(current.join('\n')));
    }
    current = null;
  };

  for (const line of lines) {
    const l = line.replace(/\s+$/, '');
    if (/^X:/.test(l)) {
      flush();
      current = [l];
      continue;
    }
    if (!current) {
      // Tune without X: header — start at the first header line (T:, M:, K:...)
      if (HEADER_RE.test(l) && !/^(https?|ftp):/i.test(l)) {
        current = ['X:1', l];
      }
      continue;
    }
    current.push(l);
  }
  flush();

  return tunes.map(ensureX);
}

function trimTune(t: string): string {
  // Drop trailing prose lines after the music (lines that look like sentences).
  const lines = t.split('\n');
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.join('\n');
}

function ensureX(t: string): string {
  return /^X:/m.test(t) ? t : `X:1\n${t}`;
}

/** Join many tunes in a single .abc "songbook" file, renumbering X: fields. */
export function joinTunes(tunes: string[]): string {
  return tunes
    .map((t, i) => t.replace(/^X:.*$/m, `X:${i + 1}`))
    .join('\n\n');
}

export function slugify(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'cancion'
  );
}

/** Instructions to paste into any chatbot so it answers in a format Tonada can import. */
export const CHATBOT_PROMPT = `Quiero que escribas una canción en notación ABC (estándar ABC v2.1) para practicar con un instrumento melódico (ocarina de 12 agujeros en Do).

Reglas:
1. Respondé SOLO con un bloque de código que contenga el ABC, sin explicación.
2. Incluí estos encabezados en este orden: X:1, T: (título), C: (autor o "Tradicional"), M: (compás), L: (duración base), Q: (tempo, p. ej. Q:1/4=90), K: (tonalidad).
3. Una sola voz/melodía. Sin acordes entre comillas ("C", "G7"), sin letra (w:) y sin múltiples voces (V:).
4. Rango recomendado: desde A, (La grave) hasta f (Fa agudo). Preferí tonalidades simples: C, G, F o Am.
5. Separá los compases con | y terminá con |]. Poné 4 compases por línea.
6. Verificá que cada compás sume exactamente la duración del compás (M:). Si la canción empieza con anacrusa, el primer y último compás deben completarse entre sí.

Recordatorio de sintaxis:
- Notas: C D E F G A B (octava central), c d e f g a b (octava aguda), A, B, (octava grave).
- Duración relativa a L: C2 = doble, C/ o C/2 = mitad, C3/2 = con puntillo, C4 = cuádruple.
- Silencio: z (z2, z/ ...). Sostenido: ^F. Bemol: _B. Becuadro: =F.
- Ligadura de prolongación: C2- C. Repetición: |: ... :|.

La canción es: `;

export interface CheatRow {
  code: string;
  meaning: string;
}

export const CHEATSHEET: { group: string; rows: CheatRow[] }[] = [
  {
    group: 'Encabezados',
    rows: [
      { code: 'X:1', meaning: 'Número de canción (va primero)' },
      { code: 'T:Título', meaning: 'Título' },
      { code: 'M:4/4', meaning: 'Compás (3/4, 6/8, 2/4…)' },
      { code: 'L:1/4', meaning: 'Duración base: 1/4 = negra' },
      { code: 'Q:1/4=90', meaning: 'Tempo: 90 negras por minuto' },
      { code: 'K:C', meaning: 'Tonalidad (C, G, F, Am…). Va último' },
    ],
  },
  {
    group: 'Notas',
    rows: [
      { code: 'C D E F G A B', meaning: 'Do Re Mi Fa Sol La Si (octava central)' },
      { code: 'c d e f g a b', meaning: 'Octava aguda' },
      { code: "c' d'", meaning: 'Dos octavas arriba' },
      { code: 'A, B,', meaning: 'Octava grave' },
      { code: '^F  _B  =F', meaning: 'Sostenido · bemol · becuadro' },
    ],
  },
  {
    group: 'Duraciones (con L:1/4)',
    rows: [
      { code: 'C', meaning: 'Negra (1 tiempo)' },
      { code: 'C2', meaning: 'Blanca (2 tiempos)' },
      { code: 'C4', meaning: 'Redonda (4 tiempos)' },
      { code: 'C/  o  C/2', meaning: 'Corchea (½ tiempo)' },
      { code: 'C/4', meaning: 'Semicorchea' },
      { code: 'C3/2', meaning: 'Negra con puntillo' },
      { code: 'z  z2', meaning: 'Silencio de negra · de blanca' },
    ],
  },
  {
    group: 'Estructura',
    rows: [
      { code: '|', meaning: 'Barra de compás' },
      { code: '|]', meaning: 'Final' },
      { code: '|: … :|', meaning: 'Repetición' },
      { code: 'C2- C', meaning: 'Ligadura (nota prolongada)' },
      { code: '(3CDE', meaning: 'Tresillo' },
      { code: '% texto', meaning: 'Comentario (no suena)' },
    ],
  },
];
