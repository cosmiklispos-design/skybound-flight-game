// Tiny WebAudio: propeller hum tied to throttle, ring chimes, landing thud.
// Everything is synthesized; the game ships no audio files.
export function createAudio() {
  let ctx = null, osc = null, gain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 62;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      gain = ctx.createGain(); gain.gain.value = 0;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, at, dur, vol = 0.12, type = 'sine') {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime + at);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + dur + 0.05);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (gain) gain.gain.value = 0; return muted; },
    engine(throttle, flying) {
      if (!ctx || !osc) return;
      osc.frequency.value = 52 + throttle * 58;
      gain.gain.value = muted || !flying ? 0 : 0.018 + throttle * 0.03;
    },
    ring() { tone(880, 0, 0.35); tone(1174, 0.09, 0.4); tone(1568, 0.18, 0.5); },
    warn() { tone(196, 0, 0.18, 0.08, 'square'); },
    landed() { tone(392, 0, 0.4); tone(523, 0.14, 0.4); tone(659, 0.28, 0.7); },
    crash() { tone(90, 0, 0.6, 0.2, 'triangle'); tone(64, 0.08, 0.8, 0.18, 'triangle'); },
  };
}
