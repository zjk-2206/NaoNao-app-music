import { useEffect, useRef } from 'react';
import type { AppSettings } from '../types';
import type { RustSynthEngine } from '../audio/synthEngine';

interface WaveCanvasProps {
  synth: RustSynthEngine;
  settings: AppSettings;
  active: boolean;
  freqHz: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const POINTS = 80;
const MAX_THREADS = 5;

export function WaveCanvas({ synth, settings, active, freqHz }: WaveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const settingsRef = useRef(settings);
  const stateRef = useRef({
    active,
    freqHz,
    smoothAmp: 0,
    time: 0,
    // Memoria por punto y por hilo para movimiento fluido con inercia orgánica
    prevY: Array.from({ length: MAX_THREADS }, () => new Float32Array(POINTS + 1)),
  });

  settingsRef.current = settings;
  stateRef.current.active = active;
  stateRef.current.freqHz = freqHz;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      const s = settingsRef.current;
      const st = stateRef.current;
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      ctx.clearRect(0, 0, width, height);

      const sensitivity = s.waveSensitivity ?? 1.0;
      const rawAmp = Math.min(1.6, synth.getAmplitude() * sensitivity * 1.35);
      const targetAmp = st.active ? Math.max(0.06, rawAmp) : 0.0;

      // Ataque rápido al sonar, caída sedosa al callar
      const ampLerp = targetAmp > st.smoothAmp ? 0.24 : 0.09;
      st.smoothAmp += (targetAmp - st.smoothAmp) * ampLerp;

      const freqFactor = Math.max(0.65, Math.min(2.8, st.freqHz / 261.63));
      st.time += dt * (st.active ? 2.4 + freqFactor * 1.4 : 1.1);

      const samples = synth.getWaveformSamples();
      const threads = Math.max(1, Math.min(MAX_THREADS, s.waveLayers));
      const baseLineY = height * 0.56;
      const maxAmpPx = height * 0.42 * s.waveHeight;
      const baseThickness = s.waveThickness ?? 2.4;

      // Inercia de seguimiento: cuanto mayor smoothness, más sedoso y líquido el flujo
      const followRate = 0.14 + (1 - s.waveSmoothness) * 0.42;

      for (let layer = threads - 1; layer >= 0; layer--) {
        const ratio = threads === 1 ? 0 : layer / (threads - 1);
        const color = layer % 2 === 0 ? s.waveColor : s.waveSecondaryColor;
        const layerMem = st.prevY[layer];

        // Desfase orgánico entre hilos para que parezcan cintas de seda fluyendo juntas
        const tLag = st.time - layer * 0.28;
        const layerGain = 1 - ratio * 0.42;
        const idleBreath = 1.6 * (1 - ratio * 0.5);

        const pts: { x: number; y: number }[] = [];

        for (let i = 0; i <= POINTS; i++) {
          const u = i / POINTS;
          const x = u * width;

          // Envolvente tipo campana suave (como Siri/ondas orgánicas) para que los extremos mueran en cero
          const bell = Math.pow(Math.sin(u * Math.PI), 1.6);

          // Muestra real de audio suavizada con vecinos para evitar picos rígidos
          const sIdx = Math.min(samples.length - 2, Math.max(1, Math.floor(u * (samples.length - 1))));
          const audioVal =
            ((samples[sIdx - 1] + samples[sIdx] * 2 + samples[sIdx + 1]) * 0.25) * sensitivity;

          // 3 ondas viajeras con frecuencias no armónicas para movimiento líquido continuo
          const k1 = (2.1 + freqFactor * 0.8 + layer * 0.35) * Math.PI * 2;
          const k2 = (3.7 + freqFactor * 1.1 - layer * 0.25) * Math.PI * 2;
          const k3 = (1.3 + layer * 0.2) * Math.PI * 2;

          const traveling =
            Math.sin(u * k1 - tLag * 2.1 + layer * 1.1) * 0.52 +
            Math.sin(u * k2 + tLag * 1.45 - layer * 0.8) * 0.31 +
            Math.sin(u * k3 - tLag * 0.9 + layer * 2.0) * 0.17;

          const soundDisplacement =
            traveling * maxAmpPx * st.smoothAmp * layerGain +
            audioVal * maxAmpPx * (0.45 + (1 - s.waveSmoothness) * 0.55) * layerGain;

          const idleWave = Math.sin(u * Math.PI * 2.4 - tLag * 0.9 + layer) * idleBreath;

          const targetY = (soundDisplacement + idleWave) * bell;
          // Suavizado con inercia por punto
          layerMem[i] += (targetY - layerMem[i]) * followRate;

          pts.push({ x, y: baseLineY - layerMem[i] });
        }

        // Trazo con curvas cuadráticas suaves (solo hilos, sin relleno inferior)
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const xc = (pts[i].x + pts[i + 1].x) * 0.5;
          const yc = (pts[i].y + pts[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
        }
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);

        ctx.strokeStyle = hexToRgba(color, 0.94 - ratio * 0.38);
        ctx.lineWidth = layer === 0 ? baseThickness : Math.max(0.8, baseThickness * (0.78 - ratio * 0.25));
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = color;
        ctx.shadowBlur = layer === 0 ? 14 : 6;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [synth]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-40 sm:h-48 w-full"
    />
  );
}
