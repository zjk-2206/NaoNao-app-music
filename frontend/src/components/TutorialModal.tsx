import { useState } from 'react';
import { HelpCircle, X, Hand, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { AppSettings } from '../types';

interface TutorialModalProps {
  settings: AppSettings;
}

export function TutorialModal({ settings }: TutorialModalProps) {
  const [open, setOpen] = useState(false);

  const noteHandLabel = settings.swapHands ? 'mano derecha' : 'mano izquierda';
  const pitchHandLabel = settings.swapHands ? 'mano izquierda' : 'mano derecha';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir tutorial"
        title="Tutorial y guía de controles"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-md border border-white/15 shadow-lg transition hover:bg-black/65 active:scale-95"
      >
        <HelpCircle className="h-5 w-5" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-zinc-950/95 p-6 text-white border border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Guía rápida de NaoNao</h2>
                <p className="text-xs text-white/55">Cómo tocar notas y personalizar tus gestos</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar tutorial"
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-white/80">
              {/* 1. Mano de notas */}
              <div className="rounded-2xl bg-white/5 p-4 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-sky-300">
                  <Hand className="h-4 w-4" />
                  <span>1. Mano de notas ({noteHandLabel})</span>
                </div>
                <p className="text-xs leading-relaxed text-white/75">
                  Usa los <strong>5 dedos</strong> (pulgar, índice, medio, anular y meñique) para
                  disparar las 5 notas de la escala elegida. Si cierras el puño o bajas la mano, el
                  sonido se detiene.
                </p>
                <ul className="space-y-1 text-xs text-white/70 list-disc pl-4">
                  <li>
                    <strong>Modo Cantidad (1-5):</strong> levanta 1, 2, 3, 4 o 5 dedos para tocar
                    la 1.ª, 2.ª, 3.ª, 4.ª o 5.ª nota de la escala.
                  </li>
                  <li>
                    <strong>Modo Dedo específico:</strong> cada dedo tiene su propia nota
                    (Índice = 1.ª, Medio = 2.ª, Anular = 3.ª, Meñique = 4.ª, Pulgar = 5.ª).
                  </li>
                </ul>
              </div>

              {/* 2. Mano de graves y agudos */}
              <div className="rounded-2xl bg-white/5 p-4 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-purple-300">
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>2. Mano de graves, agudos y volumen ({pitchHandLabel})</span>
                </div>
                <p className="text-xs leading-relaxed text-white/75">
                  El rango total <code className="text-sky-200">[a, c]</code> se divide en{' '}
                  <strong>{settings.pitchDivisions} conjuntos</strong> iguales según cuántos dedos
                  levantes en esta mano (1 dedo = más grave, más dedos = más agudo). Al inclinar la
                  mano afinas al instante dentro de ese conjunto, y al{' '}
                  <strong>subir o bajar la mano</strong> (usando el centro de tu mano respecto a la
                  mitad de la pantalla) controlas el <strong>volumen</strong> en vivo.
                </p>
              </div>

              {/* 3. Personalización */}
              <div className="rounded-2xl bg-white/5 p-4 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-emerald-300">
                  <Sparkles className="h-4 w-4" />
                  <span>3. Ajustes y ondas tipo hilo</span>
                </div>
                <p className="text-xs leading-relaxed text-white/75">
                  En el ícono de <strong>Ajustes</strong> (arriba a la derecha) puedes cambiar qué
                  mano controla los graves/agudos, elegir escala y octava, cambiar el timbre del
                  sintetizador y personalizar los <strong>hilos inferiores</strong> (colores,
                  cantidad, grosor, altura y sensibilidad al sonido). Pasa el cursor sobre el ícono{' '}
                  <span className="inline-block rounded-full border border-white/30 px-1.5 text-[10px]">
                    ?
                  </span>{' '}
                  de cada ajuste para ver qué hace.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-white/90 active:scale-95"
              >
                ¡Entendido!
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
