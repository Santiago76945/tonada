import * as abcjs from 'abcjs';
import { slugify } from '../domain/abc';
import type { NoteNaming } from '../domain/types';
import { addNoteNames } from '../score/noteLabels';

/**
 * Vector PDF export: renders the tune off-screen (one SVG per system),
 * then paints every system into an A4 jsPDF document, paginating as needed.
 */
export async function exportPdf(abc: string, title: string, opts: { transpose: number; noteNaming: NoteNaming }) {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;background:#fff;';
  document.body.appendChild(host);

  try {
    const [tune] = abcjs.renderAbc(host, abc, {
      oneSvgPerLine: true,
      staffwidth: 700,
      visualTranspose: opts.transpose,
      paddingbottom: opts.noteNaming === 'off' ? 10 : 34,
      paddingtop: 6,
      paddingleft: 10,
      paddingright: 10,
      add_classes: true,
      wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: 4 },
      format: {
        titlefont: 'Helvetica 22 bold',
        subtitlefont: 'Helvetica 15',
        composerfont: 'Helvetica 12',
        partsfont: 'Helvetica 12',
        tempofont: 'Helvetica 11',
        gchordfont: 'Helvetica 12',
        annotationfont: 'Helvetica 11',
        vocalfont: 'Helvetica 12',
        wordsfont: 'Helvetica 12',
        infofont: 'Helvetica 11',
      },
    });

    if (tune && opts.noteNaming !== 'off') {
      tune.setUpAudio({ midiTranspose: opts.transpose });
      addNoteNames(tune, opts.noteNaming, true);
    }

    const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 40;
    const usableW = pageW - margin * 2;
    let y = margin;

    const svgs = Array.from(host.querySelectorAll('svg'));
    for (const svg of svgs) {
      const vb = svg.viewBox.baseVal;
      const w = vb && vb.width ? vb.width : svg.getBoundingClientRect().width;
      const h = vb && vb.height ? vb.height : svg.getBoundingClientRect().height;
      const scale = usableW / w;
      const drawH = h * scale;
      if (y + drawH > pageH - margin - 16 && y > margin) {
        doc.addPage();
        y = margin;
      }
      await svg2pdf(svg, doc, { x: margin, y, width: usableW, height: drawH });
      y += drawH + 6;
    }

    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(`${title} · Tonada`, margin, pageH - 20);
      doc.text(`${i}/${pages}`, pageW - margin, pageH - 20, { align: 'right' });
    }

    doc.save(`${slugify(title)}.pdf`);
  } finally {
    host.remove();
  }
}
