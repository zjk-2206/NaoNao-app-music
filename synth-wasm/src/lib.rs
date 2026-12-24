use core::f32::consts::TAU;

const MAX_FRAMES: usize = 256;

struct SynthState {
    sample_rate: f32,
    phase_a: f32,
    phase_sub: f32,
    current_freq: f32,
    target_freq: f32,
    env: f32,
    active: bool,
    waveform: i32,
    brightness: f32,
    glide_ms: f32,
    volume: f32,
    current_volume: f32,
    // State-variable low-pass filter state
    lp_ic1: f32,
    lp_ic2: f32,
    output: [f32; MAX_FRAMES],
}

impl SynthState {
    const fn new() -> Self {
        Self {
            sample_rate: 48_000.0,
            phase_a: 0.0,
            phase_sub: 0.0,
            current_freq: 261.63,
            target_freq: 261.63,
            env: 0.0,
            active: false,
            waveform: 0,
            brightness: 0.55,
            glide_ms: 5.0,
            volume: 0.65,
            current_volume: 0.65,
            lp_ic1: 0.0,
            lp_ic2: 0.0,
            output: [0.0; MAX_FRAMES],
        }
    }

    fn init(&mut self, sample_rate: f32) {
        self.sample_rate = if sample_rate > 8_000.0 {
            sample_rate
        } else {
            48_000.0
        };
        self.phase_a = 0.0;
        self.phase_sub = 0.0;
        self.env = 0.0;
        self.lp_ic1 = 0.0;
        self.lp_ic2 = 0.0;
    }

    fn set_note(&mut self, freq_hz: f32, active: bool) {
        let clamped = freq_hz.clamp(55.0, 2_200.0);
        // If starting from silence, snap immediately to the target pitch to avoid unwanted swoops
        if active && !self.active && self.env < 0.01 {
            self.current_freq = clamped;
        }
        self.target_freq = clamped;
        self.active = active;
    }

    fn set_timbre(&mut self, waveform: i32, brightness: f32, glide_ms: f32, volume: f32) {
        self.waveform = waveform.clamp(0, 3);
        self.brightness = brightness.clamp(0.05, 1.0);
        self.glide_ms = glide_ms.clamp(0.0, 300.0);
        self.volume = volume.clamp(0.0, 1.0);
    }

    #[inline]
    fn fast_tanh(x: f32) -> f32 {
        let x2 = x * x;
        x * (27.0 + x2) / (27.0 + 9.0 * x2)
    }

    #[inline]
    fn triangle(phase: f32) -> f32 {
        let t = phase / TAU;
        4.0 * (t - 0.5).abs() - 1.0
    }

    #[inline]
    fn soft_saw(phase: f32) -> f32 {
        let t = phase / TAU;
        2.0 * t - 1.0
    }

    fn render(&mut self, num_frames: usize) {
        let frames = num_frames.min(MAX_FRAMES);
        let sr = self.sample_rate;

        // Exponential smoothing coefficients
        let attack_coeff = 1.0 - (-1.0 / (0.018 * sr)).exp();
        let release_coeff = 1.0 - (-1.0 / (0.10 * sr)).exp();
        let vol_coeff = 1.0 - (-1.0 / (0.020 * sr)).exp();
        let glide_sec = (self.glide_ms / 1000.0).max(0.002);
        let glide_coeff = 1.0 - (-1.0 / (glide_sec * sr)).exp();

        for i in 0..frames {
            // Smooth pitch glide & smooth volume (cero clics al mover la mano en altura)
            self.current_freq += (self.target_freq - self.current_freq) * glide_coeff;
            self.current_volume += (self.volume - self.current_volume) * vol_coeff;

            // Smooth attack / release envelope
            let target_env = if self.active { 1.0 } else { 0.0 };
            let env_coeff = if self.active { attack_coeff } else { release_coeff };
            self.env += (target_env - self.env) * env_coeff;

            if self.env < 0.0001 && !self.active {
                self.output[i] = 0.0;
                continue;
            }

            // Tono completamente plano y estable (sin vibrato ni batimiento entre osciladores)
            let f = self.current_freq;
            let inc_a = TAU * f / sr;
            let inc_sub = TAU * (f * 0.5) / sr;

            self.phase_a = (self.phase_a + inc_a) % TAU;
            self.phase_sub = (self.phase_sub + inc_sub) % TAU;

            let raw = match self.waveform {
                // 0: Silk Synth (tono limpio y plano: senoidal + triángulo en fase)
                0 => {
                    let s1 = self.phase_a.sin();
                    let s2 = Self::triangle(self.phase_a);
                    let harm = (self.phase_a * 2.0).sin() * 0.14 * self.brightness;
                    s1 * 0.62 + s2 * 0.28 + harm
                }
                // 1: Glass Lead (brillante y estable, en fase)
                1 => {
                    let mod_val = (self.phase_a * 2.0).sin() * (0.25 + self.brightness * 0.9);
                    let carrier = (self.phase_a + mod_val).sin();
                    let base = self.phase_a.sin() * 0.35;
                    carrier * 0.65 + base
                }
                // 2: Warm Analog (sierra limpia en fase + sub)
                2 => {
                    let saw = Self::soft_saw(self.phase_a);
                    let sub = self.phase_sub.sin() * 0.25;
                    saw * 0.65 + sub
                }
                // 3: Ether Pad (sub + fundamental + armónico suave en fase)
                _ => {
                    let sub = self.phase_sub.sin() * 0.45;
                    let mid = self.phase_a.sin() * 0.45;
                    let high = (self.phase_a * 2.0).sin() * 0.14 * self.brightness;
                    sub + mid + high
                }
            };

            // Dynamic low-pass filter (Cytomic SVF)
            let cutoff = (260.0 + self.brightness * 4_800.0 + f * 1.6).clamp(180.0, sr * 0.42);
            let g = (core::f32::consts::PI * cutoff / sr).tan();
            let k = 1.35; // Sin resonancia excesiva para mantener el sonido parejo
            let a1 = 1.0 / (1.0 + g * (g + k));
            let a2 = g * a1;
            let a3 = g * a2;

            let v3 = raw - self.lp_ic2;
            let v1 = a1 * self.lp_ic1 + a2 * v3;
            let v2 = self.lp_ic2 + a2 * self.lp_ic1 + a3 * v3;
            self.lp_ic1 = 2.0 * v1 - self.lp_ic1;
            self.lp_ic2 = 2.0 * v2 - self.lp_ic2;

            let filtered = v2;
            let shaped = Self::fast_tanh(filtered * 1.15) * self.env * self.current_volume * 0.65;
            self.output[i] = shaped;
        }
    }
}

