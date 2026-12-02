import * as abcjs from 'abcjs';
import { slugify } from '../domain/abc';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadAbc(abc: string, title: string) {
  downloadBlob(new Blob([abc], { type: 'text/vnd.abc;charset=utf-8' }), `${slugify(title)}.abc`);
}

export function downloadMidi(abc: string, title: string, program: number, bpm: number, transpose: number) {
  const midi = abcjs.synth.getMidiFile(abc, {
    midiOutputType: 'binary',
    program,
    qpm: bpm,
    midiTranspose: transpose,
    chordsOff: true,
  }) as unknown as Uint8Array[];
  const data = midi[0];
  downloadBlob(new Blob([data as BlobPart], { type: 'audio/midi' }), `${slugify(title)}.mid`);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function readFileText(file: File): Promise<string> {
  return file.text();
}
