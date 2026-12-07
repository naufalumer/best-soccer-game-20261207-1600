// Synthesised sound effects (WebAudio, no audio files): a kick thump, the
// referee's whistle, a crowd cheer that swells after a goal, a goal horn and a
// soft UI click. The context is created on the first user gesture; M mutes.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function thump() {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    gain.gain.setValueAtTime(0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  function whistle(blasts) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime;
    for (let i = 0; i < blasts; i += 1) {
      const t = t0 + i * 0.32;
      const osc = context.createOscillator();
      const gain = context.createGain();
      const lfo = context.createOscillator();
      const lfoGain = context.createGain();
      osc.type = 'square';
      osc.frequency.value = 2150;
      lfo.type = 'sine';
      lfo.frequency.value = 28;
      lfoGain.gain.value = 90;
      lfo.connect(lfoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.setValueAtTime(0.16, t + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.3);
      lfo.start(t);
      lfo.stop(t + 0.3);
    }
  }

  function cheer() {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const duration = 1.8;
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
    gain.gain.setValueAtTime(0.5, t + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    noise.connect(filter).connect(gain).connect(master);
    noise.start(t);
    noise.stop(t + duration);
  }

  function horn() {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    [220, 277, 330].forEach((freq) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.1, t + 0.05);
      gain.gain.setValueAtTime(0.1, t + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  function click() {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  return {
    unlock,
    kick: thump,
    whistle,
    cheer,
    horn,
    click,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
  };
}
