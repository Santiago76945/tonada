import { useEffect, useRef } from 'react';
import * as abcjs from 'abcjs';
import type { TuneObject } from 'abcjs';
import type { NoteNaming } from '../domain/types';
import { addNoteNames } from '../score/noteLabels';

export interface RenderResult {
  tune: TuneObject | null;
  warnings: string[];
}

interface Props {
  abc: string;
  zoom: number;
  transpose: number;
  noteNaming: NoteNaming;
  onRender(result: RenderResult): void;
  /** Click on a note: fraction of the song where it starts. */
  onNoteClick?(fraction: number): void;
  className?: string;
}

/** Renders ABC to SVG (one svg per system so long scores scroll & print nicely). */
export function ScoreView({ abc, zoom, transpose, noteNaming, onRender, onNoteClick, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onRenderRef = useRef(onRender);
  onRenderRef.current = onRender;
  const onClickRef = useRef(onNoteClick);
  onClickRef.current = onNoteClick;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let tune: TuneObject | null = null;
    let warnings: string[] = [];
    let charByEl = new Map<Element, number>();
    // Own click handling: abcjs' clickListener mis-maps clicks with oneSvgPerLine.
    const onClick = (e: MouseEvent) => {
      if (!tune) return;
      const target = e.target as Element;
      let g: Element | null = target.closest('.abcjs-note');
      if (!g) {
        // Clicked near (not exactly on) a note: pick the horizontally closest one on that system.
        const svg = target.closest('svg');
        let best = Infinity;
        charByEl.forEach((_, note) => {
          if ((note as SVGElement).ownerSVGElement !== svg) return;
          const r = note.getBoundingClientRect();
          const d = Math.abs(r.left + r.width / 2 - e.clientX);
          if (d < best && d < 40) {
            best = d;
            g = note;
          }
        });
      }
      if (!g) return;
      const ch = charByEl.get(g);
      if (ch === undefined) return;
      const f = fractionOf(tune, ch);
      if (f !== null) onClickRef.current?.(f);
    };
    el.addEventListener('click', onClick);
    try {
      const result = abcjs.renderAbc(el, abc, {
        responsive: 'resize',
        add_classes: true,
        oneSvgPerLine: true,
        selectionColor: 'currentColor',
        dragColor: 'currentColor',
        visualTranspose: transpose,
        paddingtop: 10,
        paddingbottom: noteNaming === 'off' ? 14 : 40,
        paddingleft: 12,
        paddingright: 12,
        staffwidth: Math.round(740 / zoom),
        wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: 4 },
        format: { titlefont: '"Nunito" 22 bold', composerfont: '"Nunito" 13', gchordfont: '"Nunito" 13' },
      });
      tune = result[0] ?? null;
      warnings = (tune?.warnings ?? []).map(stripHtml);
      if (tune) {
        // Populates abcelem.midiPitches + timing (needed for note names and click-to-seek)
        tune.setUpAudio({ midiTranspose: transpose });
        tune.setTiming();
        if (noteNaming !== 'off') addNoteNames(tune, noteNaming);
        charByEl = mapElementsToChars(tune);
      }
    } catch (e) {
      warnings = [String(e)];
    }
    onRenderRef.current({ tune, warnings });
    return () => el.removeEventListener('click', onClick);
  }, [abc, zoom, transpose, noteNaming]);

  return <div ref={ref} className={`score ${className ?? ''}`} />;
}

/** Position (0..1) in the song of the note starting at `startChar`. */
function fractionOf(tune: TuneObject, startChar: number): number | null {
  const timings = (tune as unknown as {
    noteTimings?: { milliseconds: number; startChar?: number; elements?: unknown[] }[];
  }).noteTimings;
  if (!timings?.length) return null;
  const ev = timings.find((e) => e.startChar === startChar);
  const first = timings.find((e) => e.elements && e.elements.length > 0);
  const last = timings[timings.length - 1];
  if (!ev || !first) return null;
  const span = last.milliseconds - first.milliseconds;
  if (span <= 0) return null;
  return Math.max(0, Math.min(0.999, (ev.milliseconds - first.milliseconds) / span));
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
}

function mapElementsToChars(tune: TuneObject): Map<Element, number> {
  const map = new Map<Element, number>();
  for (const line of tune.lines) {
    for (const staff of line.staff ?? []) {
      for (const voice of staff.voices ?? []) {
        for (const raw of voice as unknown as { el_type: string; startChar: number; abselem?: { elemset?: Element[] } }[]) {
          if (raw.el_type !== 'note') continue;
          const g = raw.abselem?.elemset?.[0];
          if (g) map.set(g, raw.startChar);
        }
      }
    }
  }
  return map;
}
