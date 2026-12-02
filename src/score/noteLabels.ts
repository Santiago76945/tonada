import type { TuneObject } from 'abcjs';
import type { NoteNaming } from '../domain/types';
import { midiToName } from '../domain/noteNames';

const SVG_NS = 'http://www.w3.org/2000/svg';

interface NoteEl {
  el_type: string;
  rest?: unknown;
  midiPitches?: { pitch: number }[];
  pitches?: { accidental?: string }[];
  abselem?: { elemset?: Element[] };
}

function keyPrefersFlats(tune: TuneObject): boolean {
  try {
    return (tune.getKeySignature().accidentals ?? []).some((a) => a.acc === 'flat');
  } catch {
    return false;
  }
}

/**
 * Writes note names (Do Re Mi / C D E) under every note, on one baseline per
 * system. Requires tune.setUpAudio() to have been called (fills midiPitches).
 * `inline` = put presentation attributes on the nodes (for PDF export).
 */
export function addNoteNames(tune: TuneObject, naming: NoteNaming, inline = false) {
  const flats = keyPrefersFlats(tune);
  const bySvg = new Map<SVGSVGElement, { x: number; bottom: number; label: string }[]>();

  for (const line of tune.lines) {
    for (const staff of line.staff ?? []) {
      for (const voice of staff.voices ?? []) {
        for (const raw of voice as unknown as NoteEl[]) {
          if (raw.el_type !== 'note' || raw.rest || !raw.midiPitches?.length) continue;
          const g = raw.abselem?.elemset?.[0] as SVGGraphicsElement | undefined;
          const svg = g?.ownerSVGElement;
          if (!g || !svg) continue;
          const head = (g.querySelector('.abcjs-notehead') as SVGGraphicsElement | null) ?? g;
          const hb = head.getBBox();
          const b = g.getBBox();
          const explicitFlat = raw.pitches?.some((p) => p.accidental === 'flat');
          const top = Math.max(...raw.midiPitches.map((p) => p.pitch));
          if (!bySvg.has(svg)) bySvg.set(svg, []);
          bySvg.get(svg)!.push({
            x: hb.x + hb.width / 2,
            bottom: b.y + b.height,
            label: midiToName(top, naming, flats || !!explicitFlat),
          });
        }
      }
    }
  }

  bySvg.forEach((notes, svg) => {
    let base = 0;
    svg.querySelectorAll('.abcjs-staff').forEach((s) => {
      const b = (s as SVGGraphicsElement).getBBox();
      base = Math.max(base, b.y + b.height);
    });
    for (const n of notes) base = Math.max(base, n.bottom);
    const y = base + 20;
    const layer = document.createElementNS(SVG_NS, 'g');
    layer.setAttribute('class', 'note-names');
    for (const n of notes) {
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('x', String(n.x));
      t.setAttribute('y', String(y));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('class', 'note-name');
      if (inline) {
        t.setAttribute('font-family', 'Helvetica');
        t.setAttribute('font-size', '11');
        t.setAttribute('fill', '#555555');
      }
      t.textContent = n.label;
      layer.appendChild(t);
    }
    svg.appendChild(layer);
    const vb = svg.viewBox.baseVal;
    if (vb && vb.height && y + 10 > vb.y + vb.height) {
      const newH = y + 12 - vb.y;
      svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${newH}`);
      if (inline) svg.setAttribute('height', String(newH));
    }
  });
}
