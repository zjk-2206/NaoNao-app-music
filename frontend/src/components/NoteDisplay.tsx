import type { AppSettings, GestureState } from '../types';

interface NoteDisplayProps {
  gesture: GestureState;
  settings: AppSettings;
}

const FINGER_LABELS = ['P', 'I', 'M', 'A', 'Me'];

export function NoteDisplay({ gesture, settings }: NoteDisplayProps) {
  const shiftFormatted =
    gesture.semitoneShift >= 0
      ? `+${gesture.semitoneShift.toFixed(1)} st`
      : `${gesture.semitoneShift.toFixed(1)} st`;

  return (
    <div className="pointer-events-none fixed top-4 left-4 z-20 flex flex-col items-start">
      <div
        className="flex flex-col items-start rounded-2xl bg-black/35 px-4 py-2.5 backdrop-blur-md border border-white/10 shadow-lg transition-all duration-150"
        style={{
          opacity: gesture.active ? 1 : 0.78,
        }}
      >
        {/* Nota principal compacta y visible en esquina superior izquierda */}
        <div className="flex items-baseline gap-1">
          <span
            className="text-4xl sm:text-5xl font-semibold tracking-tight leading-none"
            style={{
              color: '#ffffff',
              textShadow: gesture.active
                ? `0 0 20px ${settings.waveColor}cc, 0 2px 10px rgba(0,0,0,0.75)`
                : '0 2px 10px rgba(0,0,0,0.65)',
            }}
          >
            {gesture.active ? gesture.noteName : '—'}
          </span>
          {gesture.active && (
            <span className="text-xl sm:text-2xl font-light text-white/80">
              {gesture.octave}
            </span>
          )}
          <span className="ml-2 text-xs font-medium text-white/65 tabular-nums">
            {gesture.active ? `${Math.round(gesture.freqHz)} Hz` : 'En espera'}
          </span>
        </div>

        {/* Sub-rango / ángulo y puntitos de los dedos */}
        <div className="mt-1.5 flex items-center gap-2.5">
          <div className="flex items-center gap-1">
            {gesture.raisedFingers.map((isUp, idx) => (
              <div
                key={FINGER_LABELS[idx]}
                className="h-1.5 w-1.5 rounded-full transition-all duration-100"
                style={{
                  backgroundColor: isUp ? settings.waveColor : 'rgba(255,255,255,0.28)',
                  boxShadow: isUp ? `0 0 8px ${settings.waveColor}` : 'none',
                  transform: isUp ? 'scale(1.25)' : 'scale(1)',
                }}
              />
            ))}
          </div>

          {gesture.pitchHandDetected && (
            <>
              <span className="h-2.5 w-px bg-white/20" />
              <span className="text-[11px] font-medium tabular-nums" style={{ color: settings.waveColor }}>
                {gesture.pitchZonesTotal > 1 && gesture.pitchZoneIndex > 0
                  ? `Rango ${gesture.pitchZoneIndex}/${gesture.pitchZonesTotal} · `
                  : ''}
                {shiftFormatted}
              </span>
              {settings.handVolumeControl && (
                <>
                  <span className="h-2.5 w-px bg-white/20" />
                  <span className="text-[11px] font-medium text-white/75 tabular-nums">
                    Vol {Math.round(gesture.handVolume * 100)}%
                  </span>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
