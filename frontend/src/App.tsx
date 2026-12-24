import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, SwitchCamera, Volume2, VolumeX, Loader2 } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  EMPTY_GESTURE,
  type AppSettings,
  type DetectedHand,
  type GestureState,
} from './types';
import { RustSynthEngine } from './audio/synthEngine';
import { HandTracker } from './vision/handTracker';
import { GestureStabilizer } from './vision/gestureMapper';
import { NoteDisplay } from './components/NoteDisplay';
import { WaveCanvas } from './components/WaveCanvas';
import { HandOverlay } from './components/HandOverlay';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TutorialModal } from './components/TutorialModal';

const STORAGE_KEY = 'airsynth_settings_v1';

function loadLocalSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(loadLocalSettings);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [gesture, setGesture] = useState<GestureState>(EMPTY_GESTURE);
  const [hands, setHands] = useState<DetectedHand[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const synthRef = useRef<RustSynthEngine>(new RustSynthEngine());
  const trackerRef = useRef<HandTracker>(new HandTracker());
  const stabilizerRef = useRef<GestureStabilizer>(new GestureStabilizer());
  const settingsRef = useRef<AppSettings>(settings);
  const facingModeRef = useRef(facingMode);

  settingsRef.current = settings;
  facingModeRef.current = facingMode;

  // Cargar ajustes del backend Rust si está disponible
  useEffect(() => {
    fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((remote) => {
        if (remote) {
          setSettings((prev) => ({ ...prev, ...remote }));
        }
      })
      .catch(() => {
        // Funciona también sin backend usando localStorage
      });
  }, []);

  const handleSettingsChange = useCallback((next: AppSettings) => {
    setSettings(next);
    synthRef.current.applyTimbre(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignorar si el navegador bloquea storage
    }
    fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    }).catch(() => {
      // silencioso si corre standalone
    });
  }, []);

  const startCamera = useCallback(async (mode: 'user' | 'environment') => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        'El navegador requiere HTTPS (o localhost) para usar la cámara y el motor de audio.'
      );
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    } catch (err) {
      // Fallback para cámaras USB en Windows/Linux que rechazan facingMode o resolución 720p
      if (
        err instanceof DOMException &&
        (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError')
      ) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } else {
        throw err;
      }
    }

    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
  }, []);

  const handleStart = async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        synthRef.current.start(settingsRef.current),
        trackerRef.current.init(),
        startCamera(facingMode),
      ]);
      setStarted(true);
    } catch (err) {
      let message = 'No se pudo iniciar la cámara o el motor de audio.';
      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError') {
          message = 'Permiso de cámara denegado. Actívalo en el candado de la barra de direcciones.';
        } else if (err.name === 'NotFoundError') {
          message = 'No se encontró ninguna cámara conectada en este dispositivo.';
        } else if (err.name === 'NotReadableError') {
          message = 'La cámara está siendo usada por otra aplicación. Ciérrala e intenta de nuevo.';
        } else {
          message = err.message || message;
        }
      } else if (err instanceof Error) {
        message = err.message;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const toggleCameraFacing = async () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (started) {
      try {
        await startCamera(next);
      } catch {
        setFacingMode(facingMode);
      }
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    synthRef.current.setMuted(next);
  };

  // Loop de detección en tiempo real
  useEffect(() => {
    if (!started) return;
    let rafId = 0;
    let hadHands = false;

    const tick = (now: number) => {
      const video = videoRef.current;
      if (video && video.readyState >= 2) {
        const detected = trackerRef.current.detect(video, now);
        if (detected !== null) {
          if (detected.length > 0 || hadHands) {
            setHands(detected);
            hadHands = detected.length > 0;
          }
          const isMirrored = facingModeRef.current === 'user';
          const nextGesture = stabilizerRef.current.process(
            detected,
            settingsRef.current,
            isMirrored
          );
          setGesture(nextGesture);
          synthRef.current.setVolumeScale(nextGesture.handVolume);
          synthRef.current.setNote(nextGesture.freqHz, nextGesture.active);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [started]);

  // Limpieza al desmontar
  useEffect(() => {
    const synth = synthRef.current;
    const tracker = trackerRef.current;
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      synth.stop();
      tracker.close();
    };
  }, []);

  const isMirrored = facingMode === 'user';

  return (
    <main className="relative h-full w-full overflow-hidden bg-black">
      {/* Cámara a pantalla completa de fondo */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`fixed inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          isMirrored ? '-scale-x-100' : ''
        } ${started ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Overlay sutil de puntos de las manos (configurable en ajustes) */}
      {started && (
        <HandOverlay
          hands={hands}
          videoRef={videoRef}
          settings={settings}
          isMirrored={isMirrored}
        />
      )}

      {/* Nota en la esquina superior izquierda */}
      {started && <NoteDisplay gesture={gesture} settings={settings} />}

      {/* Controles agrupados en esquina superior derecha (tutorial, silencio, cámara, ajustes) */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        <TutorialModal settings={settings} />
        {started && (
          <>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Activar sonido' : 'Silenciar'}
              title={muted ? 'Activar sonido' : 'Silenciar'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md border border-white/15 shadow-lg transition hover:bg-black/65 active:scale-95"
            >
              {muted ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={toggleCameraFacing}
              aria-label="Cambiar cámara"
              title="Cambiar cámara frontal/trasera"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md border border-white/15 shadow-lg transition hover:bg-black/65 active:scale-95"
            >
              <SwitchCamera className="h-5 w-5" />
            </button>
          </>
        )}
        <SettingsDrawer settings={settings} onChange={handleSettingsChange} />
      </div>

      {/* Ondas suaves tipo hilo personalizables en la parte inferior */}
      <WaveCanvas
        synth={synthRef.current}
        settings={settings}
        active={started && gesture.active && !muted}
        freqHz={gesture.freqHz}
      />

      {/* Pantalla inicial para activar cámara y AudioContext (requerido en PC y móvil) */}
      {!started && (
        <div className="fixed inset-0 z-25 flex flex-col items-center justify-center bg-gradient-to-b from-zinc-950 via-black to-zinc-950 px-6 text-center">
          <div className="max-w-md space-y-5">
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white">
              NaoNao
            </h1>
            <p className="text-sm sm:text-base text-white/65 leading-relaxed">
              Levanta dedos con tu{' '}
              <span className="text-sky-300 font-medium">
                {settings.swapHands ? 'mano derecha' : 'mano izquierda'}
              </span>{' '}
              para elegir la nota y usa tu{' '}
              <span className="text-purple-300 font-medium">
                {settings.swapHands ? 'mano izquierda' : 'mano derecha'}
              </span>{' '}
              (dedos y ángulo) para controlar graves y agudos.
            </p>

            {error && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleStart}
              className="inline-flex items-center justify-center gap-2.5 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-black shadow-xl transition hover:bg-white/90 active:scale-95 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cargando cámara y motor Rust…
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" />
                  Iniciar cámara y sonido
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
