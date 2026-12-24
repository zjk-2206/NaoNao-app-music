export type ScaleId =
  | 'pentatonic_major'
  | 'pentatonic_minor'
  | 'major'
  | 'minor'
  | 'chromatic';

export type FingerMode = 'count' | 'finger';

export interface AppSettings {
  swapHands: boolean;
  invertPitchAngle: boolean;
  pitchDivisions: number;
  handVolumeControl: boolean;
  fingerMode: FingerMode;
  scale: ScaleId;
  baseOctave: number;
  angleRangeSemitones: number;
  angleSensitivity: number;
  quantizePitch: boolean;
  waveform: number;
  brightness: number;
  glideMs: number;
  volume: number;
  waveColor: string;
  waveSecondaryColor: string;
  waveHeight: number;
  waveSmoothness: number;
  waveSensitivity: number;
  waveThickness: number;
  waveLayers: number;
  showHandLandmarks: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  swapHands: false,
  invertPitchAngle: false,
  pitchDivisions: 3,
  handVolumeControl: true,
  fingerMode: 'count',
  scale: 'pentatonic_major',
  baseOctave: 4,
  angleRangeSemitones: 12,
  angleSensitivity: 1.0,
  quantizePitch: false,
  waveform: 0,
  brightness: 0.58,
  glideMs: 5,
  volume: 0.7,
  waveColor: '#38bdf8',
  waveSecondaryColor: '#a855f7',
  waveHeight: 0.85,
  waveSmoothness: 0.8,
  waveSensitivity: 1.0,
  waveThickness: 2.4,
  waveLayers: 3,
  showHandLandmarks: true,
};

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface DetectedHand {
  handedness: 'Left' | 'Right';
  landmarks: HandLandmark[];
}

export interface GestureState {
  active: boolean;
  noteName: string;
  octave: number;
  cents: number;
  freqHz: number;
  raisedFingers: [boolean, boolean, boolean, boolean, boolean];
  fingerCount: number;
  pitchAngleDeg: number;
  pitchZoneIndex: number;
  pitchZonesTotal: number;
  semitoneShift: number;
  handVolume: number;
  noteHandDetected: boolean;
  pitchHandDetected: boolean;
}

export const EMPTY_GESTURE: GestureState = {
  active: false,
  noteName: '—',
  octave: 4,
  cents: 0,
  freqHz: 261.63,
  raisedFingers: [false, false, false, false, false],
  fingerCount: 0,
  pitchAngleDeg: 0,
  pitchZoneIndex: 0,
  pitchZonesTotal: 1,
  semitoneShift: 0,
  handVolume: 0.5,
  noteHandDetected: false,
  pitchHandDetected: false,
};
