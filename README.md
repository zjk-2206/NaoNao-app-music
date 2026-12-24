# NaoNao

**Sintetizador musical controlado por gestos de manos en tiempo real** · **Real-time hand-gesture music synthesizer**

[Español](#español) | [English](#english)

---

<a id="español"></a>
## Español

**NaoNao** convierte tu cámara en un sintetizador musical expresivo. Funciona tanto en **computadora (Windows, Linux, macOS)** como en **teléfono (Android e iPhone)**, con un motor de audio escrito en **Rust (compilado a WebAssembly)** para lograr sonido limpio, plano y de baja latencia directamente en el navegador.

### Controles principales
* **Mano de notas (izquierda por defecto):** usa los **5 dedos** para disparar notas dentro de la escala elegida (modo *Cantidad 1-5* o *Dedo específico*). Al cerrar el puño o bajar la mano el sonido se detiene.
* **Mano de graves, agudos y volumen (derecha por defecto):**
  * **Dedos levantados:** dividen el rango total `[a, c]` en conjuntos iguales (`1` a `5` partes configurables) para saltar al instante entre graves y agudos.
  * **Ángulo de inclinación:** afina dentro del conjunto activo.
  * **Altura de la mano:** tomando el centro de la mano respecto a la mitad de la pantalla, subir la mano sube el volumen y bajarla lo reduce.
* **Personalización en vivo (esquina superior derecha):**
  * `?` **Tutorial:** guía rápida siempre accesible.
  * **Ajustes:** cambiar mano de graves/agudos, escala, octava, conjuntos, timbre de Rust y apariencia de las ondas tipo hilo (colores, cantidad de hilos, grosor, altura, suavidad y sensibilidad al sonido).

### Estructura del proyecto
```text
NaoNao-app-music/
├── desktop/            # App de escritorio con Electron (.AppImage / .deb en Linux, .exe en Windows)
├── synth-wasm/         # Motor DSP del sintetizador en Rust (compila a WebAssembly)
├── backend/            # Servidor opcional en Rust (Axum) para servir la app y guardar ajustes
├── frontend/           # Interfaz en TypeScript + React + Tailwind + MediaPipe Hands (PWA)
│   └── public/         # synth.wasm, synth-worklet.js, manifest.webmanifest, sw.js e íconos
├── start.sh            # Script rápido para Linux / macOS (versión Rust + web)
├── start.bat           # Script rápido para Windows (versión Rust + web)
├── vercel.json         # Configuración lista para publicar el enlace web gratis en Vercel
└── .gitignore
```

### App de escritorio (Electron — sin navegador ni Rustup)
El motor de sonido `synth.wasm` ya viene precompilado, así que puedes abrir o generar el instalador de escritorio directamente:
```bash
cd desktop
npm install
npm start            # Abre NaoNao como aplicación de escritorio
npm run build:linux  # Genera instaladores .AppImage y .deb en desktop/release/
npm run build:win    # Genera instalador .exe y portable para Windows en desktop/release/
```

### Cómo instalar NaoNao (como app desde el enlace web)
Una vez publicada la web (HTTPS), cualquier persona puede instalar **NaoNao** sin descargar instaladores pesados ni compilar código:

* **En Android (Chrome / Edge / Brave):**
  1. Abre el enlace web de NaoNao.
  2. Toca el menú **`⋮`** (arriba a la derecha) → **Instalar aplicación** (o *Agregar a la pantalla principal*).
  3. Quedará con el ícono de **NaoNao** en tu teléfono y se abrirá a pantalla completa.
* **En iPhone / iPad (Safari):**
  1. Abre el enlace web de NaoNao en **Safari**.
  2. Toca el botón **Compartir** (cuadrado con flecha hacia arriba) → **Agregar a inicio**.
* **En computadora — Windows / Linux / macOS (Chrome / Edge / Brave):**
  1. Abre el enlace web de NaoNao.
  2. Haz clic en el ícono de **Instalar** (monitor con flecha) en el borde derecho de la barra de direcciones.
  3. Se creará un acceso directo y se abrirá en su propia ventana como aplicación de escritorio.

### Ejecutar localmente (desarrollo)
Requisitos: [Rust (`rustup`)](https://rustup.rs/) con target `wasm32-unknown-unknown` y [Node.js](https://nodejs.org/) (v20+).

* **Linux / macOS:**
  ```bash
  rustup target add wasm32-unknown-unknown
  cd frontend && npm install && cd ..
  ./start.sh
  ```
* **Windows (CMD / PowerShell):**
  ```bat
  rustup target add wasm32-unknown-unknown
  cd frontend && npm install && cd ..
  start.bat
  ```
Luego abre `http://localhost:3000` en tu navegador.

---

<a id="english"></a>
## English

**NaoNao** turns your camera into an expressive real-time music synthesizer. It runs on both **desktop (Windows, Linux, macOS)** and **mobile (Android & iOS)**, powered by a **Rust DSP engine compiled to WebAssembly** for clean, steady, low-latency audio directly in the browser.

### Main Controls
* **Note hand (left by default):** uses all **5 fingers** to trigger notes in the selected scale (*Count 1-5* mode or *Specific finger* mode). Closing your fist or lowering your hand stops the sound cleanly.
* **Pitch & volume hand (right by default):**
  * **Raised fingers:** splits the total pitch range `[a, c]` into equal intervals (`1` to `5` configurable partitions) to jump instantly between low and high registers.
  * **Tilt angle:** fine-tunes pitch within the active interval.
  * **Hand height:** using the center of your hand relative to the middle of the screen, raising your hand increases volume and lowering it decreases volume.
* **Live customization (top-right corner):**
  * `?` **Tutorial:** quick interactive guide always available.
  * **Settings:** swap hands, scale, octave, pitch partitions, Rust synth timbre, and bottom thread-wave appearance (colors, number of threads, thickness, height, smoothness, and audio sensitivity).

### Project Structure
```text
NaoNao-app-music/
├── desktop/            # Electron desktop app (.AppImage / .deb for Linux, .exe for Windows)
├── synth-wasm/         # Rust DSP synthesizer engine (compiles to WebAssembly)
├── backend/            # Optional local Rust backend (Axum) serving the app & settings API
├── frontend/           # TypeScript + React + Tailwind + MediaPipe Hands UI (PWA)
│   └── public/         # synth.wasm, synth-worklet.js, manifest.webmanifest, sw.js & icons
├── start.sh            # Quick build & run script for Linux / macOS
├── start.bat           # Quick build & run script for Windows
├── vercel.json         # Ready-to-deploy configuration for Vercel HTTPS hosting
└── .gitignore
```

### Desktop App (Electron — No Browser or Rustup Required)
Because `synth.wasm` is already precompiled, you can launch or package the standalone desktop app directly:
```bash
cd desktop
npm install
npm start            # Launch NaoNao as a standalone desktop window
npm run build:linux  # Build .AppImage and .deb installers in desktop/release/
npm run build:win    # Build Windows .exe installer & portable in desktop/release/
```

### How to Install NaoNao (App Install from the Web Link)
Once deployed over HTTPS, anyone can install **NaoNao** like a native app without compiling anything:

* **Android (Chrome / Edge / Brave):**
  1. Open the NaoNao web link.
  2. Tap the **`⋮`** menu → **Install app** (or *Add to Home screen*).
  3. NaoNao appears on your home screen and launches full-screen.
* **iPhone / iPad (Safari):**
  1. Open the NaoNao web link in **Safari**.
  2. Tap **Share** → **Add to Home Screen**.
* **Desktop — Windows / Linux / macOS (Chrome / Edge / Brave):**
  1. Open the NaoNao web link.
  2. Click the **Install** icon on the right side of the address bar.
  3. NaoNao installs as a standalone desktop window with its own shortcut.

### Run Locally (Development)
Requirements: [Rust (`rustup`)](https://rustup.rs/) with the `wasm32-unknown-unknown` target and [Node.js](https://nodejs.org/) (v20+).

* **Linux / macOS:**
  ```bash
  rustup target add wasm32-unknown-unknown
  cd frontend && npm install && cd ..
  ./start.sh
  ```
* **Windows (CMD / PowerShell):**
  ```bat
  rustup target add wasm32-unknown-unknown
  cd frontend && npm install && cd ..
  start.bat
  ```
Then open `http://localhost:3000` in your browser.
