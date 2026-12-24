import type { AppSettings } from '../types';

export class RustSynthEngine {
  private ctx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timeData = new Float32Array(256);
  private ready = false;
  private muted = false;
  private volumeScale = 1.0;
  private lastSentVolume = -1;
  private lastTimbre: Pick<AppSettings, 'waveform' | 'brightness' | 'glideMs' | 'volume'> | null = null;

  async start(settings: AppSettings): Promise<void> {
    if (this.ctx && this.ready) {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    await ctx.audioWorklet.addModule('/synth-worklet.js');

    const wasmResp = await fetch('/synth.wasm');
    if (!wasmResp.ok) {
      throw new Error(`No se pudo cargar /synth.wasm (${wasmResp.status})`);
    }
    const wasmBytes = await wasmResp.arrayBuffer();

    const workletNode = new AudioWorkletNode(ctx, 'rust-synth-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.85;
    this.timeData = new Float32Array(analyser.fftSize);

    workletNode.connect(analyser);
    analyser.connect(ctx.destination);

    await new Promise<void>((resolve, reject) => {
      workletNode.port.onmessage = (e) => {
        if (e.data?.type === 'ready') resolve();
        else if (e.data?.type === 'error') reject(new Error(e.data.message));
      };
      workletNode.port.postMessage({ type: 'init-wasm', bytes: wasmBytes }, [wasmBytes]);
    });

    this.ctx = ctx;
    this.workletNode = workletNode;
    this.analyser = analyser;
    this.ready = true;
    this.applyTimbre(settings);
  }

  setNote(freqHz: number, active: boolean): void {
    if (!this.ready || !this.workletNode) return;
    this.workletNode.port.postMessage({
      type: 'note',
      freq: freqHz,
      active: active && !this.muted,
    });
  }

  applyTimbre(settings: Pick<AppSettings, 'waveform' | 'brightness' | 'glideMs' | 'volume'>): void {
    this.lastTimbre = settings;
    if (!this.ready || !this.workletNode) return;
    const effectiveVol = this.muted ? 0 : settings.volume * this.volumeScale;
    this.lastSentVolume = effectiveVol;
    this.workletNode.port.postMessage({
      type: 'timbre',
      waveform: settings.waveform,
      brightness: settings.brightness,
      glideMs: settings.glideMs,
      volume: effectiveVol,
    });
  }

  setVolumeScale(scale: number): void {
    const clamped = Math.max(0, Math.min(1, scale));
    this.volumeScale = clamped;
    if (!this.ready || !this.workletNode || !this.lastTimbre) return;
    const effectiveVol = this.muted ? 0 : this.lastTimbre.volume * clamped;
    if (Math.abs(effectiveVol - this.lastSentVolume) < 0.008) return;
    this.lastSentVolume = effectiveVol;
    this.workletNode.port.postMessage({
      type: 'timbre',
      waveform: this.lastTimbre.waveform,
      brightness: this.lastTimbre.brightness,
      glideMs: this.lastTimbre.glideMs,
      volume: effectiveVol,
    });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.lastTimbre) {
      this.applyTimbre(this.lastTimbre);
    }
    if (muted) {
      this.setNote(261.63, false);
    }
  }

  getWaveformSamples(): Float32Array {
    if (!this.analyser) return this.timeData;
    this.analyser.getFloatTimeDomainData(this.timeData);
    return this.timeData;
  }

  getAmplitude(): number {
    const samples = this.getWaveformSamples();
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) {
      sumSq += samples[i] * samples[i];
    }
    return Math.min(1, Math.sqrt(sumSq / samples.length) * 3.8);
  }

  stop(): void {
    this.setNote(261.63, false);
    if (this.ctx) {
      void this.ctx.close();
    }
    this.ctx = null;
    this.workletNode = null;
    this.analyser = null;
    this.ready = false;
  }
}
