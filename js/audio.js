/**
 * Romantic Celestial Music Box & Shimmer Sound Engine (Web Audio API).
 * Zero external MP3 dependencies — synthesizes warm dreamy major-9th chimes,
 * lush galactic pad chords, and crystalline sparkle chimes on bloom/envelope events.
 */
export class CelestialAudio {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.masterGain = null;
    this.loopTimer = null;
    this.step = 0;

    // Dreamy Fmaj9 -> Dmin9 -> Bbmaj9 -> C6/9 romantic celestial progression (Hz)
    this.sequence = [
      [349.23, 440.0, 523.25, 659.25, 783.99],   // Fmaj9
      [293.66, 440.0, 523.25, 659.25, 880.0],    // Dm9
      [233.08, 349.23, 440.0, 587.33, 659.25],   // Bbmaj9
      [261.63, 392.0, 440.0, 523.25, 659.25]     // C6/9
    ];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return true;
  }

  playBellNote(freq, delay = 0, duration = 2.6, volume = 0.16) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Subtle crystalline harmonic overtone
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.14, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.45);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  playPadChord(freqs, duration = 3.8) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    freqs.slice(0, 3).forEach((f) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.5, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + duration + 0.1);
    });
  }

  playSparkleChime() {
    if (!this.isPlaying || !this.ensureContext()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playBellNote(n, idx * 0.065, 1.8, 0.11);
    });
  }

  toggle() {
    if (!this.ensureContext()) return false;
    this.isPlaying = !this.isPlaying;

    if (this.isPlaying) {
      const tickChord = () => {
        if (!this.isPlaying) return;
        const chord = this.sequence[this.step % this.sequence.length];
        this.playPadChord(chord, 4.0);
        chord.forEach((note, idx) => {
          this.playBellNote(note, idx * 0.42, 2.8, 0.13);
        });
        // Delicate high melody回應
        this.playBellNote(chord[chord.length - 1] * 2, 2.35, 2.4, 0.08);
        this.step++;
        this.loopTimer = setTimeout(tickChord, 3600);
      };
      tickChord();
    } else if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }

    return this.isPlaying;
  }
}
