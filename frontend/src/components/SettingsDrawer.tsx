import { useState } from 'react';
import { SlidersHorizontal, X, Hand, Sparkles, RotateCcw } from 'lucide-react';
import type { AppSettings, FingerMode, ScaleId } from '../types';
import { DEFAULT_SETTINGS } from '../types';

interface SettingsDrawerProps {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
}

const WAVE_PRESETS = [
  { name: 'Aurora', c1: '#38bdf8', c2: '#a855f7' },
  { name: 'Atardecer', c1: '#fb7185', c2: '#f59e0b' },
  { name: 'Esmeralda', c1: '#34d399', c2: '#06b6d4' },
  { name: 'Blanco Puro', c1: '#f8fafc', c2: '#94a3b8' },
];

const COLOR_SWATCHES = [
  '#38bdf8',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#fb7185',
  '#f97316',
  '#facc15',
  '#34d399',
  '#14b8a6',
  '#ffffff',
];

const TIMBRES = [
  { id: 0, label: 'Silk Synth' },
  { id: 1, label: 'Glass Lead' },
  { id: 2, label: 'Warm Analog' },
  { id: 3, label: 'Ether Pad' },
];

function formatPartitionPreview(range: number, divisions: number): string {
  const min = -range;
  const max = range;
  const step = (max - min) / divisions;
  const parts: string[] = [];
  for (let i = 0; i < divisions; i++) {
    const a = min + i * step;
    const b = min + (i + 1) * step;
    const fmt = (n: number) => (n > 0 ? `+${Number(n.toFixed(1))}` : `${Number(n.toFixed(1))}`);
    const closeBracket = i === divisions - 1 ? ']' : ')';
    parts.push(`[${fmt(a)}, ${fmt(b)}${closeBracket}`);
  }
  return parts.join('  ');
}

function hslToHex(h: number, s = 88, l = 62): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function SettingLabel({
  label,
  tip,
  align = 'left',
}: {
  label: string;
  tip: string;
  align?: 'left' | 'right';
}) {
  return (
    <span className="group relative inline-flex items-center gap-1.5 text-xs font-medium text-white/80">
      <span>{label}</span>
      <span
        tabIndex={0}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-white/25 text-[10px] text-white/60 hover:border-sky-400 hover:text-sky-300"
      >
        ?
      </span>
      <span
        className={`pointer-events-none absolute ${
          align === 'right' ? 'right-0' : 'left-0'
        } bottom-full z-50 mb-1.5 w-52 max-w-[75vw] rounded-xl bg-zinc-900/95 px-2.5 py-2 text-[11px] font-normal leading-snug text-white/90 border border-white/15 shadow-xl opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100`}
      >
        {tip}
      </span>
    </span>
  );
}

