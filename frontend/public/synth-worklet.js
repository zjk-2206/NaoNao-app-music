class RustSynthProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.exports = null;
    this.outPtr = 0;
    this.ready = false;

    this.port.onmessage = async (event) => {
      const msg = event.data;
      if (msg.type === 'init-wasm') {
        try {
          const { instance } = await WebAssembly.instantiate(msg.bytes, {});
          this.exports = instance.exports;
          this.exports.init(sampleRate);
          this.outPtr = this.exports.get_output_ptr();
          this.ready = true;
          this.port.postMessage({ type: 'ready' });
        } catch (err) {
          this.port.postMessage({ type: 'error', message: String(err) });
        }
      } else if (this.ready && msg.type === 'note') {
        this.exports.set_note(msg.freq, msg.active ? 1 : 0);
      } else if (this.ready && msg.type === 'timbre') {
        this.exports.set_timbre(msg.waveform, msg.brightness, msg.glideMs, msg.volume);
      }
    };
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || output.length === 0) return true;

    const frames = output[0].length;
    if (!this.ready || !this.exports) {
      for (let ch = 0; ch < output.length; ch++) {
        output[ch].fill(0);
      }
      return true;
    }

    this.exports.render(frames);
    const buffer = new Float32Array(this.exports.memory.buffer, this.outPtr, frames);

    for (let ch = 0; ch < output.length; ch++) {
      output[ch].set(buffer);
    }

    return true;
  }
}

registerProcessor('rust-synth-processor', RustSynthProcessor);
