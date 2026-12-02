import { useRef, useState } from 'react';
import { Modal, useToast } from './ui';
import { Icon } from './Icon';
import { CHATBOT_PROMPT, extractTunes, getTitle } from '../domain/abc';
import { copyText } from '../export/files';
import { useApp } from '../state/AppContext';

export function ImportDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const { importSongs } = useApp();
  const toast = useToast();
  const [text, setText] = useState('');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const tunes = extractTunes(text);

  const doImport = async (raw: string) => {
    const found = extractTunes(raw);
    if (found.length === 0) {
      toast('No encontré notación ABC. Debe tener al menos una línea K: (tonalidad).', 'error');
      return;
    }
    if ((await importSongs(found)).length === 0) return;
    toast(found.length === 1 ? `“${getTitle(found[0])}” importada` : `${found.length} canciones importadas`);
    setText('');
    onClose();
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const contents = await Promise.all(Array.from(files).map((f) => f.text()));
    await doImport(contents.join('\n\n'));
  };

  return (
    <Modal open={open} onClose={onClose} title="Importar canción" subtitle="Pegá notación ABC o subí archivos .abc / .txt" wide>
      <div className="import-grid">
        <div className="import-step">
          <span className="step-badge">1</span>
          <div>
            <h3>¿Querés que un chatbot te la escriba?</h3>
            <p className="muted">
              Copiá estas instrucciones, pegalas en ChatGPT, Claude o Gemini y agregá el nombre de la canción al final.
            </p>
            <button
              className="btn btn--sun"
              onClick={async () => {
                (await copyText(CHATBOT_PROMPT)) && toast('Instrucciones copiadas: pegalas en tu chatbot');
              }}
            >
              <Icon name="sparkle" /> Copiar instrucciones para chatbot
            </button>
            <details className="prompt-preview">
              <summary>Ver instrucciones</summary>
              <pre>{CHATBOT_PROMPT}</pre>
            </details>
          </div>
        </div>

        <div className="import-step">
          <span className="step-badge">2</span>
          <div className="grow">
            <h3>Pegá la respuesta acá</h3>
            <p className="muted">Podés pegar la respuesta entera: Tonada encuentra el código solo. Varias canciones también valen.</p>
            <div
              className={`dropzone ${drag ? 'is-drag' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                void onFiles(e.dataTransfer.files);
              }}
            >
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'X:1\nT:Mi canción\nM:4/4\nL:1/4\nQ:1/4=90\nK:C\nC D E F | G4 |]'}
                spellCheck={false}
              />
            </div>
            <div className="import-actions">
              <button className="btn btn--ghost" onClick={() => fileRef.current?.click()}>
                <Icon name="file" /> Subir archivo
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".abc,.txt,text/plain"
                multiple
                hidden
                onChange={(e) => void onFiles(e.target.files)}
              />
              <span className="muted small grow">
                {text.trim()
                  ? tunes.length
                    ? `✓ ${tunes.length} canción${tunes.length > 1 ? 'es' : ''} detectada${tunes.length > 1 ? 's' : ''}: ${tunes.map(getTitle).join(', ')}`
                    : 'Todavía no detecto ABC válido (falta la línea K:)'
                  : ''}
              </span>
              <button className="btn btn--primary" disabled={!tunes.length} onClick={() => void doImport(text)}>
                Importar
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
