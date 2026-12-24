import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { DetectedHand } from '../types';

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private lastVideoTime = -1;

  async init(): Promise<void> {
    if (this.landmarker) return;

    const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
    try {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      });
    } catch {
      // Fallback a CPU para móviles o GPUs sin soporte WebGL completo
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      });
    }
  }

  detect(video: HTMLVideoElement, timestampMs: number): DetectedHand[] | null {
    if (
      !this.landmarker ||
      video.readyState < 2 ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return null;
    }
    if (video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = video.currentTime;

    const result = this.landmarker.detectForVideo(video, timestampMs);
    if (!result.landmarks || result.landmarks.length === 0) {
      return [];
    }

    const hands: DetectedHand[] = [];
    for (let i = 0; i < result.landmarks.length; i++) {
      const landmarks = result.landmarks[i];
      const rawCategory = result.handedness?.[i]?.[0]?.categoryName;
      // En cámara frontal espejada, MediaPipe reporta la mano izquierda real del usuario como "Right" y viceversa.
      // Invertimos aquí para que "Left" sea la mano izquierda real del usuario.
      const handedness: 'Left' | 'Right' = rawCategory === 'Right' ? 'Left' : 'Right';
      hands.push({ handedness, landmarks });
    }
    return hands;
  }

  close(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.lastVideoTime = -1;
  }
}
