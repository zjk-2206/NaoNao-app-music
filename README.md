# NaoNao

**Sintetizador musical controlado por gestos de manos en tiempo real** · **Real-time hand-gesture music synthesizer**

🌐 **Probar en vivo / Live Demo:** [https://naonao-app-music.vercel.app/](https://naonao-app-music.vercel.app/)

[Español](#español) | [English](#english)

---

<a id="español"></a>
## Español

**NaoNao** convierte tu cámara en un sintetizador musical expresivo. Funciona tanto como **aplicación de escritorio (Windows y Linux)** como en **web / teléfono (Android e iPhone)**, con un motor de audio escrito en **Rust (compilado a WebAssembly)** para lograr sonido limpio, plano y de baja latencia.

### Descargar e instalar (sin programar nada)

#### 1. Computadora — Windows y Linux (Releases)
1. Ve a la sección de [**Releases**](https://github.com/zjk-2206/NaoNao-app-music/releases) de este repositorio.
2. Descarga el archivo de la última versión según tu sistema:
   * **Windows:** descarga el `.exe` (instalador o versión portable) y ábrelo con doble clic.
   * **Linux (Ubuntu / Zorin / Debian):** descarga el `.deb` (doble clic para instalar) o el `.AppImage` (dale permisos de ejecución y ábrelo).

#### 2. Teléfono (Android / iPhone) o PC desde la Web (PWA)
Abre **[https://naonao-app-music.vercel.app/](https://naonao-app-music.vercel.app/)**:
* **Android (Chrome / Edge / Brave):** menú **`⋮`** → **Instalar aplicación**.
* **iPhone / iPad (Safari):** botón **Compartir** → **Agregar a inicio**.
* **PC (Chrome / Edge / Brave):** ícono de **Instalar** al lado derecho de la barra de direcciones.

---

### Controles principales
* **Mano de notas (izquierda por defecto):** usa los **5 dedos** para disparar notas dentro de la escala elegida (modo *Cantidad 1–5* o *Dedo específico*). Al cerrar el puño o bajar la mano el sonido se detiene.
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
├── .github/workflows/  # GitHub Actions: compila y publica .exe, .AppImage y .deb en cada Release
├── desktop/            # App de escritorio con Electron (Windows y Linux)
├── synth-wasm/         # Motor DSP del sintetizador en Rust (compila a WebAssembly)
├── backend/            # Servidor opcional en Rust (Axum) para servir la app y guardar ajustes
├── frontend/           # Interfaz en TypeScript + React + Tailwind + MediaPipe Hands (PWA)
│   └── public/         # synth.wasm, synth-worklet.js, manifest.webmanifest, sw.js e íconos
├── start.sh            # Script rápido para Linux / macOS (versión Rust + web)
├── start.bat           # Script rápido para Windows (versión Rust + web)
├── vercel.json         # Configuración lista para publicar el enlace web gratis en Vercel
└── .gitignore
```

### Desarrollo local (opcional)
* **Probar app de escritorio (Electron, sin necesidad de instalar Rust):**
  ```bash
  cd desktop
  npm install
  npm start
  ```
* **Compilar también el sintetizador Rust y correr el backend local:**
  Requiere [Rust (`rustup`)](https://rustup.rs/) con target `wasm32-unknown-unknown` y [Node.js](https://nodejs.org/) (v20+).
  * Linux / macOS: `./start.sh`
  * Windows: `start.bat`

---

<a id="english"></a>
## English

**NaoNao** turns your camera into an expressive real-time music synthesizer. It runs as a **standalone desktop app (Windows & Linux)** and as an installable **web / mobile PWA (Android & iOS)**, powered by a **Rust DSP engine compiled to WebAssembly** for clean, steady, low-latency audio.

### Download & Install (No Setup Required)

#### 1. Desktop — Windows & Linux (GitHub Releases)
1. Open the [**Releases**](https://github.com/zjk-2206/NaoNao-app-music/releases) page of this repository.
2. Download the latest installer for your OS:
   * **Windows:** download the `.exe` (installer or portable) and double-click to run.
   * **Linux (Ubuntu / Zorin / Debian):** download the `.deb` package or the `.AppImage` (mark as executable and run).

#### 2. Mobile (Android / iPhone) or Desktop via Web (PWA)
Open **[https://naonao-app-music.vercel.app/](https://naonao-app-music.vercel.app/)**:
* **Android (Chrome / Edge / Brave):** tap **`⋮`** → **Install app**.
* **iPhone / iPad (Safari):** tap **Share** → **Add to Home Screen**.
* **Desktop (Chrome / Edge / Brave):** click the **Install** icon in the address bar.

---

### Main Controls
* **Note hand (left by default):** uses all **5 fingers** to trigger notes in the selected scale (*Count 1–5* or *Specific finger* mode). Closing your fist or lowering your hand stops the sound cleanly.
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
├── .github/workflows/  # GitHub Actions: automatically builds .exe, .AppImage & .deb on Releases
├── desktop/            # Electron desktop app (Windows & Linux)
├── synth-wasm/         # Rust DSP synthesizer engine (compiles to WebAssembly)
├── backend/            # Optional local Rust backend (Axum) serving the app & settings API
├── frontend/           # TypeScript + React + Tailwind + MediaPipe Hands UI (PWA)
│   └── public/         # synth.wasm, synth-worklet.js, manifest.webmanifest, sw.js & icons
├── start.sh            # Quick build & run script for Linux / macOS
├── start.bat           # Quick build & run script for Windows
├── vercel.json         # Ready-to-deploy configuration for Vercel HTTPS hosting
└── .gitignore
```

### Local Development (Optional)
* **Run desktop app (Electron, no Rust setup needed):**
  ```bash
  cd desktop
  npm install
  npm start
  ```
* **Rebuild Rust WASM synth & run local Rust backend:**
  Requires [Rust (`rustup`)](https://rustup.rs/) with target `wasm32-unknown-unknown` and [Node.js](https://nodejs.org/) (v20+).
  * Linux / macOS: `./start.sh`
  * Windows: `start.bat`
