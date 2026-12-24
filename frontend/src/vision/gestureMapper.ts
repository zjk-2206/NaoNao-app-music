import type { AppSettings, DetectedHand, GestureState, HandLandmark, ScaleId } from '../types';
import { EMPTY_GESTURE } from '../types';

const SCALES: Record<ScaleId, number[]> = {
  pentatonic_major: [0, 2, 4, 7, 9],
  pentatonic_minor: [0, 3, 5, 7, 10],
  major: [0, 2, 4, 5, 7],
  minor: [0, 2, 3, 5, 7],
  chromatic: [0, 1, 2, 3, 4],
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function dist2D(a: HandLandmark, b: HandLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Determina qué dedos están levantados: [pulgar, índice, medio, anular, meñique].
 * Umbrales calibrados para que los 5 dedos (incluido el pulgar) se detecten con facilidad.
 */
function getRaisedFingers(lm: HandLandmark[]): [boolean, boolean, boolean, boolean, boolean] {
  const wrist = lm[0];
  const palmScale = dist2D(wrist, lm[9]) || 0.1;

  // Pulgar: punta (4) más alejada de la base del meñique (17) que la articulación (3),
  // y separada del nudillo del índice (5)
  const thumbOpen =
    dist2D(lm[4], lm[17]) > dist2D(lm[3], lm[17]) * 1.04 &&
    dist2D(lm[4], lm[5]) > palmScale * 0.30;

  // Índice (8 vs 6), Medio (12 vs 10), Anular (16 vs 14), Meñique (20 vs 18)
  const indexOpen = dist2D(lm[8], wrist) > dist2D(lm[6], wrist) * 1.06;
  const middleOpen = dist2D(lm[12], wrist) > dist2D(lm[10], wrist) * 1.06;
  const ringOpen = dist2D(lm[16], wrist) > dist2D(lm[14], wrist) * 1.06;
  const pinkyOpen = dist2D(lm[20], wrist) > dist2D(lm[18], wrist) * 1.06;

  return [thumbOpen, indexOpen, middleOpen, ringOpen, pinkyOpen];
}

/**
 * Calcula el ángulo de inclinación de la mano en grados (-65° a +65°).
 */
function getHandAngleDeg(lm: HandLandmark[], isMirrored: boolean): number {
  const wrist = lm[0];
  const midMcp = lm[9];

  const rawDx = midMcp.x - wrist.x;
  const dx = isMirrored ? -rawDx : rawDx;
  const dy = wrist.y - midMcp.y;

  const deg = (Math.atan2(dx, Math.max(dy, 0.02)) * 180) / Math.PI;
  return Math.max(-65, Math.min(65, deg));
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function midiToNoteLabel(midi: number): { noteName: string; octave: number; cents: number } {
  const nearest = Math.round(midi);
  const cents = Math.round((midi - nearest) * 100);
  const noteIdx = ((nearest % 12) + 12) % 12;
  const octave = Math.floor(nearest / 12) - 1;
  return {
    noteName: NOTE_NAMES[noteIdx],
    octave,
    cents,
  };
}

/**
 * Estabiliza temblores mínimos de 1 cuadro manteniendo respuesta inmediata
 * al cambiar de nota o de conjunto de graves/agudos.
 */
export class GestureStabilizer {
  private lockedAngleDeg = 0;

  // Estabilizador rápido (2 cuadros) para mano de notas
  private stableKey = '0';
  private pendingKey = '0';
  private pendingFrames = 0;
  private stableFingers: [boolean, boolean, boolean, boolean, boolean] = [
    false,
    false,
    false,
    false,
    false,
  ];

  // Estabilizador rápido (2 cuadros) para dedos de la mano de graves/agudos
  private stablePitchCount = 0;
  private pendingPitchCount = 0;
  private pendingPitchFrames = 0;

  reset(): void {
    this.lockedAngleDeg = 0;
    this.stableKey = '0';
    this.pendingKey = '0';
    this.pendingFrames = 0;
    this.stableFingers = [false, false, false, false, false];
    this.stablePitchCount = 0;
    this.pendingPitchCount = 0;
    this.pendingPitchFrames = 0;
  }

  process(hands: DetectedHand[], settings: AppSettings, isMirrored: boolean): GestureState {
    const divisions = Math.max(1, Math.min(5, Math.round(settings.pitchDivisions || 1)));

    if (hands.length === 0) {
      this.pendingKey = '0';
      this.pendingFrames++;
      if (this.pendingFrames >= 2) {
        this.stableKey = '0';
        this.stableFingers = [false, false, false, false, false];
      }
      return { ...EMPTY_GESTURE, pitchZonesTotal: divisions };
    }

    const noteHandSide: 'Left' | 'Right' = settings.swapHands ? 'Right' : 'Left';
    const pitchHandSide: 'Left' | 'Right' = settings.swapHands ? 'Left' : 'Right';

    const noteHand = hands.find((h) => h.handedness === noteHandSide);
    const pitchHand = hands.find((h) => h.handedness === pitchHandSide);

    // 1. Respuesta inmediata para ángulo, conjuntos por dedos y volumen por altura de mano
    let handVolume = 1.0;

    if (pitchHand) {
      const rawAngle = getHandAngleDeg(pitchHand.landmarks, isMirrored);
      const directedAngle = settings.invertPitchAngle ? -rawAngle : rawAngle;

      if (Math.abs(directedAngle - this.lockedAngleDeg) > 1.8) {
        this.lockedAngleDeg = directedAngle;
      }

      // Altura de la mano usando el centro de la mano (landmark 9 = nudillo medio)
      // Referencia: mitad de la pantalla (y = 0.5) => 50%, subir => 100%, bajar => 0%
      if (settings.handVolumeControl) {
        const handCenterY = pitchHand.landmarks[9].y;
        handVolume = Math.max(0, Math.min(1, 0.5 + ((0.5 - handCenterY) / 0.35) * 0.5));
      }

      const rawPitchCount = getRaisedFingers(pitchHand.landmarks).filter(Boolean).length;
      if (rawPitchCount === this.stablePitchCount) {
        this.pendingPitchCount = rawPitchCount;
        this.pendingPitchFrames = 0;
      } else if (rawPitchCount === this.pendingPitchCount) {
        this.pendingPitchFrames++;
        if (this.pendingPitchFrames >= 2) {
          this.stablePitchCount = rawPitchCount;
          this.pendingPitchFrames = 0;
        }
      } else {
        this.pendingPitchCount = rawPitchCount;
        this.pendingPitchFrames = 1;
      }
    } else {
      this.lockedAngleDeg = 0;
      this.stablePitchCount = 0;
    }

    // Normalizamos ángulo en [0, 1] (0 = extremo grave, 0.5 = centro, 1 = extremo agudo)
    const normalizedSigned = Math.max(
      -1,
      Math.min(1, (this.lockedAngleDeg / 50) * settings.angleSensitivity)
    );
    const u = (normalizedSigned + 1) * 0.5;

    // Partición del conjunto [a, c] = [-range, +range] en N sub-intervalos iguales
    const minSt = -settings.angleRangeSemitones;
    const maxSt = settings.angleRangeSemitones;
    const totalSpan = maxSt - minSt;

    let rawSemitoneShift = 0;
    let activeZoneIndex = 0;

    if (!pitchHand) {
      rawSemitoneShift = 0;
      activeZoneIndex = 0;
    } else if (divisions === 1 || this.stablePitchCount === 0) {
      rawSemitoneShift = minSt + u * totalSpan;
      activeZoneIndex = 1;
    } else {
      const zoneIdx = Math.min(divisions, this.stablePitchCount);
      activeZoneIndex = zoneIdx;
      const subLow = minSt + ((zoneIdx - 1) / divisions) * totalSpan;
      const subHigh = minSt + (zoneIdx / divisions) * totalSpan;
      rawSemitoneShift = subLow + u * (subHigh - subLow);
    }

    if (!noteHand) {
      this.pendingKey = '0';
      this.pendingFrames++;
      if (this.pendingFrames >= 2) {
        this.stableKey = '0';
        this.stableFingers = [false, false, false, false, false];
      }
      return {
        ...EMPTY_GESTURE,
        pitchAngleDeg: this.lockedAngleDeg,
        pitchZoneIndex: activeZoneIndex,
        pitchZonesTotal: divisions,
        semitoneShift: rawSemitoneShift,
        handVolume,
        pitchHandDetected: Boolean(pitchHand),
      };
    }

    // 2. Estabilizar dedos de la mano de notas (2 cuadros consecutivos para respuesta rápida sin ruido)
    const rawFingers = getRaisedFingers(noteHand.landmarks);
    const rawKey =
      settings.fingerMode === 'count'
        ? String(rawFingers.filter(Boolean).length)
        : rawFingers.map((v) => (v ? '1' : '0')).join('');

    if (rawKey === this.stableKey) {
      this.pendingKey = rawKey;
      this.pendingFrames = 0;
      this.stableFingers = rawFingers;
    } else if (rawKey === this.pendingKey) {
      this.pendingFrames++;
      if (this.pendingFrames >= 2) {
        this.stableKey = rawKey;
        this.stableFingers = rawFingers;
        this.pendingFrames = 0;
      }
    } else {
      this.pendingKey = rawKey;
      this.pendingFrames = 1;
    }

    const fingerCount = this.stableFingers.filter(Boolean).length;

    if (fingerCount === 0) {
      return {
        ...EMPTY_GESTURE,
        raisedFingers: this.stableFingers,
        fingerCount: 0,
        pitchAngleDeg: this.lockedAngleDeg,
        pitchZoneIndex: activeZoneIndex,
        pitchZonesTotal: divisions,
        semitoneShift: rawSemitoneShift,
        handVolume,
        noteHandDetected: true,
        pitchHandDetected: Boolean(pitchHand),
      };
    }

    const scaleIntervals = SCALES[settings.scale] ?? SCALES.pentatonic_major;
    let degreeIndex = 0;

    if (settings.fingerMode === 'count') {
      degreeIndex = Math.min(scaleIntervals.length - 1, fingerCount - 1);
    } else {
      const priorityOrder = [1, 2, 3, 4, 0];
      const activeFinger = priorityOrder.find((idx) => this.stableFingers[idx]) ?? 1;
      const fingerToDegree = [4, 0, 1, 2, 3];
      degreeIndex = fingerToDegree[activeFinger] % scaleIntervals.length;
    }

    const baseMidi = (settings.baseOctave + 1) * 12 + scaleIntervals[degreeIndex];
    const combinedMidi = baseMidi + rawSemitoneShift;
    const finalMidi = settings.quantizePitch ? Math.round(combinedMidi) : combinedMidi;
    const freqHz = midiToFreq(finalMidi);
    const { noteName, octave, cents } = midiToNoteLabel(finalMidi);

    return {
      active: true,
      noteName,
      octave,
      cents,
      freqHz,
      raisedFingers: this.stableFingers,
      fingerCount,
      pitchAngleDeg: this.lockedAngleDeg,
      pitchZoneIndex: activeZoneIndex,
      pitchZonesTotal: divisions,
      semitoneShift: finalMidi - baseMidi,
      handVolume,
      noteHandDetected: true,
      pitchHandDetected: Boolean(pitchHand),
    };
  }
}
