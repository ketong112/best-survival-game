// Ember Isle — procedural WebAudio sound effects.
// No audio files: every sound is synthesised with oscillators and
// filtered noise. The context is created lazily on the first user
// gesture (browsers block audio before that) and every call is safe
// when it is not ready yet.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  // Call from a user gesture (click / key) so the browser unlocks audio.
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.4, freq = 1200, delay = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    get muted() { return muted; },
    setMuted(m) { muted = m; },
    chop() { noise(0.09, 0.5, 900); tone(180, 0.08, 'triangle', 0.3, 90); },
    breakWood() { noise(0.22, 0.55, 700); tone(120, 0.18, 'triangle', 0.4, 60); },
    breakRock() { noise(0.16, 0.5, 2400); tone(220, 0.1, 'square', 0.18, 110); },
    pickup() { tone(660, 0.09, 'sine', 0.35, 880); },
    eat() { tone(320, 0.12, 'sine', 0.4, 240); tone(420, 0.1, 'sine', 0.3, 300, 0.09); },
    cook() { noise(0.3, 0.25, 500); tone(240, 0.25, 'sine', 0.25, 360); },
    craft() { tone(520, 0.1, 'triangle', 0.35, 780); tone(780, 0.14, 'triangle', 0.3, 1040, 0.09); },
    hurt() { tone(200, 0.22, 'sawtooth', 0.4, 70); noise(0.12, 0.3, 600); },
    wolfDie() { tone(300, 0.3, 'sawtooth', 0.35, 60); noise(0.2, 0.3, 800); },
    howl() {
      tone(620, 0.9, 'sine', 0.22, 880);
      tone(620, 0.9, 'sine', 0.16, 760, 0.25);
      tone(880, 0.7, 'sine', 0.12, 660, 0.5);
    },
    dawn() { tone(523, 0.25, 'sine', 0.3); tone(659, 0.25, 'sine', 0.3, null, 0.18); tone(784, 0.4, 'sine', 0.3, null, 0.36); },
    lose() { tone(392, 0.4, 'triangle', 0.35, 370); tone(311, 0.5, 'triangle', 0.35, 290, 0.35); tone(233, 0.9, 'triangle', 0.35, 180, 0.7); },
  };
}
