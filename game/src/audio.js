// Synth-only sound effects via WebAudio. No audio files, no network.
// Every method is a no-op until the first user gesture creates the context,
// and everything stays silent while muted.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuf = null;
  }

  // Call from a user gesture (key, click). Safe to call repeatedly.
  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
    }
  }

  // A short oscillator blip with an optional pitch slide.
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* audio must never break the game */ }
  }

  // Filtered white noise, used for the crowd swell and the whistle's air.
  noise(dur, vol, filterFreq, type = 'bandpass') {
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    try {
      const t0 = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.25, dur * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch { /* audio must never break the game */ }
  }

  // Boot / pass thump. A charged shot thumps lower and harder.
  kick(power = 1) {
    this.tone(150, 0.09 + 0.04 * power, 'sine', 0.3 * power, 55);
  }

  // One tweet (n=1) or the full-time triple blast.
  whistle(n = 1) {
    for (let i = 0; i < n; i += 1) {
      const delay = i * 0.28;
      setTimeout(() => {
        this.tone(2350, 0.22, 'square', 0.07);
        this.noise(0.22, 0.05, 2600, 'highpass');
      }, delay * 1000);
    }
  }

  // Crowd roar that swells and fades over ~2.5 s.
  cheer() {
    this.noise(2.4, 0.16, 900);
    this.noise(2.4, 0.08, 2400);
  }

  // Goal horn: a low sawtooth chord, two blasts.
  horn() {
    this.tone(196, 0.5, 'sawtooth', 0.1);
    this.tone(147, 0.5, 'sawtooth', 0.08);
    setTimeout(() => {
      this.tone(196, 0.4, 'sawtooth', 0.08);
      this.tone(147, 0.4, 'sawtooth', 0.06);
    }, 550);
  }

  // Tiny UI tick for menus and steals.
  click() {
    this.tone(880, 0.05, 'triangle', 0.12);
  }
}