use core::cell::UnsafeCell;

struct SyncSynth(UnsafeCell<SynthState>);
unsafe impl Sync for SyncSynth {}

static SYNTH: SyncSynth = SyncSynth(UnsafeCell::new(SynthState::new()));

#[no_mangle]
pub extern "C" fn init(sample_rate: f32) {
    unsafe {
        (*SYNTH.0.get()).init(sample_rate);
    }
}

#[no_mangle]
pub extern "C" fn set_note(freq_hz: f32, active: i32) {
    unsafe {
        (*SYNTH.0.get()).set_note(freq_hz, active != 0);
    }
}

#[no_mangle]
pub extern "C" fn set_timbre(waveform: i32, brightness: f32, glide_ms: f32, volume: f32) {
    unsafe {
        (*SYNTH.0.get()).set_timbre(waveform, brightness, glide_ms, volume);
    }
}

#[no_mangle]
pub extern "C" fn get_output_ptr() -> *const f32 {
    unsafe { (*SYNTH.0.get()).output.as_ptr() }
}

#[no_mangle]
pub extern "C" fn render(num_frames: usize) {
    unsafe {
        (*SYNTH.0.get()).render(num_frames);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn silence_when_inactive() {
        let mut s = SynthState::new();
        s.init(48_000.0);
        s.set_note(440.0, false);
        s.render(128);
        assert!(s.output[..128].iter().all(|&v| v == 0.0));
    }

    #[test]
    fn all_waveforms_bounded_and_finite() {
        for wf in 0..4 {
            let mut s = SynthState::new();
            s.init(48_000.0);
            s.set_timbre(wf, 0.85, 5.0, 1.0);
            s.set_note(440.0, true);
            let mut peak = 0.0f32;
            for _ in 0..10 {
                s.render(128);
                for &sample in &s.output[..128] {
                    assert!(sample.is_finite(), "NaN/Inf en waveform {}", wf);
                    assert!(sample.abs() <= 1.0, "Clipping en waveform {}: {}", wf, sample);
                    peak = peak.max(sample.abs());
                }
            }
            assert!(peak > 0.05, "Waveform {} produjo señal demasiado baja: {}", wf, peak);
        }
    }

    #[test]
    fn volume_zero_fades_to_silence() {
        let mut s = SynthState::new();
        s.init(48_000.0);
        s.set_timbre(0, 0.6, 5.0, 0.8);
        s.set_note(330.0, true);
        for _ in 0..5 {
            s.render(128);
        }
        s.set_timbre(0, 0.6, 5.0, 0.0);
        for _ in 0..40 {
            s.render(128);
        }
        let max_tail = s.output[..128].iter().fold(0.0f32, |a, &b| a.max(b.abs()));
        assert!(max_tail < 0.01, "El volumen 0 no silenció el audio: {}", max_tail);
    }

    #[test]
    fn extreme_frequencies_stay_stable() {
        let mut s = SynthState::new();
        s.init(44_100.0);
        s.set_timbre(2, 1.0, 2.0, 0.9);
        for &freq in &[1.0f32, 20.0, 261.63, 2000.0, 99999.0] {
            s.set_note(freq, true);
            s.render(128);
            assert!(s.output[..128].iter().all(|v| v.is_finite() && v.abs() <= 1.0));
        }
    }
}
