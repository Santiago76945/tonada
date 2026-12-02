import { Modal } from './ui';
import { CHEATSHEET } from '../domain/abc';

export function HelpDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Modal open={open} onClose={onClose} title="Cómo escribir música con código" subtitle="Tonada usa notación ABC: texto simple que cualquier chatbot entiende." wide>
      <div className="cheat-intro">
        <pre className="code-sample">{`X:1
T:Twinkle, Twinkle
M:4/4
L:1/4
Q:1/4=90
K:C
C C G G | A A G2 | F F E E | D D C2 |]`}</pre>
        <ul className="tips">
          <li><strong>Encabezados arriba</strong>, uno por línea. <code>K:</code> siempre va último.</li>
          <li><strong>Notas en mayúscula</strong> = octava central (Do4). Minúscula = una octava arriba.</li>
          <li><strong>El número después de la nota</strong> multiplica la duración base <code>L:</code>.</li>
          <li><strong>Hacé clic en una nota</strong> de la partitura para empezar a tocar desde ahí.</li>
          <li><strong>Barra espaciadora</strong>: reproducir / pausar (fuera del editor).</li>
        </ul>
      </div>
      <div className="cheat-grid">
        {CHEATSHEET.map((g) => (
          <section key={g.group} className="cheat-card">
            <h3>{g.group}</h3>
            <table>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.code}>
                    <td><code>{r.code}</code></td>
                    <td>{r.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
      <p className="muted small">
        Referencia completa: <a href="https://abcnotation.com/wiki/abc:standard:v2.1" target="_blank" rel="noreferrer">estándar ABC v2.1</a>.
        Sonidos: FluidR3 GM SoundFont (CC BY 3.0) vía abcjs.
      </p>
    </Modal>
  );
}
