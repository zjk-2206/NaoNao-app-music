import { useEffect, useRef } from 'react';
import type { AppSettings, DetectedHand } from '../types';

interface HandOverlayProps {
  hands: DetectedHand[];
  videoRef: React.RefObject<HTMLVideoElement | null>;
  settings: AppSettings;
  isMirrored: boolean;
}

const CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const FINGERTIPS = new Set([4, 8, 12, 16, 20]);

export function HandOverlay({ hands, videoRef, settings, isMirrored }: HandOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (!settings.showHandLandmarks || hands.length === 0) return;

    const video = videoRef.current;
    const vw = video?.videoWidth || width;
    const vh = video?.videoHeight || height;

    // Ajuste exacto a object-cover para que los puntos calcen perfecto en PC y móvil
    const scale = Math.max(width / vw, height / vh);
    const renderedW = vw * scale;
    const renderedH = vh * scale;
    const offsetX = (width - renderedW) * 0.5;
    const offsetY = (height - renderedH) * 0.5;

    const mapPoint = (x: number, y: number) => {
      const mx = isMirrored ? 1 - x : x;
      return {
        x: mx * renderedW + offsetX,
        y: y * renderedH + offsetY,
      };
    };

    const noteHandSide: 'Left' | 'Right' = settings.swapHands ? 'Right' : 'Left';

    for (const hand of hands) {
      const isNoteHand = hand.handedness === noteHandSide;
      const color = isNoteHand ? settings.waveColor : settings.waveSecondaryColor;

      ctx.strokeStyle = `${color}aa`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';

      for (const [a, b] of CONNECTIONS) {
        const p1 = mapPoint(hand.landmarks[a].x, hand.landmarks[a].y);
        const p2 = mapPoint(hand.landmarks[b].x, hand.landmarks[b].y);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      for (let i = 0; i < hand.landmarks.length; i++) {
        const p = mapPoint(hand.landmarks[i].x, hand.landmarks[i].y);
        const isTip = FINGERTIPS.has(i);
        ctx.beginPath();
        ctx.arc(p.x, p.y, isTip ? 5 : 2.8, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#ffffff' : color;
        ctx.shadowColor = color;
        ctx.shadowBlur = isTip ? 10 : 0;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  }, [hands, videoRef, settings.showHandLandmarks, settings.swapHands, settings.waveColor, settings.waveSecondaryColor, isMirrored]);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-10 h-full w-full" />;
}