function InlineColorPicker({
  label,
  tip,
  value,
  onChange,
}: {
  label: string;
  tip: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const [hue, setHue] = useState(200);

  return (
    <div className="space-y-2 rounded-xl bg-white/5 p-3 border border-white/10">
      <div className="flex items-center justify-between">
        <SettingLabel label={label} tip={tip} />
        <div className="flex items-center gap-1.5">
          <span
            className="h-4 w-4 rounded-full border border-white/30"
            style={{ backgroundColor: value }}
          />
          <span className="font-mono text-[11px] text-white/70">{value}</span>
        </div>
      </div>

      {/* Paleta rápida contenida dentro del panel */}
      <div className="grid grid-cols-10 gap-1">
        {COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onChange(hex)}
            aria-label={`Elegir color ${hex}`}
            className={`h-5 w-5 rounded-full border transition hover:scale-110 ${
              value.toLowerCase() === hex.toLowerCase()
                ? 'border-white scale-110 ring-2 ring-white/40'
                : 'border-white/20'
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>

      {/* Selector de tono libre inline (nunca se sale de la pantalla) */}
      <input
        type="range"
        min={0}
        max={359}
        value={hue}
        onChange={(e) => {
          const nextHue = Number(e.target.value);
          setHue(nextHue);
          onChange(hslToHex(nextHue));
        }}
        className="h-2.5 w-full cursor-pointer appearance-none rounded-full"
        style={{
          background:
            'linear-gradient(to right, #ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ec4899, #ef4444)',
        }}
      />
    </div>
  );
}

export function SettingsDrawer({ settings, onChange }: SettingsDrawerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'gestures' | 'visual'>('gestures');

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir ajustes"
        title="Ajustes de gestos y apariencia"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md border border-white/15 shadow-lg transition hover:bg-black/65 active:scale-95"
      >
        <SlidersHorizontal className="h-5 w-5" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 right-0 z-50 flex h-full w-full max-w-sm flex-col bg-zinc-950/92 text-white backdrop-blur-xl border-l border-white/10 shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="text-base font-semibold tracking-tight">Ajustes de NaoNao</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange(DEFAULT_SETTINGS)}
              title="Restablecer valores por defecto"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/65 hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar ajustes"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Pestañas */}
        <div className="grid grid-cols-2 gap-1.5 px-5 pt-4">
          <button
            type="button"
            onClick={() => setTab('gestures')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium transition ${
              tab === 'gestures'
                ? 'bg-white text-black'
                : 'bg-white/8 text-white/75 hover:bg-white/12'
            }`}
          >
            <Hand className="h-4 w-4" />
            Gestos y Sonido
          </button>
          <button
            type="button"
            onClick={() => setTab('visual')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium transition ${
              tab === 'visual'
                ? 'bg-white text-black'
                : 'bg-white/8 text-white/75 hover:bg-white/12'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Ondas y App
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-sm">
          {tab === 'gestures' ? (
            <>
              {/* Mano que controla graves y agudos */}
              <div className="space-y-3 rounded-xl bg-white/5 p-3.5 border border-white/8">
                <div>
                  <div className="mb-1.5">
                    <SettingLabel
                      label="Mano para graves y agudos"
                      tip="Elige qué mano controla si la nota es grave o aguda (mediante conjuntos de dedos y ángulo). La otra mano dispara las notas."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => update('swapHands', false)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium border transition ${
                        !settings.swapHands
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      Mano Derecha
                    </button>
                    <button
                      type="button"
                      onClick={() => update('swapHands', true)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium border transition ${
                        settings.swapHands
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      Mano Izquierda
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-white/55">
                    {settings.swapHands
                      ? 'La mano derecha elige la nota con sus 5 dedos.'
                      : 'La mano izquierda elige la nota con sus 5 dedos.'}
                  </p>
                </div>

                <label className="flex items-center justify-between pt-1.5 text-xs border-t border-white/10">
                  <SettingLabel
                    label="Volumen con altura de la mano"
                    tip="Usa el centro de la mano de graves/agudos respecto a la mitad de la pantalla: al subir aumenta el volumen, al bajar disminuye."
                  />
                  <input
                    type="checkbox"
                    checked={settings.handVolumeControl}
                    onChange={(e) => update('handVolumeControl', e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>

                <label className="flex items-center justify-between pt-1.5 text-xs border-t border-white/10">
                  <SettingLabel
                    label="Invertir dirección del ángulo"
                    tip="Actívalo si prefieres que inclinar la mano hacia la izquierda suba a agudos y hacia la derecha baje a graves."
                  />
                  <input
                    type="checkbox"
                    checked={settings.invertPitchAngle}
                    onChange={(e) => update('invertPitchAngle', e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>
              </div>

              {/* Modo de dedos */}
              <div>
                <div className="mb-1.5">
                  <SettingLabel
                    label="Cómo elegir la nota (5 dedos)"
                    tip="Cantidad (1-5): cuenta cuántos dedos levantas. Dedo específico: Índice=1.ª, Medio=2.ª, Anular=3.ª, Meñique=4.ª, Pulgar=5.ª."
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'count', label: 'Cantidad (1-5)' },
                      { id: 'finger', label: 'Dedo específico' },
                    ] as { id: FingerMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => update('fingerMode', m.id)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium border transition ${
                        settings.fingerMode === m.id
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Escala y octava */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1.5">
                    <SettingLabel
                      label="Escala"
                      tip="Define las 5 notas musicales asignadas a tus dedos para que siempre suenen armónicas."
                    />
                  </div>
                  <select
                    value={settings.scale}
                    onChange={(e) => update('scale', e.target.value as ScaleId)}
                    className="w-full rounded-xl bg-zinc-900 border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="pentatonic_major">Pentatónica Mayor</option>
                    <option value="pentatonic_minor">Pentatónica Menor</option>
                    <option value="major">Mayor</option>
                    <option value="minor">Menor</option>
                    <option value="chromatic">Cromática</option>
                  </select>
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <SettingLabel
                      label="Octava"
                      align="right"
                      tip="Altura base de las notas (2 = muy grave, 4 = media, 5 = aguda)."
                    />
                    <span className="text-xs text-sky-300 font-medium">{settings.baseOctave}</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={5}
                    step={1}
                    value={settings.baseOctave}
                    onChange={(e) => update('baseOctave', Number(e.target.value))}
                    className="mt-2 w-full"
                  />
                </div>
              </div>

              {/* División por conjuntos (dedos) y rango de tono */}
              <div className="space-y-3 rounded-xl bg-white/5 p-3.5 border border-white/8">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1.5">
                    <SettingLabel
                      label="Conjuntos graves/agudos"
                      tip="Divide el rango total [a, c] en 1 a 5 sub-intervalos. Cada dedo levantado en la mano de graves/agudos salta al instante a su conjunto."
                    />
                    <span className="font-medium text-sky-300">
                      {settings.pitchDivisions === 1
                        ? '1 (completo)'
                        : `${settings.pitchDivisions} partes`}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => update('pitchDivisions', n)}
                        className={`rounded-lg py-1.5 text-xs font-medium border transition ${
                          settings.pitchDivisions === n
                            ? 'bg-sky-500/25 border-sky-400 text-white'
                            : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 rounded-lg bg-black/35 px-2.5 py-1.5 text-[10px] font-mono text-sky-200/85 overflow-x-auto whitespace-nowrap">
                    {formatPartitionPreview(settings.angleRangeSemitones, settings.pitchDivisions)}
                  </p>
                </div>

                <div className="flex justify-between items-center text-xs pt-1">
                  <SettingLabel
                    label="Rango total [a, c]"
                    tip="Amplitud máxima en semitonos que puedes bajar (graves) o subir (agudos). ±12 st equivale a una octava completa hacia cada lado."
                  />
                  <span className="font-medium text-sky-300">±{settings.angleRangeSemitones} st</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={24}
                  step={1}
                  value={settings.angleRangeSemitones}
                  onChange={(e) => update('angleRangeSemitones', Number(e.target.value))}
                  className="w-full"
                />

                <div className="flex justify-between items-center text-xs pt-1">
                  <SettingLabel
                    label="Sensibilidad del ángulo"
                    tip="Controla qué tanto tienes que inclinar la mano para recorrer todo el sub-intervalo activo."
                  />
                  <span className="font-medium text-sky-300">{settings.angleSensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.2}
                  step={0.1}
                  value={settings.angleSensitivity}
                  onChange={(e) => update('angleSensitivity', Number(e.target.value))}
                  className="w-full"
                />

                <label className="flex items-center justify-between pt-1 text-xs">
                  <SettingLabel
                    label="Cuantizar a notas exactas"
                    tip="Actívalo para saltar solo entre notas afinadas exactas (sin tonos intermedios)."
                  />
                  <input
                    type="checkbox"
                    checked={settings.quantizePitch}
                    onChange={(e) => update('quantizePitch', e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>
              </div>

              {/* Timbre del sintetizador Rust */}
              <div>
                <div className="mb-1.5">
                  <SettingLabel
                    label="Timbre del sintetizador (Rust)"
                    tip="Cambia el carácter del sonido generado en tiempo real por el motor en Rust."
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TIMBRES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => update('waveform', t.id)}
                      className={`rounded-xl px-3 py-2 text-xs font-medium border transition ${
                        settings.waveform === t.id
                          ? 'bg-sky-500/25 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Brillo, Glide y Volumen */}
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Brillo del sonido"
                      tip="Abre o cierra el filtro pasa-bajos: bajo suena más cálido y suave, alto suena más brillante."
                    />
                    <span>{Math.round(settings.brightness * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.02}
                    value={settings.brightness}
                    onChange={(e) => update('brightness', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Deslizamiento (Glide)"
                      tip="Tiempo de transición entre una nota y otra. En 5 ms el cambio es inmediato; valores altos deslizan el tono suavemente."
                    />
                    <span>{Math.round(settings.glideMs)} ms</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={180}
                    step={2}
                    value={settings.glideMs}
                    onChange={(e) => update('glideMs', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Volumen"
                      tip="Nivel de salida general del sintetizador."
                    />
                    <span>{Math.round(settings.volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={settings.volume}
                    onChange={(e) => update('volume', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Presets de color para los hilos */}
              <div>
                <div className="mb-2">
                  <SettingLabel
                    label="Estilos rápidos de hilos"
                    tip="Combinaciones listas de dos colores para las líneas de onda en la parte inferior."
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {WAVE_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...settings,
                          waveColor: p.c1,
                          waveSecondaryColor: p.c2,
                        })
                      }
                      className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs border border-white/10 hover:bg-white/10"
                    >
                      <span
                        className="h-4 w-4 rounded-full"
                        style={{ background: `linear-gradient(135deg, ${p.c1}, ${p.c2})` }}
                      />
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Selectores de color integrados (nunca se salen de la pantalla) */}
              <InlineColorPicker
                label="Color principal (hilo 1)"
                tip="Color del hilo principal y del brillo del indicador de nota."
                value={settings.waveColor}
                onChange={(hex) => update('waveColor', hex)}
              />
              <InlineColorPicker
                label="Color secundario (hilo 2)"
                tip="Color alterno para los hilos adicionales y la mano de graves/agudos."
                value={settings.waveSecondaryColor}
                onChange={(hex) => update('waveSecondaryColor', hex)}
              />

              {/* Cantidad, grosor, sensibilidad, altura y suavidad de hilos */}
              <div className="space-y-3 rounded-xl bg-white/5 p-3.5 border border-white/8">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Cantidad de hilos"
                      tip="Elige si quieres ver un solo hilo minimalista o hasta 5 hilos entrelazados."
                    />
                    <span className="text-sky-300 font-medium">
                      {settings.waveLayers} {settings.waveLayers === 1 ? 'hilo' : 'hilos'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={settings.waveLayers}
                    onChange={(e) => update('waveLayers', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Grosor de los hilos"
                      tip="Ajusta qué tan finas o gruesas se dibujan las líneas inferiores."
                    />
                    <span>{(settings.waveThickness ?? 2.4).toFixed(1)} px</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    step={0.2}
                    value={settings.waveThickness ?? 2.4}
                    onChange={(e) => update('waveThickness', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Sensibilidad al sonido"
                      tip="Qué tanto se agitan los hilos al detectar sonido."
                    />
                    <span>{settings.waveSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.5}
                    step={0.1}
                    value={settings.waveSensitivity}
                    onChange={(e) => update('waveSensitivity', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Altura de las ondas"
                      tip="Amplitud vertical máxima que pueden alcanzar los hilos en la parte inferior."
                    />
                    <span>{Math.round(settings.waveHeight * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={1.4}
                    step={0.05}
                    value={settings.waveHeight}
                    onChange={(e) => update('waveHeight', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <SettingLabel
                      label="Suavidad"
                      tip="Valores altos hacen curvas sedosas; valores bajos muestran más detalle directo de la onda de audio."
                    />
                    <span>{Math.round(settings.waveSmoothness * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.95}
                    step={0.05}
                    value={settings.waveSmoothness}
                    onChange={(e) => update('waveSmoothness', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Mostrar puntos de las manos */}
              <div className="flex items-center justify-between rounded-xl bg-white/5 p-3 border border-white/8">
                <div>
                  <SettingLabel
                    label="Mostrar guía de manos"
                    tip="Dibuja nodos y líneas sutiles sobre tus dedos en la cámara para ver qué está detectando."
                  />
                  <div className="text-[11px] text-white/55 mt-0.5">
                    Desactívalo para ver solo la cámara limpia
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showHandLandmarks}
                  onChange={(e) => update('showHandLandmarks', e.target.checked)}
                  className="h-5 w-5 accent-sky-400"
                />
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
