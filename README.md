# 🎵 Tonada

**Escribí música con código. Practicala a tu ritmo.**

🌐 https://tonada-music.netlify.app — cada push a `main` se despliega automáticamente en Netlify.

Tonada es una app web para aprender un instrumento melódico (pensada para ocarina, sirve para flauta, violín, voz…):

- ✍️ **Escribí partituras como texto** en notación ABC, con vista previa en vivo.
- ▶️ **Escuchalas** con ocarina, piano, flauta, flauta dulce, violín, guitarra y más (SoundFont FluidR3 gratuito).
- 🥁 **Practicá con metrónomo**: melodía + metrónomo, solo metrónomo (tocás vos), o en silencio siguiendo el cursor.
- 🐢 **Cambiá el tempo** sin cambiar la afinación (50 %, 75 %, original o el BPM que quieras), con cuenta inicial y repetición.
- 🎯 **Hacé clic en cualquier nota** para empezar desde ahí. Nombres de notas Do Re Mi / C D E debajo del pentagrama.
- 📄 **Exportá** a PDF (vectorial), `.abc`, MIDI o toda tu biblioteca en un solo archivo.
- 🤖 **Importá canciones desde un chatbot**: copiá las instrucciones desde *Importar*, pegá la respuesta entera y Tonada encuentra el código.

Costo: **$0** — sin backend, sin APIs pagas. Todo corre en el navegador.

## Formato de las canciones: ABC

[ABC](https://abcnotation.com/wiki/abc:standard:v2.1) es un estándar de texto plano que todos los chatbots conocen:

```abc
X:1
T:Twinkle, Twinkle, Little Star
M:4/4
L:1/4
Q:1/4=90
K:C
C C G G | A A G2 | F F E E | D D C2 |]
```

| Código | Significado |
| --- | --- |
| `T:` `M:` `L:` `Q:` `K:` | Título, compás, duración base, tempo, tonalidad (`K:` va último) |
| `C D E F G A B` | Do Re Mi Fa Sol La Si (octava central). Minúsculas = octava aguda, `A,` = grave |
| `C2` `C4` `C/` `C3/2` | Doble, cuádruple, mitad, con puntillo (relativo a `L:`) |
| `z` | Silencio |
| `^F` `_B` | Sostenido, bemol |
| `\|` `\|]` `\|: :\|` | Barra, final, repetición |

Un archivo `.abc` puede contener varias canciones (cada una empieza con `X:`), así que la exportación de la biblioteca también es ABC.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # genera dist/
```

Stack: Vite + React + TypeScript, [abcjs](https://www.abcjs.net/) (render + audio + sincronización), CodeMirror 6, jsPDF + svg2pdf.js.

## Arquitectura (preparada para usuarios)

```
src/
  domain/      tipos (User, Song, Preferences), ABC helpers, instrumentos, plantillas
  services/    AuthService + SongRepository + PreferencesRepository (interfaces)
               └─ implementaciones Local* (localStorage) y composition root (index.ts)
  state/       AppContext: estado de la app; solo habla con las interfaces
  audio/       Player: synth abcjs + TimingCallbacks + metrónomo + cuenta inicial
  score/       nombres de notas sobre el SVG
  components/  UI
  export/      PDF, MIDI, .abc
```

Hoy existe un único usuario local anónimo por navegador; todas las canciones y preferencias se guardan con `ownerId`
y con claves por usuario. Para sumar cuentas reales (Supabase, Firebase, Netlify Identity…) basta con implementar
`AuthService`, `SongRepository` y `PreferencesRepository` y cambiarlos en `src/services/index.ts` — la UI no cambia.

## Créditos

- Sonidos: FluidR3 GM SoundFont (CC BY 3.0), servido por [midi-js-soundfonts](https://github.com/paulrosen/midi-js-soundfonts).
- Notación y audio: [abcjs](https://github.com/paulrosen/abcjs) (MIT).
